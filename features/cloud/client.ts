"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
let client: SupabaseClient | null | undefined;
export function supabase() {
  if (typeof window === "undefined") return null;
  if (client !== undefined) return client;
  // Supabase's Data API panel also offers a REST endpoint. The SDK appends its own paths.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key) : null;
  return client;
}
export function authMessage(message: string) {
  if (/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
  if (/email not confirmed/i.test(message)) return "Confirm your email before signing in.";
  if (/fetch|network|timeout/i.test(message)) return "Couldn’t connect. Check your connection and retry.";
  if (/rate|too many/i.test(message)) return "Too many attempts. Please try again later.";
  return "The account request couldn’t be completed. Check your details and try again.";
}
