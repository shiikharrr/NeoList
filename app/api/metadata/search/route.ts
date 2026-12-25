import { metadataService, metadataFailure } from "@/features/metadata/server";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try { return Response.json(await metadataService.search(params.get("q") ?? "", Number(params.get("page") ?? 1))); }
  catch (error) { return metadataFailure(error); }
}
