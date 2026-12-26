# Architecture

## Direction
Next.js App Router, TypeScript, Tailwind, Lucide and Motion. Prefer a single app until multiple packages have a concrete purpose. Target installable PWA support after the core shell.

## Boundaries
UI calls application services. Services use repositories for persistence and adapters for external metadata and availability. Begin with local IndexedDB; introduce Supabase Auth and PostgreSQL for optional accounts and sync later.

## Domain
- Content: source identifier, type and shared metadata.
- Library item: user and content reference, status, priority and timestamps.
- Playlist and membership: owner, title, ordering and references to library items.
- Tags and notes: personal data linked to library items.
- Availability: content, provider, region, offer type, source, link and last checked timestamp.
- Contributions: separate reviewable proposals with an audit trail.

Use unique source/type/external-ID keys and unique user/content and playlist/item membership constraints. Enforce ownership on the server and with database row-level security. Guest migration must be idempotent, preserve originals until verified and handle conflicts explicitly.

## Milestone 2 persistence
`features/library/catalog.ts` holds shared fixture metadata with stable IDs. `model.ts` applies changes to personal items, playlists and membership links. Personal data and revision are stored in IndexedDB. Milestone 3 adds a separate metadata map for saved provider titles without changing existing fixture IDs. The React provider in `guest.tsx` loads the guest library once per page load and publishes edits after the repository confirms the write.

`storage.ts` stores a single document under key `local` in the `guests` store of database `neolist` v1. This keeps related changes atomic for the small local catalog. Each write checks the previous revision in the same transaction so a stale tab cannot overwrite a later save. Tabs do not sync live. Revisit document size and indexing before expanding the catalog.

## Metadata service
`features/metadata/service.ts` defines a provider-neutral interface and testable TMDB adapter. `server.ts` is guarded by `server-only` and reads environment credentials. API route handlers validate input and sanitize failures. Client search debounces and cancels requests. Details use saved metadata as a fallback. See [setup and licensing](METADATA.md).

## Integrations
The replaceable AvailabilityService is composed into the server metadata service. Country/provider catalogs and title availability use bounded in-memory caches. Preferences remain personal guest data, while availability is a timestamped external snapshot. See [availability](AVAILABILITY.md).

Evaluate TMDb licensing and attribution before public or commercial use. Do not infer current availability from a release date. Unknown provider links and release types should remain unknown. Keep API secrets server-side.

## PWA

The production build generates a versioned service worker for the public shell and static assets. Guest data stays in the existing IndexedDB repository. API and external responses bypass the worker cache. See [PWA behavior](PWA.md).

## Accounts and sync

After migration 002, public library RPCs check active account status before calling private implementations. A restrictive RLS policy also covers direct reads. The dynamic admin pages use the current session and database-authorized projections. Account changes and audit inserts share a transaction. See [administration](ADMIN.md).

Supabase Auth restores sessions in the browser. The cloud gateway uses authenticated RPCs backed by normalized PostgreSQL tables and RLS. A separate IndexedDB key per user stores the account copy and pending operation. Guest storage remains independent. Revision checks and operation IDs protect concurrent and interrupted writes. See [Supabase setup](SUPABASE.md).

## Moderation

The /moderation server page and action route use the signed-in Supabase client. Invoker RPCs read through RLS in review_internal. A private decision function rechecks the session, role and assignment under lock and commits the status and immutable event together. There are no client write grants. The admin console keeps its own authorization boundary. See [review operations](ADMIN.md).

## Decision Mode and Smart Playlists

Saved-title selection and rule evaluation share the pure engine in features/decision. Guest and cloud library snapshots store definitions separately from manual playlists. Account reads and writes use the existing owner-only active profile and private library functions. See [rules and persistence](DECISION-MODE.md).
