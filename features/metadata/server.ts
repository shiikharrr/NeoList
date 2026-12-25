import "server-only";
// Only route handlers import this module. Credentials never enter client props.
import { createTmdbService, MetadataError, type MetadataService } from "./service";
export const metadataService: MetadataService = createTmdbService(process.env.TMDB_READ_ACCESS_TOKEN, process.env.TMDB_API_KEY);
export function metadataFailure(error: unknown) {
  return Response.json({ error: error instanceof MetadataError ? error.message : "Metadata is unavailable. Please try again." },
    { status: error instanceof MetadataError ? error.status : 502 });
}
