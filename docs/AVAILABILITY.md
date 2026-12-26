# Streaming availability and releases

Choose a country and preferred services in Profile. India is the default for existing guest libraries. Preferences are saved in the existing IndexedDB document without changing items, notes or playlists. Changing country clears the draft preferred-service selection so it can be chosen from that country's catalog. The preference takes effect after saving.

Cards and title details group reported offers into subscription, rental, purchase, free and free-with-ads categories. Provider filters in Collection and Playlists match reported offers for the selected provider or any preferred service. Offer type and provider must match the same offer. The region filter overrides the profile country for that view. Available now matches reported offers, upcoming matches future verified regional release dates, and no availability listed matches an empty offer list. These filters combine with the existing personal filters. Pending checks, failures and fixtures are excluded when an availability filter is active, with retry controls.

## Source and links

The replaceable AvailabilityService uses the existing server-side TMDB transport. The UI credits JustWatch via TMDB next to availability. The [TMDB watch-provider documentation](https://developer.themoviedb.org/reference/movie-watch-providers) requires JustWatch attribution and supplies country-level watch-page links rather than direct provider deep links.

Only supplied HTTPS links to TMDB's known hosts are accepted. Watch now opens the source's viewing-options page in a new tab. TMDB does not supply direct provider title links in this endpoint. Missing links show an unavailable message. No title-specific provider URLs are constructed. Preferred services do not indicate an active subscription.

## Release semantics

Movie dates use the requested country's TMDB release records and preserve Premiere, Theatrical (limited), Theatrical, Digital, Physical and TV labels. Future dates are marked upcoming. A subscription offer indicates a currently listed streaming option. Digital does not prove a subscription OTT premiere. Hybrid premieres, OTT premiere dates, current theatrical screenings and unsupported regional TV release dates remain unknown. Missing offers mean no offers were reported, not proof that the title is unavailable everywhere. See [TMDB release types](https://developer.themoviedb.org/reference/movie-release-dates).

## Cache and failures

Server memory caches successful title/country availability for one hour and country/provider catalogs for one day, with at most 500 entries. Identical in-flight requests share a promise. Failed requests and partial release failures are evicted so retries can fetch again. Results contain a checkedAt timestamp displayed in the UI.

The browser also deduplicates title/country requests for one hour and limits concurrent fetches to four. Country changes discard displayed results from the previous country. Availability is not saved as permanent guest truth, and cache contents are lost on restart. An already open view retains its timestamped snapshot until remount or retry. Provider icons have a text fallback.

## Verification

Unit tests cover legacy guest compatibility, offer separation, country isolation, safe links, release types, prioritization, combined filters, cache reuse and retries. The controlled browser regression covers country and preferred-service persistence, provider filtering, viewing-options links, offer labels and release details, alongside existing collection and playlist workflows at mobile and desktop widths. Live checks require a working TMDB connection and credentials. Results can change.
