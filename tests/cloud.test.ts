import { test } from "node:test";
import { strict as assert } from "node:assert";
import { emptyLibrary, newItem, type Library } from "../features/library/model";
import { mergeLibraries, validateCredentials } from "../features/cloud/merge";
import { flushDraft, planMigration, type CloudGateway, type Draft } from "../features/cloud/repository";
import { observeSession } from "../features/cloud/session";
import { readFileSync } from "node:fs";

function library(): Library {
  return { ...emptyLibrary(), revision: 3,
    items: [{ ...newItem("neon-city"), notes: "Device note", tags: ["Friends"] }],
    playlists: [{ id: "p", name: "Weekend", pinned: true }],
    memberships: [{ playlistId: "p", contentId: "neon-city" }] };
}
test("sign-up and sign-in validation", () => {
  assert.ok(validateCredentials("bad", "password", "signin"));
  assert.ok(validateCredentials("a@example.com", "", "signin"));
  assert.ok(validateCredentials("a@example.com", "short", "signup"));
  assert.equal(validateCredentials("a@example.com", "password", "signup"), "");
  assert.equal(validateCredentials("a@example.com", "short", "signin"), "");
});
test("session restoration cannot overwrite a newer sign-out", async () => {
  let event!: (event: string, session: string | null) => void;
  let resolve!: (value: { data: { session: string | null } }) => void;
  let unsubscribed = false;
  const results: (string | null)[] = [];
  const stop = observeSession<string>({
    onAuthStateChange: cb => { event = cb; return { data: { subscription: { unsubscribe: () => { unsubscribed = true; } } } }; },
    getSession: () => new Promise(r => { resolve = r; }),
  }, value => results.push(value));
  event("SIGNED_OUT", null);
  resolve({ data: { session: "old" } });
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(results, [null]);
  stop(); assert.ok(unsubscribed);
});
test("merge preserves cloud fields and deduplicates titles, lists and memberships", () => {
  const device = library();
  const cloud = library();
  cloud.items[0].notes = "Cloud note";
  cloud.playlists[0] = { id: "cloud-p", name: "weekend", pinned: false };
  cloud.memberships = [{ playlistId: "cloud-p", contentId: "neon-city" }];
  const merged = mergeLibraries(device, cloud);
  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].notes, "Cloud note");
  assert.equal(merged.playlists.length, 1);
  assert.equal(merged.memberships.length, 1);
  assert.equal(device.items[0].notes, "Device note");
  assert.equal(planMigration(device, cloud, "cloud").pending, undefined);
  assert.ok(planMigration(device, cloud, "device").verifyMigration);
});
test("interrupted sync retries the same operation and preserves later edits", async () => {
  let stored = planMigration(library(), emptyLibrary(), "merge");
  const ids: string[] = [];
  let fail = true;
  const gateway: CloudGateway = {
    read: async () => emptyLibrary(),
    write: async (_library, expected, id) => {
      ids.push(id);
      if (fail) throw new Error("response lost");
      return expected + 1;
    },
  };
  const persist = async (next: Draft) => { stored = next; };
  await assert.rejects(flushDraft(stored, persist, gateway));
  const firstId = stored.pending!.id;
  stored = { ...stored, library: { ...stored.library, revision: 4 } };
  fail = false;
  await flushDraft(stored, persist, gateway);
  assert.equal(ids[0], firstId);
  assert.equal(ids[1], firstId);
  assert.notEqual(ids[2], firstId);
  assert.equal(stored.pending, undefined);
  assert.equal(stored.base, 2);
});
test("SQL enables ownership policies and composite membership ownership", () => {
  const sql = readFileSync("supabase/migrations/001_library.sql", "utf8");
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /user_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /foreign key \(user_id, playlist_id\)/);
  assert.match(sql, /foreign key \(user_id, content_id\)/);
  assert.match(sql, /revoke all on function public\.write_library/);
});
