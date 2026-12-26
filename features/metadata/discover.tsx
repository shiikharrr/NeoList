"use client";
import { useEffect, useState } from "react";
import { catalog } from "../library/catalog";
import { PosterGrid, TitleBrowser } from "../library/titles";
import { Empty, Problem } from "../library/controls";
import { MetadataCredits } from "./credits";
import type { SearchResult } from "./service";
import { useOnline } from "../pwa/network";
export function MetadataDiscover() {
  const online = useOnline();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [sample, setSample] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ result?: SearchResult; error?: string; loading?: boolean }>({});
  useEffect(() => {
    if (!online || sample || !query.trim()) { setState({}); return; }
    const controller = new AbortController();
    let active = true;
    setState({ loading: true });
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/metadata/search?q=${encodeURIComponent(query.trim())}&page=${page}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (active) setState({ result: data });
      } catch (error) {
        if (active) setState({ error: error instanceof Error ? error.message : "Search failed. Please retry." });
      }
    }, 350);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [query, page, sample, attempt, online]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button className="secondary" aria-pressed={!sample} onClick={() => setSample(false)}>Movies & TV</button>
        <button className="secondary" aria-pressed={sample} onClick={() => setSample(true)}>Sample titles</button>
      </div>
      {sample ? <><p className="text-muted">Fictional development fixtures. Existing saved samples remain available.</p><TitleBrowser titles={catalog} discover /></> : <>
        <label className="label">Search movies and TV shows
          <input type="search" className="field" maxLength={200} value={query} placeholder="Search TMDB" disabled={!online}
            onChange={e => { setQuery(e.target.value); setPage(1); }} />
        </label>
        {!online && <p>TMDB search requires a connection. Sample titles and your saved library remain available.</p>}
        {state.loading && online && <p role="status">Searching TMDB…</p>}
        {state.error && <><Problem error={state.error} /><button className="secondary" onClick={() => setAttempt(a => a + 1)}>Retry search</button></>}
        {!query.trim() && <Empty>Search for a movie or TV show to find your next watch.</Empty>}
        {state.result && <>
          <p role="status" className="text-sm text-muted">Page {page} · {state.result.titles.length} movies and TV shows</p>
          {state.result.titles.length ? <PosterGrid titles={state.result.titles} /> : <Empty>No movies or TV shows on this page. Try another page or search.</Empty>}
          <div className="flex gap-3">
            <button className="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous page</button>
            <button className="secondary" disabled={page >= state.result.totalPages} onClick={() => setPage(p => p + 1)}>Next page</button>
          </div>
        </>}
      </>}
      <MetadataCredits />
    </div>
  );
}
