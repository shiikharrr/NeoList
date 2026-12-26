# WAHHList

A mobile-first entertainment organizer for saving titles, building playlists and deciding what to watch.

## Local setup

Use Node.js 22 or newer and npm 10 or newer.

```powershell
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Discover searches TMDB movies and TV shows when configured. The Sample titles tab offers nine fictional local titles. Save one directly, or open its poster to choose playlists, status, priority, comma-separated tags and notes. In Collection and individual playlists, search and filters narrow the results together. A title must match every selected genre.

Guest data lives in IndexedDB in this browser profile on this exact site and port. Clearing site data, uninstalling the browser, closing a private session or losing the device can erase the guest library. Optional accounts enable private cloud backup. Refresh a stale tab before editing if another tab has saved changes.

See [metadata setup and licensing](docs/METADATA.md) to configure a server-side TMDB credential in `.env.local`.
See [Supabase setup](docs/SUPABASE.md) for optional accounts, the SQL migration and guest migration behavior. See [PWA behavior](docs/PWA.md) for offline testing.

## Checks

See [Admin setup and privacy](docs/ADMIN.md) for the second migration, first administrator and account operations. Authorized administrators enter through Profile.

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:pwa
```

`npm test` runs library and filtering tests. The separate browser test requires a production build and locally installed Microsoft Edge (or set `NEOLIST_BROWSER=chrome` for Chrome). It starts a temporary local server and reopens the same isolated browser profile to check persistence across a restart.

See [the product requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md). Project conventions are in [AGENTS.md](AGENTS.md).
