import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createTmdbService, normalize, parseId } from "../features/metadata/service";
import { applyChange, emptyLibrary, newItem, savedTitles } from "../features/library/model";
test("provider IDs and metadata survive alongside legacy personal data", () => {
  const movie = normalize({ id: 7, title: "Test movie", release_date: "2025-05-01" }, "movie");
  const tv = normalize({ id: 7, name: "Test series", first_air_date: "" }, "tv");
  assert.notEqual(movie.id, tv.id);
  assert.equal(tv.year, null);
  assert.equal(normalize({ id: 8, title: "No art", poster_path: "//evil.example/image" }, "movie").posterUrl, undefined);
  assert.throws(() => parseId("tmdb:person:7"));
  const legacy = applyChange(emptyLibrary(), { kind: "save", item: newItem("neon-city"), playlistIds: [] });
  const list = applyChange(legacy, { kind: "create", id: "weekend", name: "Weekend" });
  const saved = applyChange(list, { kind: "save", title: movie, item: { ...newItem(movie.id), notes: "My note" }, playlistIds: ["weekend"] });
  const restored = JSON.parse(JSON.stringify(saved));
  assert.equal(savedTitles(restored).length, 2);
  assert.equal(savedTitles(restored, "weekend")[0].name, "Test movie");
  assert.equal(restored.items[0].notes, "My note");
  assert.ok(!("notes" in restored.metadata[movie.id]));
  assert.equal(savedTitles(legacy)[0].name, "Neon City");
});
test("TMDB adapter sends authorization, excludes people and maps genres", async () => {
  const calls: URL[] = [];
  const service = createTmdbService("test-token", undefined, async (input, init) => {
    const url = new URL(String(input)); calls.push(url);
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer test-token");
    assert.ok(!url.search.includes("test-token"));
    return Response.json(url.pathname.includes("/genre/") ? { genres: [{ id: 80, name: "Crime" }] } : {
      total_pages: 2, results: [
        { id: 7, title: "Movie", media_type: "movie", genre_ids: [80] },
        { id: 7, name: "Show", media_type: "tv", genre_ids: [80] },
        { id: 3, name: "Person", media_type: "person" },
      ],
    });
  });
  const result = await service.search("a & b", 1);
  assert.equal(result.titles.length, 2);
  assert.deepEqual(result.titles[0].genres, ["Crime"]);
  assert.equal(calls.find(c => c.pathname.includes("search"))?.searchParams.get("query"), "a & b");
  assert.equal(result.totalPages, 2);
});
test("missing credentials and failures return safe messages", async () => {
  await assert.rejects(createTmdbService().search("test", 1), /not configured/);
  await assert.rejects(createTmdbService("secret").search("test", 0), /valid page/);
  await assert.rejects(createTmdbService("secret").details("tmdb:movie:../secret"), /not found/);
  await assert.rejects(createTmdbService("secret", undefined, async () => new Response("secret", { status: 401 })).search("test", 1), /unavailable/);
  await assert.rejects(createTmdbService("secret", undefined, async () => new Response("", { status: 429 })).details("tmdb:movie:7"), /busy/);
  await assert.rejects(createTmdbService("secret", undefined, async () => { throw new Error("secret"); }).details("tmdb:movie:7"), /reach TMDB/);
});
