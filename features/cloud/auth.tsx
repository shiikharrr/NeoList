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
  const client = supabase();
  useEffect(() => {
    if (!client) { setReady(true); return; }
    return observeSession<Session>(client.auth, next => { setSession(next); setReady(true); });
  }, [client]);
  return <Auth.Provider value={{ session, ready, configured: !!client }}>{children}</Auth.Provider>;
}
