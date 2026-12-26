"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./client";
import { observeSession } from "./session";

const Auth = createContext<{ session: Session | null; ready: boolean; configured: boolean }>({
  session: null, ready: false, configured: false,
});
export function useAuth() { return useContext(Auth); }
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const client = supabase();
  useEffect(() => {
    if (!client) { setReady(true); return; }
    const { data } = client.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        setRecovery(false);
        void fetch("/admin/session", { method:"DELETE" }).catch(()=>{});
        if (location.pathname.startsWith("/admin") || location.pathname.startsWith("/moderation")) location.replace("/profile");
      }
    });
    const stop = observeSession<Session>(client.auth, next => { setSession(next); setReady(true); });
    return () => { stop(); data.subscription.unsubscribe(); };
  }, [client]);
  if (recovery && session) return <Recovery finish={()=>setRecovery(false)} />;
  return <Auth.Provider value={{ session, ready, configured: !!client }}>{children}</Auth.Provider>;
}

function Recovery({ finish }: { finish: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  return <main className="mx-auto max-w-md space-y-4 p-6">
    <h1 className="page-title">WAHHList account recovery</h1>
    {done ? <p role="status">Password updated.</p> : <form className="grid gap-4" onSubmit={async e=>{
      e.preventDefault();
      const password = String(new FormData(e.currentTarget).get("password"));
      setBusy(true);
      try {
        const result = await supabase()!.auth.updateUser({password});
        if (result.error) throw result.error;
        setDone(true);
      } catch { setError("Couldn’t update your password. Try a different password or request a fresh link."); }
      finally { setBusy(false); }
    }}>
      <label className="label">New password<input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>Update password</button>
    </form>}
    <button className="secondary" disabled={busy} onClick={finish}>{done?"Continue":"Cancel"}</button>
  </main>;
}
