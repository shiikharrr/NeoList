import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import next from "next";
import { chromium } from "playwright-core";

test("guest collection and playlists persist through refresh and browser restart", async t => {
  const app = next({ dev: false });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const profile = await mkdtemp(join(tmpdir(), "neolist-e2e-"));
  let browser, page;
  const errors = [];
  t.after(async () => {
    if (t.passed === false && page && !page.isClosed()) console.log(await page.locator("main").innerText(), errors);
    await browser?.close();
    server.close();
    await app.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  });

  async function launch(width, height) {
    console.log("Starting isolated browser", width, height);
    browser = await chromium.launchPersistentContext(profile, {
      timeout: 15000,
      channel: process.env.NEOLIST_BROWSER || "msedge",
      headless: true, viewport: { width, height }, reducedMotion: "reduce",
    });
    page = browser.pages()[0];
    page.setDefaultTimeout(5000);
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/api/availability?**", route => {
      const query = new URL(route.request().url()).searchParams;
      const country = query.get("country");
      const provider = { id: country === "US" ? 15 : 8, name: country === "US" ? "Hulu" : "Netflix" };
      return route.fulfill({ json: query.has("options") ? {
        countries: [{ code: "IN", name: "India" }, { code: "US", name: "United States" }], providers: [provider],
      } : { id: query.get("id"), country, checkedAt: "2026-01-01T00:00:00Z",
        offers: [{ ...provider, kind: "flatrate" }, { ...provider, kind: "rent" }],
        releases: [{ date: "2025-01-02", type: "Digital" }],
        link: "https://www.themoviedb.org/movie/100/watch?locale=" + country } });
    });
    await page.goto(url);
    console.log("Loaded app");
  }
  const role = (role, name) => page.getByRole(role, { name, exact: true });
  const click = name => role("button", name).click();
  const nav = async name => {
    await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
    await role("heading", name === "Profile" ? "Guest profile" : name).waitFor();
  };
  const visible = text => page.getByText(text, { exact: true }).waitFor();
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  async function create(name) {
    await click("Create a playlist");
    await page.getByLabel("Playlist name").fill(name);
    await click("Create playlist");
    await visible(name);
  }

  await launch(390, 844);
  await visible("Your playlists");
  await fits();
  await nav("Playlists");
  await create("Weekend");
  await create("Rainy day");
  await page.getByText("Weekend").click();
  await click("Pin");
  await role("button", "Unpin").waitFor();
  await click("Rename");
  await page.getByLabel("Playlist name").fill("Weekend picks");
  await click("Save name");
  await visible("Weekend picks");
  await nav("Discover");
  await click("Sample titles");
  await fits();
  await page.getByRole("searchbox").fill("NEON");
  assert.equal(await page.getByRole("article").count(), 1);
  await click("Save Neon City");
  await click("Edit Neon City");
  await page.getByLabel("Watch status").selectOption("Watching");
  await page.getByLabel("Priority").selectOption("Must Watch");
  await page.getByLabel("Personal tags").fill("Late night, Friends, friends");
  await page.getByLabel("Personal notes").fill("Watch together on Friday");
  await page.getByLabel("Weekend picks").check();
  await page.getByLabel("Rainy day").check();
  await click("Save changes");
  await visible("Watching · Must Watch");
  await click("Clear all");
  await click("Save After Midnight");
  await role("button", "Edit After Midnight").waitFor();
  await nav("Collection");
  await visible("2 titles · Local fixtures");
  await page.reload();
  await visible("Watching · Must Watch");
  console.log("Collection and personal details survived reload");
  await click("Filters");
  await click("Crime");
  await click("Action");
  await page.getByLabel("Personal tag").selectOption("friends");
  await page.getByLabel("Priority").selectOption("Must Watch");
  await page.getByLabel("Watch status").selectOption("Watching");
  await visible("1 title · Local fixtures");
  await fits();
  await click("Thriller");
  await click("Comedy");
  await visible("No titles match. Try fewer filters or a different search.");
  await click("Clear all");
  await visible("2 titles · Local fixtures");
  await browser.close();

  // Same origin and disk profile, new browser process and desktop viewport.
  await launch(1440, 900);
  await visible("Neon City");
  await visible("After Midnight");
  await fits();
  const lists = page.getByRole("main").getByRole("link").filter({ hasText: /1 title/ });
  assert.equal(await lists.count(), 2);
  assert.match(await lists.first().innerText(), /Weekend picks.*Pinned/s);
  await click("Edit Neon City");
  assert.equal(await page.getByLabel("Personal notes").inputValue(), "Watch together on Friday");
  assert.equal(await page.getByLabel("Personal tags").inputValue(), "Late night, Friends");
  assert.equal(await page.getByLabel("Watch status").inputValue(), "Watching");
  assert.equal(await page.getByLabel("Priority").inputValue(), "Must Watch");
  assert.ok(await page.getByLabel("Rainy day").isChecked());
  assert.ok(await page.getByLabel("Weekend picks").isChecked());
  console.log("Collection, playlists, tags and notes survived browser restart");
  await page.keyboard.press("Escape");
  await page.getByText("Weekend picks").click();
  await click("Unpin");
  await role("button", "Pin").waitFor();
  await click("Manage titles");
  await role("checkbox", "Neon City").uncheck();
  await role("checkbox", "After Midnight").check();
  await click("Save titles");
  await role("dialog", "Choose from Collection").waitFor({ state: "hidden" });
  await visible("After Midnight");
  assert.equal(await role("button", "Edit Neon City").count(), 0);
  await page.reload();
  await visible("After Midnight");
  assert.equal(await role("button", "Edit Neon City").count(), 0);
  console.log("Membership changes survived reload");
  await click("Delete");
  await click("Delete playlist");
  await role("heading", "Playlists").waitFor();
  await visible("Rainy day");
  assert.equal(await page.getByText("Weekend picks", { exact: true }).count(), 0);
  await nav("Collection");
  await visible("2 titles · Local fixtures");
  await click("Edit Neon City");
  assert.equal(await page.getByLabel("Personal notes").inputValue(), "Watch together on Friday");
  assert.ok(await page.getByLabel("Rainy day").isChecked());
  assert.equal(await page.getByLabel("Weekend picks").count(), 0);
  await page.keyboard.press("Escape");
  await nav("Playlists");
  console.log("Playlist deletion preserved collection and other memberships");
  await page.getByText("Rainy day").click();
  await click("Edit Neon City");
  await click("Remove from Collection");
  await click("Confirm removal");
  await page.getByText("Use Manage titles to add picks from Collection.", { exact: false }).waitFor();
  await page.reload();
  await page.getByText("Use Manage titles to add picks from Collection.", { exact: false }).waitFor();
  await nav("Collection");
  await visible("1 title · Local fixtures");
  await visible("After Midnight");
  assert.equal(await role("button", "Edit Neon City").count(), 0);
  console.log("Title removal and membership cleanup survived reload");
  await nav("Profile");
  await visible("Guest profile");

  // Controlled API responses exercise UI and persistence without a TMDB credential.
  const tmdbTitle = { id: "tmdb:movie:100", source: "tmdb", mediaType: "movie", externalId: 100,
    name: "Metadata Test Movie", type: "Movie", year: 2025, releaseDate: "2025-01-02", overview: "A controlled test description.",
    genres: ["Adventure"] };
  let searches = 0;
  await page.route("**/api/metadata/search?**", route => {
    searches++;
    return route.fulfill({ json: { titles: [tmdbTitle], page: 1, totalPages: 1 } });
  });
  await page.route("**/api/metadata/title?**", route => route.fulfill({ json: tmdbTitle }));
  await nav("Discover");
  await page.getByRole("searchbox").fill("Metadata");
  await visible("Metadata Test Movie");
  assert.equal(searches, 1);
  await page.getByRole("region", { name: "Streaming availability" }).getByText("Subscription", { exact: true }).waitFor();
  await page.getByRole("article").getByRole("link", { name: "Title details" }).click();
  await role("heading", "Metadata Test Movie").waitFor();
  await visible("A controlled test description.");
  await click("Save to Collection");
  await page.getByLabel("Rainy day").check();
  await page.getByLabel("Personal notes").fill("Real metadata, personal note");
  await page.getByRole("dialog").getByRole("button", { name: "Save to Collection", exact: true }).click();
  await role("button", "Edit saved title").waitFor();
  await page.reload();
  await role("button", "Edit saved title").waitFor();
  await click("Edit saved title");
  assert.equal(await page.getByLabel("Personal notes").inputValue(), "Real metadata, personal note");
  assert.ok(await page.getByLabel("Rainy day").isChecked());
  await page.keyboard.press("Escape");
  await nav("Collection");
  await visible("Metadata Test Movie");
  await visible("After Midnight");
  await nav("Playlists");
  await page.getByText("Rainy day").click();
  await visible("Metadata Test Movie");
  await browser.close();
  await launch(390, 844);
  await page.route("**/api/metadata/title?**", route => route.fulfill({ json: tmdbTitle }));
  await visible("Metadata Test Movie");
  await nav("Collection");
  await page.getByRole("article").filter({ hasText: "Metadata Test Movie" }).getByRole("link", { name: "Title details" }).click();
  await role("heading", "Metadata Test Movie").waitFor();
  {
    await click("Edit saved title");
    assert.equal(await page.getByLabel("Personal notes").inputValue(), "Real metadata, personal note");
    await page.keyboard.press("Escape");
  }
  await fits();
  console.log("Provider metadata, collection and playlist membership survived restart alongside fixtures");
  await nav("Profile");
  assert.equal(await page.getByLabel("Availability country").inputValue(), "IN");
  await page.getByLabel("Netflix", { exact: true }).check();
  await click("Save streaming preferences");
  await visible("Streaming preferences saved.");
  await nav("Collection");
  await page.getByRole("article").filter({ hasText: "Metadata Test Movie" }).getByRole("link", { name: "Title details" }).click();
  await page.getByText(/Where to watch in India/).waitFor();
  const watch = page.getByRole("link", { name: "Watch now · View options on TMDB" });
  assert.match(await watch.getAttribute("href"), /locale=IN/);
  assert.equal(await watch.getAttribute("target"), "_blank");
  await page.context().route("https://www.themoviedb.org/**", route => route.fulfill({ body: "Viewing options", contentType: "text/plain" }));
  const [optionsPage] = await Promise.all([page.waitForEvent("popup"), watch.click()]);
  await optionsPage.waitForLoadState();
  assert.match(optionsPage.url(), /locale=IN/);
  await optionsPage.close();
  await nav("Profile");
  await page.getByLabel("Availability country").selectOption("US");
  await page.getByLabel("Hulu", { exact: true }).check();
  await click("Save streaming preferences");
  await visible("Streaming preferences saved.");
  await page.reload();
  await page.getByLabel("Hulu", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Availability country").inputValue(), "US");
  assert.ok(await page.getByLabel("Hulu", { exact: true }).isChecked());
  await fits();
  await nav("Collection");
  await page.getByLabel("Streaming provider", { exact: false }).selectOption("preferred");
  await visible("1 title · Saved titles");
  await visible("Metadata Test Movie");
  assert.equal(await role("button", "Edit After Midnight").count(), 0);
  await page.getByRole("region", { name: "Streaming availability" }).getByText("Subscription", { exact: true }).waitFor();
  await page.getByRole("region", { name: "Streaming availability" }).getByText("Rental", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Title details" }).click();
  await role("heading", "Metadata Test Movie").waitFor();
  await visible("2025-01-02 · Digital");
  assert.match(await page.getByRole("link", { name: "Watch now · View options on TMDB" }).getAttribute("href"), /locale=US/);
  await fits();
  await nav("Profile");
  let optionRequests = [];
  await page.route("**/api/availability?options=1&country=*", route => {
    const country = new URL(route.request().url()).searchParams.get("country");
    optionRequests.push(country);
    if (optionRequests.length === 1) return route.fulfill({ status: 502, json: { error: "Couldn't reach TMDB. Please try again." } });
    return route.fulfill({ json: {
      countries: [{ code: "IN", name: "India" }, { code: "US", name: "United States" }],
      providers: [{ id: country === "IN" ? 8 : 15, name: country === "IN" ? "Netflix" : "Hulu" }],
    } });
  });
  await page.reload();
  await role("button", "Retry services").waitFor();
  await click("Retry services");
  await page.getByLabel("Hulu", { exact: true }).waitFor();
  await page.getByLabel("Availability country").selectOption("IN");
  await page.getByLabel("Netflix", { exact: true }).waitFor();
  assert.deepEqual(optionRequests, ["US", "US", "IN"]);
  await nav("Playlists");
  await page.getByText("Rainy day").click();
  await page.getByRole("region", { name: "Streaming availability" }).getByText("Subscription", { exact: true }).waitFor();
  console.log("Country and service preferences persisted; provider filtering, offers and releases verified");
  assert.deepEqual(errors, []);
});
