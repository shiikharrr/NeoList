"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../cloud/auth";
import { actions, roles, type Action } from "./policy";

function post(path: string, token: string, body: object) {
  return fetch("/admin/" + path, { method: "POST", cache: "no-store", body: JSON.stringify(body),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" } });
}

export function ConsoleEntry() {
  const token = useAuth().session?.access_token;
  const [allowed, setAllowed] = useState<{ token:string; admin:boolean; review:boolean }>();
  useEffect(() => {
    if (!token) return;
    let active = true;
    async function check() {
      const response = await post("session", token!, {}).catch(() => null);
      if (active) setAllowed(response?.ok ? { token:token!, admin:response.headers.has("X-Admin"),
        review:response.headers.has("X-Moderation") } : undefined);
    }
    void check();
    const timer = window.setInterval(check, 480000);
    return () => { active = false; clearInterval(timer); };
  }, [token]);
  // Force a new document so a previous account's router cache cannot supply admin data.
  if (!token || allowed?.token !== token) return null;
  return <>
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
    {allowed.admin && <a className="secondary" href="/admin">Admin console</a>}
    {allowed.review && <a className="secondary" href="/moderation">Moderation</a>}
  </>;
}

export function AccountActions({ id, role, suspended, requested }: {
  id: string; role: string; suspended: boolean; requested: boolean;
}) {
  const { session } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [operation, select] = useState<Action>("reset");
  const [next, setNext] = useState(role);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const phrase = "DELETE " + id;
  const options: Action[] = session?.user.id === id ? ["reset"] :
    [suspended ? "unblock" : "suspend","role","reset",requested ? "delete" : "request"];
  async function submit() {
    if (!session) return;
    setBusy(true);
    const result = await post("action",session.access_token,{ subject:id, operation, role:next,
      confirmation: operation === "delete" ? confirmation : operation }).catch(() => null);
    setBusy(false);
    if (!result?.ok) {
      fail(result?.status === 429 ? "Too many actions. Try again later." :
        "Action could not be confirmed. Check the audit log and reopen Admin from Profile.");
      return;
    }
    location.replace((operation === "delete" ? "/admin/users" : location.pathname) + "?done=" + operation);
  }
  return <section className="flex flex-wrap gap-2">
    {options.map(key => <button key={key} className="secondary" onClick={() => {
      select(key); fail(""); setConfirmation(""); setNext(role); dialog.current?.showModal();
    }}>{actions[key]}</button>)}
    <dialog ref={dialog} aria-labelledby="confirm" className="m-auto w-[90%] max-w-md space-y-4 rounded-xl border border-border bg-surface p-5 text-white"
      onCancel={e => { if (busy) e.preventDefault(); }}>
      <h2 className="section-title" id="confirm">{actions[operation]}?</h2>
      <p className="break-all text-sm text-muted">Account {id}</p>
      {operation === "role" && <label className="label">New access level
        <select className="field" value={next} onChange={e=>setNext(e.target.value)}>
          {roles.map(r=><option key={r}>{r}</option>)}
        </select></label>}
      {operation === "delete" && <label className="label break-all">This permanently deletes the account and its cloud library. Type {phrase}
        <input className="field" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)} /></label>}
      {operation === "request" && <p>This records a request. Permanent deletion requires another confirmation.</p>}
      {operation === "reset" && <p>Supabase will send a recovery link to the account email.</p>}
      {operation === "suspend" && <p>Cloud access stops. Local copies remain on the device.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="secondary" disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button className="primary" disabled={busy || (operation==="delete" && confirmation!==phrase) || (operation==="role" && next===role)}
          onClick={()=>void submit()}>{busy ? "Working…" : "Confirm"}</button>
      </div>
    </dialog>
  </section>;
}
