# Roadmap

1. **Complete.** Next.js foundation, monochrome design tokens, film reel hero and responsive navigation.
2. **Complete.** IndexedDB guest collection, playlists, title preferences, local fixture search, combined filters and personalized Home. The full Edge browser test passes at mobile and desktop widths, including refresh and browser restart persistence, membership changes, playlist deletion preserving collection data, and title removal clearing memberships.
3. **Complete.** Replaceable metadata service, server-side TMDB search, debounced results, title details and saving provider metadata alongside fixtures. Live movie and TV search, details, posters, Collection, playlist membership and refresh persistence verified with Arrival and Severance. Eight unit tests and controlled browser regression tests also pass. See [metadata setup](METADATA.md).
4. **Complete.** Country-aware availability with India default, saved preferred services, provider filters, typed offers, safe watch-page links, checked timestamps and verified regional movie release types. Unit, browser and live India checks passed. See [availability behavior](AVAILABILITY.md).
5. **Complete.** Installable manifest, versioned shell cache, offline guest editing, network status and user-controlled updates. Chromium installation diagnostics and controlled offline browser tests pass. See [PWA behavior](PWA.md).
6. **Implemented.** Optional Supabase email accounts, private cloud sync and explicit guest migration. Live Auth settings and database isolation checks passed. Email confirmation and end-to-end migration with a real account remain unverified. See [Supabase setup](SUPABASE.md).
7. **Implemented.** Protected [admin console](ADMIN.md), user operations, account restrictions and audit log.
8. **Implemented.** [Decision Mode and Smart Playlists](DECISION-MODE.md). Protected moderation and review history remain available. Public community intake is deferred.
9. Evaluate notifications, sharing, billing and further features.
