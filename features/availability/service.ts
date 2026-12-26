import { MetadataError, parseId } from "../metadata/service";
export type Provider = { id: number; name: string; icon?: string };
export const offerLabels = { flatrate: "Subscription", rent: "Rental", buy: "Purchase", free: "Free", ads: "Free with ads" } as const;
export type Offer = Provider & { kind: keyof typeof offerLabels };
export type Availability = { id: string; country: string; checkedAt: string; offers: Offer[]; link?: string;
  releases: { date: string; type: string }[]; releaseError?: boolean };
export type Options = { countries: { code: string; name: string }[]; providers: Provider[] };
export interface AvailabilityService {
  availability(id: string, country: string): Promise<Availability>;
  availabilityOptions(country: string): Promise<Options>;
}
type Get = (path: string, params?: Record<string, string>) => Promise<any>;
type RawProvider = { provider_id: number; provider_name: string; logo_path?: string };
export function provider(raw: RawProvider): Provider {
  return { id: raw.provider_id, name: raw.provider_name, icon: raw.logo_path && /^\/[\w.-]+$/.test(raw.logo_path) ? "https://image.tmdb.org/t/p/w92" + raw.logo_path : undefined };
}
export function safeWatchLink(value: unknown) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["www.themoviedb.org", "themoviedb.org"].includes(url.hostname) && !url.port && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}
export function validateCountry(country: string) {
  if (!/^[A-Z]{2}$/.test(country)) throw new MetadataError("Choose a valid country.", 400);
}
export function createAvailabilityService(get: Get): AvailabilityService {
  const cache = new Map<string, { until: number; promise: Promise<unknown> }>();
  function cached<T>(key: string, duration: number, load: () => Promise<T>): Promise<T> {
    const previous = cache.get(key);
    if (previous && previous.until > Date.now()) return previous.promise as Promise<T>;
    if (cache.size >= 500) cache.delete(cache.keys().next().value!);
    const promise = load().then(value => {
      if (value && typeof value === "object" && "releaseError" in value && value.releaseError) cache.delete(key);
      return value;
    }).catch(e => { cache.delete(key); throw e; });
    cache.set(key, { until: Date.now() + duration, promise });
    return promise;
  }
  return {
    async availabilityOptions(country) {
      validateCountry(country);
      return cached("options:" + country, 86400000, async () => {
        const [countries, movies, tv] = await Promise.all([get("watch/providers/regions"), get("watch/providers/movie", { watch_region: country }), get("watch/providers/tv", { watch_region: country })]);
        if (![countries, movies, tv].every(r => Array.isArray(r.results))) throw new MetadataError("Provider information is unavailable.");
        return {
          countries: countries.results.map((r: { iso_3166_1: string; english_name: string }) => ({ code: r.iso_3166_1, name: r.english_name })).sort((a: {name: string}, b: {name: string}) => a.name.localeCompare(b.name)),
          providers: [...new Map<number, Provider>([...movies.results, ...tv.results].map((p: RawProvider) => [p.provider_id, provider(p)] as const)).values()].sort((a,b) => a.name.localeCompare(b.name)),
        };
      });
    },
    async availability(id, country) {
      validateCountry(country);
      const parsed = parseId(id);
      return cached(id + ":" + country, 3600000, async () => {
        const [watch, release] = await Promise.all([
          get(`${parsed.type}/${parsed.id}/watch/providers`),
          parsed.type === "movie" ? get(`movie/${parsed.id}/release_dates`).catch(() => null) : Promise.resolve({ results: [] }),
        ]);
        if (!watch.results || typeof watch.results !== "object") throw new MetadataError("Availability is unavailable. Please retry.");
        const local = watch.results[country];
        const offers: Offer[] = Object.keys(offerLabels).flatMap(kind => (local?.[kind] ?? []).map((p: RawProvider) => ({ ...provider(p), kind: kind as Offer["kind"] })));
        const labels: Record<number, string> = { 1: "Premiere", 2: "Theatrical (limited)", 3: "Theatrical", 4: "Digital", 5: "Physical", 6: "TV" };
        const dates = release?.results?.find((r: { iso_3166_1: string }) => r.iso_3166_1 === country)?.release_dates ?? [];
        const releases = dates.filter((d: { release_date: string }) => /^\d{4}-\d{2}-\d{2}/.test(d.release_date)).map((d: { release_date: string; type: number }) => ({ date: d.release_date.slice(0, 10), type: labels[d.type] ?? "Unknown type" }));
        return { id, country, checkedAt: new Date().toISOString(), offers, link: safeWatchLink(local?.link), releases, releaseError: release === null };
      });
    },
  };
}
