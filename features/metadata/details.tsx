"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AvailabilityPanel } from "../availability/client";
import { catalog, type Title } from "../library/catalog";
import { useGuest } from "../library/guest";
import { Cover, Problem } from "../library/controls";
import { TitleEditor } from "../library/titles";
import { MetadataCredits } from "./credits";
import { useOnline } from "../pwa/network";
export function TitleDetails({ id }: { id: string }) {
  const online = useOnline();
  const { state } = useGuest();
  const cached = state.metadata?.[id] ?? catalog.find(t => t.id === id);
  const [remote, setRemote] = useState<Title>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!id.startsWith("tmdb:") || !online) { setLoading(false); setError(""); return; }
    let active = true;
    const controller = new AbortController();
    setLoading(true); setError("");
    fetch(`/api/metadata/title?id=${encodeURIComponent(id)}`, { signal: controller.signal }).then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (active) setRemote(data);
    }).catch(e => { if (active) setError(e.message || "Couldn't load title."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [id, attempt, online]);
  const title = remote ?? cached;
  return <div className="space-y-5">
    <Link className="secondary inline-flex" href="/discover">Back to Discover</Link>
    {loading && <p role="status">Loading title details…</p>}
    <Problem error={error} />
    {error && <button className="secondary" onClick={() => setAttempt(a => a + 1)}>Retry details</button>}
    {error && cached && <p className="text-muted">Showing your saved metadata.</p>}
    {!title && !loading && !error && <h1 className="page-title">Title not found</h1>}
    {title && <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
      <Cover key={title.posterUrl ?? title.id} title={title} className="aspect-[2/3] w-40 rounded-xl sm:w-full" />
      <div className="space-y-4">
        <h1 className="page-title">{title.name}</h1>
        <p className="text-muted">{title.type} · {title.source === "tmdb" ? "TMDB" : "Fictional sample"}</p>
        <p>{title.genres.join(" · ") || "Genres unavailable"}</p>
        <p>{title.type === "Series" ? "First aired" : "Release date"} · {title.releaseDate || (title.year ? `${title.year} (year only)` : "Unknown")}</p>
        <p className="whitespace-pre-line leading-7 text-muted">{title.overview || (title.source ? "No description available." : "A fictional development fixture for trying your collection and playlists.")}</p>
        <button className="primary" onClick={() => setEditing(true)}>{state.items.some(i => i.contentId === id) ? "Edit saved title" : "Save to Collection"}</button>
        {title.source && <a className="secondary inline-flex" href={`https://www.themoviedb.org/${title.mediaType}/${title.externalId}`}>View on TMDB</a>}
      </div>
    </div>}
    {title && <AvailabilityPanel id={id} details />}
    {editing && title && <TitleEditor title={title} close={() => setEditing(false)} />}
    {id.startsWith("tmdb:") && <MetadataCredits />}
  </div>;
}
