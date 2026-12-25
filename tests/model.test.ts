import { strict as assert } from "node:assert";
import { test } from "node:test";
import { applyChange, emptyFilters, emptyLibrary, matches, newItem, parseTags, savedTitles } from "../features/library/model";

const one = applyChange(emptyLibrary(), { kind: "create", id: "a", name: " Weekend " });
const two = applyChange(one, { kind: "create", id: "b", name: "Friends" });
const item = { ...newItem("neon-city"), notes: "Friday!", tags: parseTags("Friends, friends, ,Late night") };
const both = applyChange(two, { kind: "save", item, playlistIds: ["a", "b", "a"] });

test("playlist names reject empty and case-insensitive duplicates", () => {
  assert.equal(one.playlists[0].name, "Weekend");
  assert.throws(() => applyChange(one, { kind: "create", id: "c", name: " " }));
  assert.throws(() => applyChange(two, { kind: "rename", id: "b", name: " weekend " }));
});

test("one personal record serves multiple playlists and preserves the original save time", () => {
  const updated = applyChange(both, {
    kind: "save", item: { ...item, status: "Completed", addedAt: 1 }, playlistIds: ["a", "b"],
  });
  assert.equal(both.memberships.length, 2);
  assert.equal(updated.items.length, 1);
  assert.equal(updated.items[0].addedAt, item.addedAt);
  assert.equal(updated.items[0].status, "Completed");
  assert.equal(both.items[0].status, "Not Started");
  assert.deepEqual(savedTitles(updated, "a"), savedTitles(updated, "b"));
  assert.ok(!("notes" in savedTitles(updated)[0]));
});

test("bulk membership edits and playlist deletion preserve other playlists and notes", () => {
  const more = applyChange(both, { kind: "save", item: newItem("paper-moon"), playlistIds: [] });
  const changed = applyChange(more, { kind: "members", id: "a", contentIds: ["paper-moon", "paper-moon"] });
  assert.deepEqual(savedTitles(changed, "a").map(t => t.name), ["Paper Moon"]);
  assert.deepEqual(savedTitles(changed, "b").map(t => t.name), ["Neon City"]);
  const removed = applyChange(changed, { kind: "delete", id: "a" });
  assert.equal(removed.items.length, 2);
  assert.equal(removed.items[1].notes, "Friday!");
  assert.deepEqual(removed.memberships, [{ playlistId: "b", contentId: item.contentId }]);
});

test("removing a title clears every membership but preserves playlists", () => {
  const removed = applyChange(both, { kind: "remove", id: item.contentId });
  assert.deepEqual(removed.items, []);
  assert.deepEqual(removed.memberships, []);
  assert.deepEqual(removed.playlists, both.playlists);
});

test("search, genres, type, priority, status and personal tags must all match", () => {
  const title = savedTitles(both)[0];
  const filters = { ...emptyFilters, search: "NEon", genres: ["Crime", "Action"], tag: "friends",
    type: "Movie", priority: "Later", status: "Not Started" };
  assert.deepEqual(item.tags, ["Friends", "Late night"]);
  assert.ok(matches(title, item, filters));
  for (const mismatch of [{ search: "Rain" }, { genres: ["Crime", "Comedy"] }, { tag: "Crime" },
    { status: "Watching" }, { priority: "Watch Soon" }, { type: "Series" }]) {
    assert.ok(!matches(title, item, { ...filters, ...mismatch }));
  }
});
