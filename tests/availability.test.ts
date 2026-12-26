import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createAvailabilityService, safeWatchLink } from "../features/availability/service";
import { applyChange, emptyLibrary, newItem } from "../features/library/model";
import { matchesAvailability, prioritizeOffers } from "../features/availability/filters";
import { createTmdbService } from "../features/metadata/service";
test("availability separates offers, countries and exact release types with timestamps", async () => {
  let calls = 0;
  const service = createAvailabilityService(async path => {
    calls++;
    if (path.endsWith("release_dates")) return { results: [{ iso_3166_1: "IN", release_dates: [{ release_date: "2026-05-01T00:00:00Z", type: 4 }, { release_date: "2026-04-01T00:00:00Z", type: 3 }] }] };
    return { results: { IN: { link: "https://www.themoviedb.org/movie/7/watch?locale=IN", flatrate: [{ provider_id: 8, provider_name: "Netflix" }], rent: [{ provider_id: 8, provider_name: "Netflix" }], ads: [{ provider_id: 9, provider_name: "Ad service" }] } } };
  });
  const first = await service.availability("tmdb:movie:7", "IN");
  assert.deepEqual(first.offers.map(o => o.kind), ["flatrate", "rent", "ads"]);
  assert.equal(first.releases[0].type, "Digital");
  assert.ok(first.checkedAt);
  await service.availability("tmdb:movie:7", "IN");
  assert.equal(calls, 2);
  assert.deepEqual((await service.availability("tmdb:movie:7", "US")).offers, []);
  await assert.rejects(service.availability("tmdb:movie:7", "../"), /valid country/);
});
test("watch links reject unsafe hosts and protocols", () => {
  for (const url of ["javascript:alert(1)", "https://www.themoviedb.org.evil.example/x", "https://user@themoviedb.org/x", "http://www.themoviedb.org/x"]) assert.equal(safeWatchLink(url), undefined);
  assert.ok(safeWatchLink("https://www.themoviedb.org/movie/7/watch"));
});
test("TV does not invent regional release dates and failures are retryable", async () => {
  let attempts = 0;
  const service = createAvailabilityService(async path => {
    assert.ok(!path.includes("release_dates"));
    if (++attempts === 1) throw new Error("network");
    return { results: {} };
  });
  await assert.rejects(service.availability("tmdb:tv:7", "IN"));
  assert.deepEqual((await service.availability("tmdb:tv:7", "IN")).releases, []);
});
test("preferences preserve existing guest items and membership", () => {
  const old = applyChange(emptyLibrary(), { kind: "save", item: newItem("neon-city"), playlistIds: [] });
  const next = applyChange(old, { kind: "preferences", country: "IN", providers: [8, 8] });
  assert.deepEqual(next.items, old.items);
  assert.deepEqual(next.preferences, { country: "IN", providers: [8] });
  assert.equal(old.preferences, undefined);
});
test("combined provider, offer and release filters use the same offer", async () => {
  const service = createAvailabilityService(async path => path.endsWith("release_dates")
    ? { results: [{ iso_3166_1: "IN", release_dates: [{ release_date: "2099-01-01", type: 3 }] }] }
    : { results: { IN: { flatrate: [{ provider_id: 8, provider_name: "Netflix" }],
      rent: [{ provider_id: 9, provider_name: "Other" }], buy: [{ provider_id: 9, provider_name: "Other" }] } } });
  const data = await service.availability("tmdb:movie:1", "IN");
  assert.equal(prioritizeOffers(data.offers, [9])[0].id, 9);
  assert.equal(data.link, undefined);
  const filters = { provider: "preferred", offer: "flatrate", availability: "now", preferred: [8] };
  assert.ok(matchesAvailability(data, filters));
  assert.equal(matchesAvailability(data, { ...filters, offer: "rent" }), false);
  assert.ok(matchesAvailability(data, { ...filters, availability: "upcoming" }, "2026-01-01"));
  assert.equal(matchesAvailability(data, { ...filters, provider: "10", availability: "upcoming" }, "2026-01-01"), false);
  assert.equal(matchesAvailability(data, { ...filters, availability: "none" }), false);
  const empty = await service.availability("tmdb:tv:1", "US");
  assert.ok(matchesAvailability(empty, { provider: "", offer: "", availability: "none", preferred: [] }));
});
test("TMDB requests use typed IDs and regional catalogs, then select the country from title results", async () => {
  const calls: URL[] = [];
  const service = createTmdbService("fixture-token", undefined, async input => {
    const url = new URL(String(input)); calls.push(url);
    if (url.pathname.includes("/watch/providers/")) return Response.json({ results: [] });
    if (url.pathname.endsWith("/release_dates")) return Response.json({ results: [] });
    return Response.json({ results: {
      IN: { flatrate: [{ provider_id: 8, provider_name: "Netflix" }] },
      US: { buy: [{ provider_id: 9, provider_name: "Store" }] },
    } });
  });
  await service.availabilityOptions("IN");
  await service.availabilityOptions("US");
  const movie = await service.availability("tmdb:movie:7", "IN");
  const tv = await service.availability("tmdb:tv:7", "US");
  assert.equal(movie.offers[0].kind, "flatrate");
  assert.equal(tv.offers[0].kind, "buy");
  for (const country of ["IN", "US"]) {
    for (const type of ["movie", "tv"]) {
      assert.ok(calls.some(u => u.pathname === `/3/watch/providers/${type}` && u.searchParams.get("watch_region") === country));
    }
  }
  assert.ok(calls.some(u => u.pathname === "/3/movie/7/watch/providers"));
  assert.ok(calls.some(u => u.pathname === "/3/tv/7/watch/providers"));
});
