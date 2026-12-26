import { bearer, cookie, gateway, respond, sameOrigin } from "@/features/admin/server";

export async function POST(request: Request) {
  const token = bearer(request);
  const client = gateway(token);
  if (!client || !token) return respond(403);
  const { data, error } = await client.rpc("console_allowed");
  const allowed = !error && data === true;
  const response = respond(allowed ? 200 : 403);
  response.cookies.set(cookie, allowed ? token : "", { path: "/admin", httpOnly: true, sameSite: "strict",
    secure: request.headers.get("x-forwarded-proto") === "https" || new URL(request.url).protocol === "https:", maxAge: allowed ? 600 : 0 });
  return response;
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return respond(403);
  const response = respond(200);
  response.cookies.set(cookie, "", { path: "/admin", maxAge: 0 });
  return response;
}
