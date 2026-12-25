"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useChange } from "./guest";
import { Modal, Problem } from "./controls";
import type { Playlist } from "./model";

export function ListForm({ list, close, created }: {
  list?: Playlist;
  close: () => void;
  created?: (id: string) => void;
}) {
  const { submit, error, pending } = useChange();
  const [name, setName] = useState(list?.name ?? "");
  return (
    <Modal name={list ? "Rename playlist" : "Create a playlist"} close={close}>
      <form className="grid gap-5" onSubmit={e => {
        e.preventDefault();
        if (list) return void submit({ kind: "rename", id: list.id, name }, close);
        // A phone opening the dev server over local HTTP may lack randomUUID.
        const id = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
        void submit({ kind: "create", id, name }, () => { close(); created?.(id); });
      }}>
        <label className="label">Playlist name
          <input className="field" required maxLength={80} placeholder="Weekend movies" value={name} onChange={e => setName(e.target.value)} />
        </label>
        <Problem error={error} />
        <button className="primary" disabled={pending}>{list ? "Save name" : "Create playlist"}</button>
      </form>
    </Modal>
  );
}

export function NewPlaylist({ created }: { created?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="secondary" onClick={() => setOpen(true)}><Plus size={17} />Create a playlist</button>
      {open && <ListForm created={created} close={() => setOpen(false)} />}
    </>
  );
}
