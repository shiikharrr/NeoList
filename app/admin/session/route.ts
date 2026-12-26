import { bearer, cookie, gateway, respond, sameOrigin } from "@/features/admin/server";

export async function POST(request: Request) {
  const token = bearer(request);
  const client = gateway(token);
  if (!client || !token) return respond(403);
  const [admin, review] = await Promise.all([client.rpc("console_allowed"), client.rpc("moderation_allowed")]);
  const allowed = !admin.error && admin.data === true;
  const moderate = !review.error && review.data === true;
  const response = respond(allowed || moderate ? 200 : 403);
  for (const [path, enabled] of [["/admin", allowed], ["/moderation", moderate]] as const) {
    response.cookies.set(path === "/admin" ? cookie : "wahh-review", enabled ? token : "", {
      path, httpOnly: true, sameSite: "strict", maxAge: enabled ? 600 : 0,
      secure: request.headers.get("x-forwarded-proto") === "https" || new URL(request.url).protocol === "https:",
    });
  }
  if (allowed) response.headers.set("X-Admin", "1");
  if (moderate) response.headers.set("X-Moderation", "1");
  return response;
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return respond(403);
  const response = respond(200);
  response.cookies.set("wahh-review", "", { path: "/moderation", maxAge: 0 });
  response.cookies.set(cookie, "", { path: "/admin", maxAge: 0 });
  return response;
}
