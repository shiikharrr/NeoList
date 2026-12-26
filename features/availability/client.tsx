"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useGuest } from "../library/guest";
import { offerLabels, type Availability, type Provider } from "./service";
import { prioritizeOffers } from "./filters";
import { useOnline } from "../pwa/network";
type Entry = { data?: Availability; error?: string };
const cache = new Map<string, { expires: number; promise: Promise<Availability> }>();
let active = 0;
const waiting: (() => void)[] = [];
async function request(id: string, country: string) {
  const key = id + country;
  const old = cache.get(key);
  if (old && old.expires > Date.now()) return old.promise;
  const promise = (async () => {
    if (active >= 4) await new Promise<void>(resolve => waiting.push(resolve));
    active++;
    try {
      const response = await fetch(`/api/availability?id=${encodeURIComponent(id)}&country=${country}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Availability could not be checked.");
      if (data.releaseError) cache.delete(key);
      return data as Availability;
    } finally { active--; waiting.shift()?.(); }
  })().catch(error => { cache.delete(key); throw error; });
  if (cache.size >= 500) cache.delete(cache.keys().next().value!);
  cache.set(key, { expires: Date.now() + 3600000, promise });
  return promise;
}
export function useAvailability(ids: string[], region?: string) {
  const { state } = useGuest();
  const online = useOnline();
  const country = region || state.preferences?.country || "IN";
  const key = JSON.stringify([...new Set(ids.filter(id => id.startsWith("tmdb:")))].sort());
  const [result, setResult] = useState<{ key: string; entries: Record<string, Entry> }>({ key: "", entries: {} });
  const [attempt, setAttempt] = useState(0);
  const scope = country + key;
  useEffect(() => {
    let alive = true;
    setResult({ key: scope, entries: {} });
    if (!online) return () => { alive = false; };
    for (const id of JSON.parse(key) as string[]) {
      request(id, country).then(data => {
        if (alive) setResult(prev => ({ key: scope, entries: { ...prev.entries, [id]: { data } } }));
      }).catch(error => {
        if (alive) setResult(prev => ({ key: scope, entries: { ...prev.entries, [id]: { error: error.message } } }));
      });
    }
    return () => { alive = false; };
  }, [key, country, attempt, scope, online]);
  const entries = result.key === scope ? result.entries : {};
  return { country, entries, retry: () => {
    for (const id of JSON.parse(key) as string[]) cache.delete(id + country);
    setAttempt(n => n + 1);
  } };
}
export function ProviderIcon({ provider }: { provider: Provider }) {
  const [failed, setFailed] = useState(false);
  return provider.icon && !failed
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={provider.icon} alt="" width={24} height={24} loading="lazy" className="size-6 rounded" onError={() => setFailed(true)} />
    : <span aria-hidden className="grid size-6 place-items-center rounded bg-elevated text-xs">{provider.name.slice(0,1)}</span>;
}
export function regionName(code: string) {
  return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
}
export function AvailabilityPanel({ id, details = false, region }: { id: string; details?: boolean; region?: string }) {
  const { entries, country, retry } = useAvailability([id], region);
  const { state } = useGuest();
  const online = useOnline();
  if (!id.startsWith("tmdb:")) return <p className="mt-2 text-xs text-muted">Sample · Availability unknown</p>;
  const entry = entries[id];
  return <section aria-label="Streaming availability" className="mt-3 space-y-2 text-xs leading-5 text-muted">
    <p>{details ? `Where to watch in ${regionName(country)}` : `Where to watch · ${regionName(country)}`} · <Link className="underline" href="/profile">Change</Link></p>
    {!online && <p>Availability refresh requires a connection.</p>}
    {online && !entry && <p role="status">Checking availability…</p>}
    {entry?.error && <><p role="alert">{entry.error}</p><button className="secondary" onClick={retry}>Retry availability</button></>}
    {entry?.data && <>
      {Object.entries(offerLabels).map(([kind, label]) => {
        const offers = prioritizeOffers(entry.data!.offers.filter(o => o.kind === kind), state.preferences?.providers ?? []);
        return offers.length ? <div key={kind}>
          <p className="font-semibold text-white">{label}</p>
          <ul className="space-y-1">{offers.map(p => <li key={p.id} className="flex items-center gap-2">
            <ProviderIcon provider={p} /><span>{p.name}{state.preferences?.providers.includes(p.id) ? " · Your services" : ""}</span>
          </li>)}</ul>
        </div> : null;
      })}
      {!entry.data.offers.length && <p>Availability is not listed for {regionName(country)}.</p>}
      {entry.data.link ? <a className="inline-flex min-h-11 items-center underline" href={entry.data.link} target="_blank" rel="noopener noreferrer">View options on TMDB</a> : <p>Provider link unavailable. No viewing link is available.</p>}
      {details && entry.data.link && <a className="secondary" href={entry.data.link} target="_blank" rel="noopener noreferrer">Watch now · View options on TMDB</a>}
      <p>Checked {new Date(entry.data.checkedAt).toLocaleString()} · Offers may change.</p>
      {details && <div className="space-y-2 border-t border-border pt-3">
        <h2 className="section-title text-white">Releases · {country}</h2>
        {entry.data.offers.some(o => o.kind === "flatrate") && <p>Streaming subscription offers currently listed.</p>}
        {entry.data.releases.length ? <ul>{entry.data.releases.map((r, i) => <li key={i}>{r.date} · {r.type}{r.date > new Date().toISOString().slice(0, 10) ? " · Upcoming" : ""}</li>)}</ul> : <p>No verified regional release dates.</p>}
        <p>OTT premiere date unknown. A digital release does not confirm a subscription streaming premiere.</p>
        {entry.data.releaseError && <><p role="alert">Release dates could not be checked.</p><button className="secondary" onClick={retry}>Retry release dates</button></>}
      </div>}
    </>}
    <p>Availability by <a className="underline" href="https://www.justwatch.com/">JustWatch</a> via TMDB.</p>
  </section>;
}
