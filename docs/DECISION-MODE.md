# Decision Mode and Smart Playlists

Open Decision Mode from Home or go to /decision. Pick a mood and time, then optionally narrow the format, platform, status and priority. Surprise me takes the first ranked match. Try another result cycles through up to five picks. Reset clears filters and recent picks for this browser identity.

## Matching

Only saved Collection items participate. Each selected condition must match. Completed titles are excluded by default. Unrestricted platform admits unverified titles, while Any available service requires a listed offer. My preferred services uses the Profile provider IDs and never assumes subscription ownership. Offers come from JustWatch via TMDB for the current region. Unknown runtime, rating, offer or regional date cannot satisfy a corresponding condition.

Runtime is in minutes, per episode for series. The middle band includes 90 and 120. Several episodes selects series without assuming a specific remaining episode count. Movie and TV are formats. Documentary also matches a genre, and Anime includes local anime fixtures and Japanese-language animation as a heuristic. TMDB ratings require votes. Fictional sample runtimes and ratings are development data.

Priority scores run from 50 for Must Watch down to 10 for Archive in steps of ten. A listed offer adds six. The last ten distinct displayed titles receive penalties from 50 down to five, most recent first. Break ties by newest save then title ID. The history used for a round stays fixed while browsing, and the next round uses updated history. No random catalog search, AI service or inferred viewing history is involved.

## Mood mapping

A match in any listed genre qualifies. The configurable mapping lives in features/decision/engine.ts. Documentary also matches the fixture type. Official genre fields remain unchanged.

| Mood | Genres |
| --- | --- |
| Funny | Comedy |
| Feel Good | Comedy, Family, Music |
| Romantic | Romance, Rom-Com |
| Emotional | Drama, Romance |
| Mind-Bending | Sci-Fi, Science Fiction, Sci-Fi & Fantasy, Mystery, Psychological, Thriller |
| Horror | Horror |
| Suspenseful | Mystery, Crime, Thriller |
| Thought-Provoking | Drama, Documentary, Mystery, Psychological |
| Family | Family, Kids, Animation |
| Action-Packed | Action, Adventure, Action & Adventure |
| Relaxing | Nature, Music, Family |
| Dark | Crime, Horror, Thriller |

## Smart Playlists

Open Playlists and select New Smart Playlist. Choose a template or build conditions. Match all requires every rule, with each provider and offer type pairing on the same offer. Match any accepts one or more passing rules. A two-letter region overrides Profile for offers and release dates across the list. Available in India uses IN and requires a listed offer. Upcoming and Released refer to verified regional release events, which may occur on different dates. Recently Added uses a rolling 30 days. High Rated uses at least 8 out of 10. Added dates use elapsed 24-hour periods.

Only definitions are stored. The detail page evaluates current Collection items and regional data on opening and after edits. Pinning orders the Smart Playlists section. Editing a matching title can remove it from that view. Deleting the definition leaves the Collection and manual lists intact.

Guest definitions use the existing IndexedDB document. Signed-in definitions use the per-account offline draft and revision-checked snapshot RPCs. Matching smart IDs keep the cloud version on merge. Distinct same-name definitions receive a numeric suffix. Decision filters and recent picks use browser local storage separately for guest and each account. Clearing site data removes local copies.

Saved TMDB titles missing runtime or rating may fetch details through the existing service with three concurrent workers. The browser caches the extra runtime, rating and anime classification for seven days and can use older saved facts offline. Provider offers and regional releases are never persisted as offline truth. Offline use requires an installed shell and a locally available library. Network checks may take longer with large libraries.
