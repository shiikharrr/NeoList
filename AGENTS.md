# NeoList engineering guide

Read docs/PRD.md, docs/ARCHITECTURE.md, docs/DESIGN-SYSTEM.md and docs/DECISIONS.md before significant changes. Use docs/ROADMAP.md to choose the next milestone. Keep decisions and progress current.

## Working agreements
- Build a mobile-first, dark-first entertainment organizer. Prioritize playlists, quick decisions and reliable provider links.
- Guest mode works without signup. Persist personal data in IndexedDB and explain local data loss risks. Cloud features require authentication.
- Keep content metadata separate from user library items and playlist membership. Keep genres distinct from personal tags.
- Free-first infrastructure. Check licensing before commercial use. Never add paid services or expose secrets without approval.
- Inspect existing code and Git status before editing. Preserve user changes. Do not push, publish or enable billing without explicit authorization.
- Use TypeScript, accessible components and feature-oriented modules. Keep external APIs behind service interfaces.
- Implement small usable increments. Run available lint, type checks, tests and builds. Report failures honestly.
- Do not enforce a paid title limit until monetization is explicitly decided. Keep entitlements centralized when introduced.
