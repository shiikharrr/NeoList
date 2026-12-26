import { metadataService, metadataFailure } from "@/features/metadata/server";
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  try {
    return Response.json(p.get("options") === "1"
      ? await metadataService.availabilityOptions(p.get("country") ?? "IN")
      : await metadataService.availability(p.get("id") ?? "", p.get("country") ?? "IN"));
  } catch (error) { return metadataFailure(error); }
}
