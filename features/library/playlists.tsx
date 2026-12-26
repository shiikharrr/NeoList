"use client";

import { useState } from "react";
import { ArrowLeft, ChevronRight, ListVideo, Pin, PinOff, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Cover, Empty, Modal, Problem } from "./controls";
import { useGuest, useChange } from "./guest";
import { ListForm, NewPlaylist } from "./list-form";
import { savedTitles, type Playlist } from "./model";
import { SmartDetail, SmartLists } from "../decision/smart";
import { TitleBrowser } from "./titles";

export function PlaylistGrid({ limit }: { limit?: number }) {
  const { state } = useGuest();
  const lists = [...state.playlists].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  if (!lists.length) return (
    <Empty>
      <ListVideo />Create your first playlist for a mood, a weekend or a movie night.
      {!limit && <NewPlaylist />}
    </Empty>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {lists.slice(0, limit).map(list => {
        const titles = savedTitles(state, list.id);
        return (
          <Link key={list.id} href={`/playlists?list=${list.id}`}
            className="flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-surface p-4 hover:bg-elevated">
            {titles.length ? <Cover title={titles[0]} className="h-20 w-14 rounded-lg" /> :
              <span className="grid h-20 w-14 shrink-0 place-items-center rounded-lg bg-elevated"><ListVideo /></span>}
            <span className="min-w-0 flex-1">
              <span className="block break-words font-display text-lg font-semibold">{list.name}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1 text-sm text-muted">
                {list.pinned && <><Pin size={14} />Pinned · </>}{titles.length} {titles.length === 1 ? "title" : "titles"}
              </span>
            </span>
            <ChevronRight className="shrink-0 text-muted" size={18} />
          </Link>
        );
      })}
    </div>
  );
}

function Members({ list, close }: { list: Playlist; close: () => void }) {
  const { state } = useGuest();
  const { submit, pending, error } = useChange();
  const [ids, setIds] = useState(() => savedTitles(state, list.id).map(t => t.id));
  return (
    <Modal name="Choose from Collection" close={close}>
      <p className="mb-3 break-words text-sm text-muted">Select the titles to keep in {list.name}. Unchecked titles stay in Collection.</p>
      {savedTitles(state).map(t => (
        <label key={t.id} className="flex cursor-pointer items-center gap-3 border-t border-border py-2">
          <Cover title={t} className="h-14 w-10 rounded" />
          <span className="flex-1">{t.name}</span>
          <input className="size-5" type="checkbox" checked={ids.includes(t.id)}
            onChange={e => setIds(e.target.checked ? [...ids, t.id] : ids.filter(id => id !== t.id))} />
        </label>
      ))}
      <Problem error={error} />
      <button className="primary sticky bottom-0 mt-3 w-full" disabled={pending}
        onClick={() => submit({ kind: "members", id: list.id, contentIds: ids }, close)}>Save titles</button>
    </Modal>
  );
}

function PlaylistDetail({ list }: { list: Playlist }) {
  const { state } = useGuest();
  const { pending, submit, error } = useChange();
  const [dialog, setDialog] = useState<"rename" | "delete" | "members">();
  const router = useRouter();
  const titles = savedTitles(state, list.id);
  const close = () => setDialog(undefined);
  return (
    <>
      <Link href="/playlists" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white"><ArrowLeft size={16} />All playlists</Link>
      <h1 className="page-title">{list.name}</h1>
      <div className="flex flex-wrap gap-2">
        {state.items.length > 0 && <button className="primary" onClick={() => setDialog("members")}><Plus size={16} />Manage titles</button>}
        <button className="secondary" disabled={pending} onClick={() => submit({ kind: "pin", id: list.id })}>
          {list.pinned ? <><PinOff size={16} />Unpin</> : <><Pin size={16} />Pin</>}
        </button>
        <button className="secondary" onClick={() => setDialog("rename")}>Rename</button>
        <button className="secondary" onClick={() => setDialog("delete")}>Delete</button>
      </div>
      <Problem error={error} />
      {titles.length ? <TitleBrowser titles={titles} /> :
        <Empty>{state.items.length ? "Use Manage titles to add picks from Collection." : "Save a title in Discover, then edit it to add it here."}
          <Link className="secondary" href="/discover">Discover titles</Link>
        </Empty>}
      {dialog === "members" && <Members list={list} close={close} />}
      {dialog === "rename" && <ListForm list={list} close={close} />}
      {dialog === "delete" && (
        <Modal name="Delete playlist?" close={close}>
          <div className="grid gap-4">
            <p className="break-words text-muted">Delete “{list.name}”? Titles and personal details stay in Collection.</p>
            <Problem error={error} />
            <button className="primary" disabled={pending}
              onClick={() => submit({ kind: "delete", id: list.id }, () => {
                if (navigator.onLine) router.replace("/playlists");
                else location.replace("/playlists");
              })}>Delete playlist</button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Playlists() {
  const params = useSearchParams();
  const { state } = useGuest();
  const smart=state.smartPlaylists?.find(p=>p.id===params.get("smart"));
  if (smart) return <SmartDetail key={smart.id} list={smart}/>;
  const id = params.get("list");
  const list = state.playlists.find(p => p.id === id);
  if (list) return <PlaylistDetail key={id} list={list} />;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title">Playlists</h1>
        {state.playlists.length > 0 && <NewPlaylist />}
      </div>
      {id && <p role="status" className="text-muted">This playlist is no longer available.</p>}
      <PlaylistGrid />
      <SmartLists />
    </>
  );
}
