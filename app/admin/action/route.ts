import { bearer, gateway, recovery, respond } from "@/features/admin/server";
import { parseAction } from "@/features/admin/policy";

export async function POST(request: Request) {
  const client = gateway(bearer(request));
  if (!client) return respond(403);
  const input = await request.json().catch(() => null);
  const args = input && parseAction(input);
  if (!args) return respond(400);
  const { data, error } = await client.rpc("console_action", args);
  if (error || !data?.ok) return respond(data?.limited ? 429 : 403);
  if (args.operation === "reset" && !await recovery(data.email).catch(() => false)) {
    await client.rpc("console_action", { subject: args.subject, operation: "reset_failed", confirmation: "reset_failed" });
    return respond(502);
  }
  return respond(200);
}
