import { bearer, gateway, respond } from "@/features/admin/server";
import { parseReview } from "@/features/admin/review";

export async function POST(request: Request) {
  const client = gateway(bearer(request));
  if (!client) return respond(403);
  const input = await request.json().catch(() => null);
  const args = input && parseReview(input);
  if (!args) return respond(400);
  const { data, error } = await client.rpc("moderation_review", args);
  if (error) return respond(error.code === "42501" ? 403 : error.code === "22023" ? 400 : 503);
  return respond(data === true ? 200 : 409);
}
