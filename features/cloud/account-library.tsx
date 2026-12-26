"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LibraryContext } from "../library/guest";
import { applyChange, emptyLibrary, LibraryError, type Change, type Library } from "../library/model";
import { guestRepository } from "../library/storage";
import { Modal, Problem } from "../library/controls";
import { useOnline } from "../pwa/network";
import { supabase } from "./client";
import { mergeLibraries } from "./merge";
import { AccountRestricted, acknowledge, accountRecord, cloudGateway, planMigration, prepare, SyncConflict, type Choice, type Draft } from "./repository";

function Choices({ choose, busy, conflict }: { choose: (choice: Choice) => void; busy: boolean; conflict?: boolean }) {
  return <div className="grid gap-3">
    <p>{conflict ? "This account changed on another device. Choose how to resolve your local changes." :
      "Your device has a guest library. Choose what to copy into your account. Your guest copy stays on this device."}</p>
    <button disabled={busy} className="secondary" onClick={() => choose("device")}>Keep this device’s data</button>
    <p className="text-sm text-muted">This replaces the current account library with the device copy.</p>
    <button disabled={busy} className="secondary" onClick={() => choose("cloud")}>Use the cloud library</button>
    <button disabled={busy} className="primary" onClick={() => choose("merge")}>Merge both libraries</button>
    <p className="text-sm text-muted">Merge keeps cloud details for duplicate titles and combines matching playlists.</p>
  </div>;
}

export function AccountLibrary({ userId, children }: { userId: string; children: ReactNode }) {
  const online = useOnline();
  const [draft, setDraft] = useState<Draft>();
  const current = useRef<Draft | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [guest, setGuest] = useState<Library>();
  const [remote, setRemote] = useState<Library>();
  const [verified, setVerified] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [restricted, setRestricted] = useState(false);
  const [status, setStatus] = useState("Loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [clearOffer, setClearOffer] = useState(false);
  const syncing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  // Serialize local writes, including acknowledgements arriving during an edit.
  const update = useCallback((fn: (old: Draft | undefined) => Draft) => {
    const task = queue.current.then(async () => {
      const next = fn(current.current);
      await accountRecord(userId, next, current.current);
      current.current = next;
      if (mounted.current) setDraft(next);
      return next;
    });
    queue.current = task.catch(() => {});
    return task;
  }, [userId]);

  useEffect(() => {
    if (current.current) return;
    let active = true;
    (async () => {
      const local = await accountRecord<Draft>(userId);
      const device = await guestRepository.load();
      let cloud: Library | undefined;
      if (online && !local?.pending && !local?.verifyMigration) {
        try { cloud = await cloudGateway.read(); } catch (error) {
          if (error instanceof AccountRestricted) { if (active) setRestricted(true); return; }
          // Other errors can use the cached account copy.
        }
      }
      if (!active) return;
      if (!local && !cloud) { setError("Connect to load your account library, then retry."); setStatus("Unavailable"); return; }
      current.current = local;
      const next: Draft = cloud ? { library: cloud, base: cloud.revision, guestRevision: local?.guestRevision } : local!;
      await update(() => next);
      if (!active) return;
      setGuest(device); setRemote(cloud); setVerified(!!cloud);
      setStatus(next.pending ? "Sync pending" : cloud ? "Synced" : "Local account copy");
      setError("");
    })().catch(() => { if (active) setError("Couldn’t open your account library. Please retry."); });
    return () => { active = false; };
  }, [userId, online, attempt, update]);

  const pendingId = draft?.pending?.id;
  useEffect(() => {
    if (!online || !pendingId || conflict || syncing.current) return;
    const op = current.current?.pending;
    if (!op) return;
    syncing.current = true;
    setStatus("Syncing");
    cloudGateway.write(op.library, op.expected, op.id).then(async revision => {
      const latest = await update(old => {
        if (!old) throw new Error("Account copy unavailable.");
        return acknowledge(old, op, revision);
      });
      if (!mounted.current) return;
      if (!latest.pending) setStatus("Synced");
    }).catch(async e => {
      if (!mounted.current) return;
      if (e instanceof AccountRestricted) setRestricted(true);
      else if (e instanceof SyncConflict) {
        setConflict(true); setStatus("Conflict needs review");
        try { setRemote(await cloudGateway.read()); } catch { setRemote(undefined); }
      } else setStatus("Sync pending · local copy retained");
    }).finally(() => {
      syncing.current = false;
      // A newer pending operation may have arrived while the previous one was in flight.
      if (mounted.current && current.current?.pending?.id !== op.id && current.current?.pending) setAttempt(n => n + 1);
    });
  }, [online, pendingId, conflict, attempt, update]);

  useEffect(() => {
    if (!online || !draft?.verifyMigration || draft.pending || conflict) return;
    let active = true;
    cloudGateway.read().then(async checked => {
      if (!active || checked.revision < draft.base) return;
      await update(old => ({ ...old!, verifyMigration: false }));
      if (active) { setRemote(checked); setVerified(true); setClearOffer(true); setStatus("Synced"); }
    }).catch(() => { if (active) setStatus("Migration verification pending · retry sync"); });
    return () => { active = false; };
  }, [online, draft?.verifyMigration, draft?.pending, draft?.base, conflict, attempt, update]);

  async function commit(change: Change) {
    if (!current.current || conflict) throw new LibraryError("Resolve the sync conflict first.");
    await update(old => {
      if (!old) throw new LibraryError("Account library unavailable.");
      return prepare({ ...old, library: applyChange(old.library, change) });
    });
    setStatus(online ? "Sync pending" : "Offline · saved on this device");
  }
  async function choose(choice: Choice) {
    setBusy(true); setError("");
    try {
      const cloud = await cloudGateway.read();
      // Require a fresh revision for the explicit choice.
      if (remote && cloud.revision !== remote.revision) {
        setRemote(cloud); setError("The cloud library changed. Review your choice and try again."); return;
      }
      const device = conflict ? current.current!.library : guest!;
      await update(old => {
        if (!conflict) return planMigration(device, cloud, choice);
        const library = choice === "device" ? device : choice === "cloud" ? cloud : mergeLibraries(device, cloud);
        const abandonMigration = choice === "cloud" && old?.verifyMigration;
        const next: Draft = { library, base: cloud.revision,
          guestRevision: abandonMigration ? undefined : old?.guestRevision,
          verifyMigration: abandonMigration ? false : old?.verifyMigration };
        return choice === "cloud" ? next : prepare(next);
      });
      setConflict(false); setRemote(cloud); setVerified(true);
      setStatus(choice === "cloud" ? "Synced" : "Sync pending");
    } catch { setError("Couldn’t complete the choice. Your local data is unchanged. Please retry."); }
    finally { setBusy(false); }
  }
  async function clearGuest() {
    if (!guest || draft?.pending) return;
    setBusy(true);
    try {
      await guestRepository.save({ ...emptyLibrary(), revision: guest.revision + 1 });
      setGuest(undefined); setClearOffer(false);
    } catch { setError("Guest data changed in another tab. It was not cleared."); }
    finally { setBusy(false); }
  }
  if (restricted) return <section className="space-y-3">
    <p role="alert">Cloud access is restricted. Contact the project owner or sign out to use guest mode.</p>
    <button className="secondary" onClick={()=>location.reload()}>Check access again</button>
    <button className="secondary" onClick={()=>void supabase()?.auth.signOut({scope:"local"})}>Sign out</button>
  </section>;
  if (!draft) return <div className="space-y-3">
    <Problem error={error} />
    {error ? <><button className="secondary" onClick={() => setAttempt(n => n + 1)}>Retry account load</button>
      <button className="secondary" onClick={() => void supabase()?.auth.signOut()}>Sign out</button></> : <p role="status">Loading account library…</p>}
  </div>;
  const hasGuest = !!guest && !!(guest.smartPlaylists?.length || guest.items.length || guest.playlists.length || guest.preferences);
  const migrate = hasGuest && draft.guestRevision !== guest?.revision && verified && !draft.pending && !conflict;
  return <LibraryContext.Provider value={{ state: draft.library, pending: busy, commit,
    sync: { status: conflict ? "Conflict needs review" : !online ? "Offline · saved on this device" : status,
      retry: () => {
        if (!current.current?.pending && !syncing.current) current.current = undefined;
        setAttempt(n => n + 1);
      } } }}>
    {children}
    {(migrate || conflict || clearOffer) && <Modal name={conflict ? "Resolve sync conflict" : migrate ? "Move guest library to your account?" : "Library copied"} close={() => {
      if (clearOffer) setClearOffer(false);
    }}>
      <Problem error={error} />
      {conflict && (remote ? <Choices choose={c => void choose(c)} busy={busy} conflict /> :
        <button className="secondary" onClick={() => { setConflict(false); setAttempt(n => n + 1); }}>Retry cloud sync</button>)}
      {!conflict && migrate && <Choices choose={c => void choose(c)} busy={busy} />}
      {!conflict && !migrate && clearOffer && <div className="grid gap-3">
        <p>Your account copy is verified. Keep the guest copy or clear it from this device.</p>
        <button className="secondary" onClick={() => setClearOffer(false)}>Keep guest copy</button>
        <button className="secondary" disabled={busy} onClick={() => void clearGuest()}>Clear guest copy</button>
      </div>}
    </Modal>}
  </LibraryContext.Provider>;
}
