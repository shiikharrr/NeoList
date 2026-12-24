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

## Integrations
Evaluate TMDb licensing and attribution before public or commercial use. Do not infer current availability from a release date. Unknown provider links and release types should remain unknown. Keep API secrets server-side.
