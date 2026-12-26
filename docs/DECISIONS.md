# Decisions

## Product name
The product is named WAHHList. The existing IndexedDB database name remains `neolist` so the rename preserves saved guest collections. The approved rounded logo is displayed from the supplied artwork using a reusable component. Its separate W emblem supplies the browser icon.

## Guest first
Accepted. Use IndexedDB for guest data. Explain that clearing site storage or uninstalling may remove it. Offer optional account migration once cloud sync exists.

## Free first
Accepted. Avoid paid dependencies until justified. Check terms for commercial use of hosting, APIs and assets.

## Guest library behavior
Each saved title has one personal record shared by all its playlists. Deleting a playlist keeps the titles and their personal details. Removing a title from Collection removes its personal record and every playlist membership after confirmation. Pinned playlists appear first.

Discover offers TMDB movies and TV shows with a separate Sample titles tab for fictional fixtures. Search and all selected genres and filters must match together. Tags belong to the guest and remain separate from predefined genres. Tags and playlist names ignore case for duplicate detection.

## Streaming availability
Availability uses JustWatch data through TMDB with attribution. Subscription, rental, purchase and free offers stay separate. Supplied TMDB watch-page URLs are the supported outbound destination. Digital dates are not labeled as verified OTT premieres. Country defaults to India, and preferred services are user choices without subscription detection.

## Monetization
Open. Subscription is a future possibility. The proposed 20–30 title limit and feature-based premium model require a product-owner decision before enforcement.

## Community contributions
Accepted as a later milestone. Submit proposals for moderation; never let public submissions directly overwrite verified data.

## Monochrome cinematic direction
Accepted for the foundation UI. WAHHList uses a black-and-white interface so colorful licensed or fixture artwork remains the visual focus. Home combines a local photorealistic WebP spool with an SVG film strip and CSS motion. This keeps the metal and coiled film detail while allowing separate timing for the strip and posters. The three fictional posters are development fixtures. The opening plays once and respects reduced motion.

## Provider metadata
TMDB credentials stay server-side. Movie and TV identifiers are namespaced separately. Existing guest documents and fixture IDs are preserved. New saved metadata remains separate from personal notes, tags, preferences and memberships. Live integration validation requires a local developer credential. See [metadata setup](METADATA.md).

## PWA installation and offline behavior

Use a dependency-free, build-generated service worker for the application shell. Keep personal data in IndexedDB and require an explicit refresh to activate updates. Never cache API responses or external credentials. See [PWA behavior](PWA.md).

## Optional accounts

Only the project owner bootstraps admin access. The database verifies role and session per operation and keeps the audit log append-only for application roles. Administrators receive a limited account view that excludes personal notes. Moderators have no console access. See [admin operations](ADMIN.md).

Use Supabase Free for optional email/password accounts and private cloud libraries. Preserve guest copies until the user explicitly clears them. Conflicts require a choice, with cloud fields winning duplicate-title merges. Use atomic revision-checked RPCs and durable operation IDs for sync. See [setup](SUPABASE.md).

## Moderator scope

Moderators review unassigned pending proposals and their own assignments. They receive a masked submitter identifier and shared content context. The review log is separate from account operations. Approval records a decision without modifying verified metadata. Public intake and follow-up remain separate work.

## Saved-library decisions

Use deterministic ranking and configurable genre mappings. Smart Playlists store rules with one region scope and evaluate current matches without membership writes. Keep recent picks device-local. See [Decision Mode](DECISION-MODE.md).
