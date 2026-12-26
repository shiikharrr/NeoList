import Link from "next/link";
import { AvailabilityPanel, useAvailability, regionName } from "../availability/client";
import { matchesAvailability } from "../availability/filters";
import { useState } from "react";
import { BookmarkCheck, Plus, SlidersHorizontal } from "lucide-react";
import { genres, types, type Title } from "./catalog";
import { useChange, useGuest } from "./guest";
import { emptyFilters, matches, newItem, parseTags, priorities, statuses, type Item } from "./model";
import { Cover, Empty, Modal, Problem } from "./controls";
import { ListForm } from "./list-form";

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter(v => v !== value) : [...values, value];
}

export function TitleEditor({ title, close }: { title: Title; close: () => void }) {
  const { state } = useGuest();
  const { submit, pending, error } = useChange();
  const saved = state.items.find(i => i.contentId === title.id);
  const [item, setItem] = useState(() => saved ?? newItem(title.id));
  const [tags, setTags] = useState(item.tags.join(", "));
  const [selected, setSelected] = useState(() => state.memberships
    .filter(m => m.contentId === title.id).map(m => m.playlistId));
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState(false);

  if (removing) return (
    <Modal name="Remove from Collection?" close={() => setRemoving(false)}>
      <div className="grid gap-4">
        <p className="text-muted">This removes {title.name} from every playlist and erases its notes, tags, status and priority.</p>
        <Problem error={error} />
        <button className="primary" disabled={pending} onClick={() => submit({ kind: "remove", id: title.id }, close)}>Confirm removal</button>
      </div>
    </Modal>
  );

  return (
    <Modal name={title.name} close={close}>
      <form className="grid gap-4" onSubmit={e => {
        e.preventDefault();
        void submit({ kind: "save", title, item: { ...item, tags: parseTags(tags) }, playlistIds: selected }, close);
      }}>
        <div className="flex items-center gap-4 text-sm leading-6 text-muted">
          <Cover title={title} className="h-20 w-14 rounded-lg" />
          <p>{title.type} · {title.year ?? "Date unknown"} · {title.source === "tmdb" ? "TMDB" : "Fixture"}<br/>{title.genres.join(" · ")}</p>
        </div>
        <div className="grid gap-3 min-[400px]:grid-cols-2">
          <label className="label">Watch status
            <select className="field" value={item.status} onChange={e => setItem({ ...item, status: e.target.value as Item["status"] })}>
              {statuses.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="label">Priority
            <select className="field" value={item.priority} onChange={e => setItem({ ...item, priority: e.target.value as Item["priority"] })}>
              {priorities.map(p => <option key={p}>{p}</option>)}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">Playlists</legend>
          {state.playlists.map(p => (
            <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 break-all text-sm">
              <input type="checkbox" className="size-4 shrink-0" checked={selected.includes(p.id)} onChange={() => setSelected(toggle(selected, p.id))} />
              {p.name}
            </label>
          ))}
          <button type="button" className="flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white" onClick={() => setCreating(true)}>
            <Plus size={16} />New playlist
          </button>
        </fieldset>
        <label className="label">Personal tags (comma-separated)
          <input className="field" placeholder="Rainy day, With friends" value={tags} onChange={e => setTags(e.target.value)} />
        </label>
        <label className="label">Personal notes
          <textarea rows={3} className="field" placeholder="What made you save this?" value={item.notes} onChange={e => setItem({ ...item, notes: e.target.value })} />
        </label>
        <Problem error={error} />
        <button disabled={pending} className="primary">{saved ? "Save changes" : "Save to Collection"}</button>
        {saved && <button type="button" disabled={pending} className="secondary" onClick={() => setRemoving(true)}>Remove from Collection</button>}
      </form>
      {creating && <ListForm close={() => setCreating(false)} created={id => setSelected([...selected, id])} />}
    </Modal>
  );
}

export function PosterGrid({ titles, region }: { titles: Title[]; region?: string }) {
  const { state } = useGuest();
  const { submit, pending, error } = useChange();
  const [editing, setEditing] = useState<Title>();
  return (
    <>
      <Problem error={error} />
      <div className="poster-grid">
        {titles.map(title => {
          const item = state.items.find(i => i.contentId === title.id);
          return (
            <article key={title.id} className="min-w-0">
              <button className="group block w-full rounded-xl text-left" onClick={() => setEditing(title)} aria-label={`Open ${title.name}`}>
                <Cover title={title} className="aspect-[7/10] w-full rounded-xl ring-1 ring-inset ring-white/10 group-hover:ring-white/60" />
                <span className="mt-3 block font-display font-semibold">{title.name}</span>
                <span className="text-sm text-muted">{title.type} · {title.year}</span>
                <span className="mt-1 block text-xs leading-5 text-muted">{title.genres.join(" · ")}</span>
                {item && <span className="mt-2 block text-xs leading-5">{item.status} · {item.priority}</span>}
              </button>
              <Link className="mt-2 inline-flex min-h-11 items-center text-sm text-muted underline" href={`/titles/${encodeURIComponent(title.id)}`}>Title details</Link>
              <AvailabilityPanel id={title.id} region={region} />
              {item ? (
                <button className="secondary mt-3 w-full px-1" aria-label={`Edit ${title.name}`} onClick={() => setEditing(title)}>
                  <BookmarkCheck size={16} />Edit
                </button>
              ) : (
                <button className="primary mt-3 w-full px-1" aria-label={`Save ${title.name}`} disabled={pending}
                  onClick={() => submit({ kind: "save", title, item: newItem(title.id), playlistIds: [] })}>
                  <Plus size={16} />Save
                </button>
              )}
            </article>
          );
        })}
      </div>
      {editing && <TitleEditor title={editing} close={() => setEditing(undefined)} />}
    </>
  );
}

export function TitleBrowser({ titles, discover = false }: { titles: Title[]; discover?: boolean }) {
  const { state } = useGuest();
  const [filters, set] = useState(emptyFilters);
  const [providerFilter, setProviderFilter] = useState("");
  const [region, setRegion] = useState("");
  const [offerFilter, setOfferFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("");
  const availability = useAvailability(titles.map(t => t.id), region.length === 2 ? region : undefined);
  const availableProviders = [...new Map(Object.values(availability.entries).flatMap(e => e.data?.offers ?? []).map(p => [p.id, p])).values()].sort((a,b) => a.name.localeCompare(b.name));
  const [expanded, expand] = useState(false);
  const tags = new Set(state.items.flatMap(i => i.tags.map(t => t.toLowerCase())));
  // Keep an active filter visible even after editing away its final matching tag.
  if (filters.tag) tags.add(filters.tag);
  const filtered = titles.filter(t => matches(t, state.items.find(i => i.contentId === t.id), filters) && (() => {
    const data = availability.entries[t.id]?.data;
    if (!providerFilter && !offerFilter && !availabilityFilter) return true;
    if (!data) return false;
    return matchesAvailability(data, { provider: providerFilter, offer: offerFilter, availability: availabilityFilter, preferred: state.preferences?.providers ?? [] });
  })());
  const fields = [
    ["type", "Content type", types],
    ["status", "Watch status", statuses],
    ["priority", "Priority", priorities],
    ["tag", "Personal tag", [...tags].sort()],
  ] as const;
  const count = filters.genres.length + fields.filter(([key]) => filters[key]).length;

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <input className="field flex-1" aria-label="Search titles" type="search" placeholder="Search titles" value={filters.search}
          onChange={e => set({ ...filters, search: e.target.value })} />
        <button className="secondary px-3" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          <SlidersHorizontal size={16} />Filters{count > 0 && ` (${count})`}
        </button>
      </div>
      {!discover && <label className="label">Streaming provider · {regionName(availability.country)}
        <select className="field" value={providerFilter} onChange={e => setProviderFilter(e.target.value)}>
          <option value="">All providers</option><option value="preferred">Preferred services</option>
          {providerFilter && providerFilter !== "preferred" && !availableProviders.some(p => String(p.id) === providerFilter) && <option value={providerFilter}>Selected provider (no current offers)</option>}
          {availableProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>}
      {!discover && <div className="grid gap-3 sm:grid-cols-3">
        <label className="label">Filter region (two-letter code)<input className="field" maxLength={2} placeholder={availability.country} value={region} onChange={e => setRegion(/^[a-zA-Z]{0,2}$/.test(e.target.value) ? e.target.value.toUpperCase() : "")} /></label>
        <label className="label">Offer type<select className="field" value={offerFilter} onChange={e => setOfferFilter(e.target.value)}><option value="">Any offer</option>{Object.entries({flatrate:"Subscription",free:"Free",ads:"Ads-supported",rent:"Rent",buy:"Buy"}).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="label">Availability<select className="field" value={availabilityFilter} onChange={e => setAvailabilityFilter(e.target.value)}><option value="">Any</option><option value="now">Available now</option><option value="upcoming">Upcoming release</option><option value="none">No availability listed</option></select></label>
      </div>}
      {providerFilter && <p role="status" className="text-sm text-muted">Only confirmed matches are shown. Unchecked or unavailable titles are excluded.</p>}
      {providerFilter && titles.some(t => t.source && !availability.entries[t.id]) && <p role="status">Checking providers…</p>}
      {Object.values(availability.entries).some(e => e.error) && <button className="secondary" onClick={availability.retry}>Retry provider checks</button>}
      {expanded && (
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-4">
          <fieldset>
            <legend className="mb-3 text-sm font-medium">Genres · Match all selected</legend>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...genres, ...titles.flatMap(t => t.genres)])].sort().map(g => (
                <button key={g} aria-pressed={filters.genres.includes(g)}
                  className="secondary rounded-full px-3 aria-pressed:bg-white aria-pressed:text-black"
                  onClick={() => set({ ...filters, genres: toggle(filters.genres, g) })}>{g}</button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {fields.map(([key, label, choices]) => (!discover || key === "type") && (
              <label className="label" key={key}>{label}
                <select className="field" value={filters[key]} onChange={e => set({ ...filters, [key]: e.target.value })}>
                  <option value="">Any</option>
                  {choices.map(choice => <option key={choice}>{choice}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span role="status">{filtered.length} {filtered.length === 1 ? "title" : "titles"} · {titles.every(t => !t.source) ? "Local fixtures" : "Saved titles"}</span>
        {(count > 0 || filters.search || providerFilter || offerFilter || availabilityFilter || region) && <button className="min-h-11 text-white underline" onClick={() => { set(emptyFilters); setProviderFilter(""); setRegion(""); setOfferFilter(""); setAvailabilityFilter(""); }}>Clear all</button>}
      </div>
      {filtered.length ? <PosterGrid titles={filtered} region={region.length === 2 ? region : undefined} /> : <Empty>No titles match. Try fewer filters or a different search.</Empty>}
    </div>
  );
}
