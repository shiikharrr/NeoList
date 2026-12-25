# Metadata integration

WAHHList searches movies and TV shows through a replaceable MetadataService. The TMDB adapter normalizes shared metadata into Title records. Same-origin route handlers own credentials and upstream requests. Browser code never imports the server credential module.

## Local configuration

1. Obtain a developer credential in your [TMDB account API settings](https://www.themoviedb.org/settings/api).
2. Copy `.env.example` to `.env.local`.
3. Set `TMDB_READ_ACCESS_TOKEN` to the API Read Access Token. Alternatively set `TMDB_API_KEY` to the v3 API key. The token takes precedence when both are provided.
4. Restart `npm run dev`.

Never use a NEXT_PUBLIC prefix for credentials. Environment files are ignored by Git except the blank example. Do not paste credentials into issues, screenshots or source code. The server sends tokens in the Authorization header. Errors do not expose upstream bodies or credentials. See [application authentication](https://developer.themoviedb.org/docs/authentication-application).

Without credentials the UI explains that movie and TV search is unavailable. Sample titles and the saved library still work. A production build does not require a key. Live requests require a working credential and network access to TMDB.

## Search and details

Search waits 350ms after typing, cancels superseded requests and offers retry and pagination. TMDB multi-search returns people as well, so the adapter keeps only movies and TV shows. Search is English by default and excludes adult results. The current page contains at most the provider's page size and may contain fewer titles after excluding people.

Detail pages display the overview, genres and release date or first-air date. Unknown dates and unavailable posters have explicit fallbacks. Saved metadata can display when the provider is unreachable. Posters are loaded directly from TMDB's image CDN. No streaming availability is inferred from these dates.

## Guest compatibility

Legacy fixture IDs are unchanged. New IDs use `tmdb:movie:ID` and `tmdb:tv:ID`. A separate optional metadata map is stored alongside personal records in the same atomic IndexedDB document. Old documents without this map remain valid and are extended only on the next save. Notes, tags and memberships remain personal data. The database name stays `neolist`.

## Attribution and licensing

Credits appear in Discover, TMDB title details and Profile. They include the official linked logo and the required notice. The logo keeps its official colors and aspect ratio and is smaller than WAHHList branding. Logo source is the [official attribution page](https://www.themoviedb.org/about/logos-attribution?language=en-US). The remote logo requires network access. Its official asset host timed out during verification. When the asset fails, the text credit and required notice remain visible. Recheck the official logo availability before public release.

TMDB permits free noncommercial API use with attribution. Commercial use requires a separate licensing review and agreement with TMDB. Free development access is not a blanket commercial license or ownership of poster artwork. Review the [FAQ](https://developer.themoviedb.org/docs/faq) and [API terms](https://www.themoviedb.org/api-terms-of-use) before public commercial deployment.

## Verification

Unit tests cover normalization, provider ID separation, legacy documents, genre mapping, authorization, invalid IDs and safe error messages. The browser regression test uses controlled metadata responses to verify details, saving, playlist membership, refresh and browser restart alongside fixture data.

Live verification passed with Arrival and Severance using the locally configured credential. It checked search, descriptions, genres, dates, successfully decoded poster images, saving to Collection and a playlist, personal notes and persistence after refresh. Temporary upstream search failures were observed, and the Retry search action recovered successfully.

After a production build, run `node --test tests/live-metadata.test.mjs` to repeat live verification. This requires local Edge, internet access and a configured credential. The test uses an isolated browser profile and temporary server, leaving the usual guest library untouched. It never prints credentials.
