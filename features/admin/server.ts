import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const cookie = "wahh-console";
const root = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export function gateway(token?: string) {
  if (!root || !key || !token) return null;
  return createClient(root, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
}
export function respond(status: number) {
  return NextResponse.json({ ok: status === 200 }, { status, headers: { "Cache-Control": "private, no-store" } });
}
export function sameOrigin(request: Request) {
  const host = request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.slice(0,-1);
  return !!host && request.headers.get("origin") === protocol + "://" + host;
}
export function bearer(request: Request) {
  if (!sameOrigin(request) ||
    request.headers.get("content-type") !== "application/json") return;
  return request.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
}
export async function recovery(address: string) {
  const client = createClient(root!,key!,{auth:{ persistSession:false, autoRefreshToken:false, detectSessionInUrl:false }});
  const { error } = await client.auth.resetPasswordForEmail(address);
  return !error;
}
