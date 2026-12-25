"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { HardDrive } from "lucide-react";
import { applyChange, LibraryError, type Change, type Library } from "./model";
import { guestRepository } from "./storage";

type Guest = {
  state: Library;
  pending: boolean;
  commit: (change: Change) => Promise<void>;
};
const Context = createContext<Guest | null>(null);

export function useGuest() {
  const guest = useContext(Context);
  if (!guest) throw new Error("Guest library unavailable");
  return guest;
}

export function StorageNotice() {
  return (
    <aside className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-sm leading-6 text-muted">
      <HardDrive size={20} className="mt-0.5 shrink-0 text-white" aria-hidden />
      <p><strong className="text-white">Guest library · This browser only.</strong>{" "}
        Clearing site data, losing this device, uninstalling your browser or ending a private session can erase your library. There’s no cloud backup.</p>
    </aside>
  );
}

export function GuestLibrary({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Library>();
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    guestRepository.load().then(data => {
      if (active) setState(data);
    }).catch(error => {
      if (active) setFailure(error instanceof LibraryError ? error.message :
        "Couldn’t open the local library. Allow site storage in your browser and try again.");
    });
    return () => { active = false; };
  }, [attempt]);

  async function commit(change: Change) {
    if (!state || lock.current) throw new LibraryError("Please wait for the previous change.");
    lock.current = true;
    setPending(true);
    try {
      const updated = await guestRepository.save(applyChange(state, change));
      setState(updated);
    } catch (error) {
      if (error instanceof LibraryError) throw error;
      throw new LibraryError("Couldn’t save changes. Check available space and site storage, then retry.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  if (failure) return (
    <div role="alert" className="space-y-4">
      <p>{failure}</p>
      <button className="primary" onClick={() => { setFailure(""); setAttempt(n => n + 1); }}>Try again</button>
    </div>
  );
  if (!state) return <p role="status" className="text-muted">Opening local library…</p>;
  return <Context.Provider value={{ state, pending, commit }}>{children}</Context.Provider>;
}

export function useChange() {
  const { commit, pending } = useGuest();
  const [error, setError] = useState("");
  async function submit(change: Change, done?: () => void) {
    setError("");
    try {
      await commit(change);
      done?.();
    } catch (e) {
      setError(e instanceof LibraryError ? e.message : "Couldn’t save changes. Please retry.");
    }
  }
  return { submit, pending, error };
}
