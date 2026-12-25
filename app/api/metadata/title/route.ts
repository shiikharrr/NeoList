import { metadataService, metadataFailure } from "@/features/metadata/server";
export async function GET(request: Request) {
  try { return Response.json(await metadataService.details(new URL(request.url).searchParams.get("id") ?? "")); }
  catch (error) { return metadataFailure(error); }
}
