import { createAvailabilityService, type AvailabilityService } from "../availability/service";
import type { Title } from "../library/catalog";

export type SearchResult = { titles: Title[]; page: number; totalPages: number };
export interface MetadataService extends AvailabilityService {
  search(query: string, page: number): Promise<SearchResult>;
  details(id: string): Promise<Title>;
}
export class MetadataError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
export function parseId(id: string) {
  const match = /^tmdb:(movie|tv):([1-9][0-9]{0,9})$/.exec(id);
  if (!match) throw new MetadataError("Title not found.", 404);
  return { type: match[1] as "movie" | "tv", id: match[2] };
}
type RecordData = {
  id: number; title?: string; name?: string; overview?: string;
  release_date?: string; first_air_date?: string; poster_path?: string;
  genres?: { id: number; name: string }[]; genre_ids?: number[]; adult?: boolean;
  media_type?: string; runtime?: number; episode_run_time?: number[];
  vote_average?: number; vote_count?: number; original_language?: string;
};
export function normalize(data: RecordData, type: "movie" | "tv", genres: Record<number, string> = {}): Title {
  if (!Number.isSafeInteger(data.id) || data.id <= 0 || !(data.title || data.name)) throw new MetadataError("Invalid title response.");
  const date = (type === "movie" ? data.release_date : data.first_air_date) || "";
  const runtime = type==="tv" ? data.episode_run_time?.[0] : data.runtime;
  const names = data.genres?.map(g => g.name) ?? (data.genre_ids ?? []).flatMap(id => genres[id] ? [genres[id]] : []);
  return {
    ...(runtime && runtime>0 ? { runtime } : {}),
    ...(data.vote_count && data.vote_count>0 && data.vote_average!=null ? {rating:data.vote_average} : {}),
    ...(data.original_language==="ja" && names.includes("Animation") ? {anime:true} : {}),
    id: `tmdb:${type}:${data.id}`, source: "tmdb", externalId: data.id, mediaType: type,
    name: (type === "movie" ? data.title : data.name) || "Untitled",
    type: type === "movie" ? "Movie" : "Series",
    year: /^\d{4}-\d{2}-\d{2}$/.test(date) ? Number(date.slice(0, 4)) : null,
    releaseDate: date, overview: data.overview || "",
    genres: names,
    posterUrl: data.poster_path && /^\/[a-zA-Z0-9._-]+$/.test(data.poster_path) ? `https://image.tmdb.org/t/p/w500${data.poster_path}` : undefined,
  };
}
export function createTmdbService(token?: string, apiKey?: string, request: typeof fetch = fetch): MetadataService {
  async function get(path: string, params: Record<string, string> = {}) {
    if (!token && !apiKey) throw new MetadataError("Movie and TV search is not configured yet. You can still use your saved library and sample titles.", 503);
    const url = new URL("https://api.themoviedb.org/3/" + path);
    Object.entries({ language: "en-US", ...params }).forEach(([k, v]) => url.searchParams.set(k, v));
    if (!token && apiKey) url.searchParams.set("api_key", apiKey);
    let response: Response;
    try {
      response = await request(url, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(8000), cache: "no-store" });
    } catch { throw new MetadataError("Couldn't reach TMDB. Please try again."); }
    if (!response.ok) throw new MetadataError(response.status === 404 ? "Title not found." : response.status === 429 ? "TMDB is busy. Please try again shortly." : "TMDB is unavailable. Please try again later.", response.status === 404 ? 404 : response.status === 429 ? 429 : 502);
    try { return await response.json(); } catch { throw new MetadataError("Invalid response from TMDB."); }
  }
  return {
    ...createAvailabilityService(get),
    async search(query, page) {
      if (!query.trim() || query.length > 200 || !Number.isInteger(page) || page < 1 || page > 500) throw new MetadataError("Enter a search of 1–200 characters and a valid page.", 400);
      const [data, movies, shows] = await Promise.all([
        get("search/multi", { query: query.trim(), page: String(page), include_adult: "false" }),
        get("genre/movie/list"), get("genre/tv/list"),
      ]);
      if (!Array.isArray(data.results) || !Array.isArray(movies.genres) || !Array.isArray(shows.genres)) throw new MetadataError("Invalid response from TMDB.");
      const genreMap = (list: { id: number; name: string }[]) => Object.fromEntries(list.map(g => [g.id, g.name]));
      return { titles: data.results.filter((r: RecordData) => !r.adult && (r.media_type === "movie" || r.media_type === "tv"))
        .map((r: RecordData) => normalize(r, r.media_type as "movie" | "tv", genreMap(r.media_type === "movie" ? movies.genres : shows.genres))),
        page, totalPages: Math.min(500, Number(data.total_pages) || 0) };
    },
    async details(id) {
      const parsed = parseId(id);
      const data = await get(`${parsed.type}/${parsed.id}`);
      if (data.adult) throw new MetadataError("Title not available.", 404);
      return normalize(data, parsed.type);
    },
  };
}
