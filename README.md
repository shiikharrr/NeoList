# NeoList

A mobile-first entertainment organizer for saving titles, building playlists and deciding what to watch.

## Local setup

Requirements: Node.js 20+ and npm 10+.

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The available checks are:

```powershell
npm run lint
npm run typecheck
npm run build
```

Milestone 1 provides the Next.js shell, responsive navigation, dark design tokens, route-level empty states and a basic PWA manifest. Guest persistence, search, metadata providers and playlists are planned for later milestones and are not implemented yet.

See [the product requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md). Project conventions are in [AGENTS.md](AGENTS.md).
