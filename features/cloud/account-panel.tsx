"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "./auth";
import { ConsoleEntry } from "../admin/controls";
import { authMessage, supabase } from "./client";
import { validateCredentials } from "./merge";
import { useGuest } from "../library/guest";
import { Problem } from "../library/controls";

export function AccountIndicator() {
  const { session } = useAuth();
  return <>{session ? "Account" : "Guest · Local only"}</>;
}
export function AccountPanel() {
  const { session, configured } = useAuth();
  const { sync } = useGuest();
  const [mode, setMode] = useState<"signup" | "signin">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    const invalid = validateCredentials(email, password, mode);
    if (invalid) { setError(invalid); return; }
    const client = supabase();
    if (!client) return;
    setBusy(true);
    try {
      const result = mode === "signup"
        ? await client.auth.signUp({ email: email.trim(), password })
        : await client.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) { setError(authMessage(result.error.message)); return; }
      setPassword("");
      if (mode === "signup" && !result.data.session) setNotice("Check your email to confirm your account, then sign in.");
    } catch { setError("Couldn’t connect. Please retry."); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true); setError("");
    try {
      const { error } = await supabase()!.auth.signOut({ scope: "local" });
      if (error) setError("Couldn’t sign out. Please retry.");
    } catch { setError("Couldn’t sign out. Please retry."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 rounded-2xl border border-border bg-surface p-4">
    <h2 className="section-title">{session ? "Account" : "Guest mode"}</h2>
    {session ? <>
      <p className="break-all">{session.user.email}</p>
      <ConsoleEntry />
      <p role="status" className="text-sm text-muted">Cloud sync · {sync?.status ?? "Loading"}</p>
      <div className="flex flex-wrap gap-2">
        <button className="secondary" onClick={sync?.retry}>Retry sync</button>
        <button className="secondary" disabled={busy} onClick={() => void signOut()}>Sign out</button>
      </div>
      <p className="text-sm text-muted">Account changes are saved on this device first and sync when connected. Pending changes stay on this device after sign-out. Contact an administrator for account deletion.</p>
    </> : <>
      <p className="text-sm text-muted">Guest data is stored on this device. Clearing browser storage may remove it. An account enables cloud backup of your library and private notes.</p>
      {configured ? <>
        <div className="flex gap-2">
          {(["signin", "signup"] as const).map(m => <button key={m} className="secondary" aria-pressed={mode === m}
            onClick={() => { setMode(m); setError(""); setNotice(""); }}>{m === "signin" ? "Sign in" : "Sign up"}</button>)}
        </div>
        <form className="grid gap-3" onSubmit={submit} noValidate>
          <label className="label">Email<input className="field" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label className="label">Password<input className="field" type={visible ? "text" : "password"}
            autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} /></label>
          <button className="secondary justify-self-start" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}{visible ? "Hide password" : "Show password"}
          </button>
          <button className="primary" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
        </form>
      </> : <p className="text-sm text-muted">Account sync is not configured on this installation.</p>}
    </>}
    <Problem error={error} />
    {notice && <p role="status">{notice}</p>}
    <p className="text-sm text-muted">WAHHList stores the library data needed for sync. Personal notes are private to your account.</p>
  </section>;
}
