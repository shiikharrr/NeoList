import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import next from "next";
import { chromium } from "playwright-core";

test("production PWA keeps guest work available offline and across an update", { timeout: 120000 }, async t => {
  const app = next({ dev: false });
  await app.prepare();
  const handler = app.getRequestHandler();
  const worker = await readFile("public/sw.js", "utf8");
  let revision = 0;
  let disconnected = false;
  const server = createServer((req, res) => {
    if (disconnected) { req.socket.destroy(); return; }
    if (req.url === "/sw.js") {
      res.writeHead(200, { "Content-Type": "application/javascript", "Cache-Control": "no-store" });
      res.end(revision ? worker.replace(/const VERSION = "([^"]+)"/, 'const VERSION = "$1-test"') : worker);
    } else void handler(req, res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const profile = await mkdtemp(join(tmpdir(), "wahhlist-pwa-"));
  let context;
  t.after(async () => {
    await context?.close();
    server.close();
    await app.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  });
  context = await chromium.launchPersistentContext(profile, {
    channel: process.env.NEOLIST_BROWSER || "msedge", headless: true,
    viewport: { width: 390, height: 844 },
  });
  const page = context.pages()[0];
  // Chromium target-level offline emulation may reset on document navigation.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => localStorage.getItem("test-offline") !== "1" });
  });
  page.setDefaultTimeout(15000);
  const nav = name => page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
  const button = name => page.getByRole("button", { name, exact: true });
  await page.goto(origin);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve =>
      navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
  });
  const manifest = await (await context.request.get(origin + "/manifest.webmanifest")).json();
  assert.equal(manifest.name, "WAHHList");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  for (const icon of manifest.icons) assert.equal((await context.request.get(origin + icon.src)).status(), 200);
  const cdp = await context.newCDPSession(page);
  const install = await cdp.send("Page.getInstallabilityErrors");
  console.log("Browser installability:", JSON.stringify(install));
  if (process.env.TEST_PWA_INSTALL === "1") {
    const manifestId = origin + "/";
    let installed = false;
    try {
      await cdp.send("PWA.install", { manifestId, installUrlOrBundleUrl: manifestId });
      installed = true;
      const launched = await cdp.send("PWA.launch", { manifestId });
      console.log("Standalone launch target:", Boolean(launched.targetId));
    } catch (error) {
      console.log("Standalone installation unavailable in this browser session:", String(error.message));
    } finally {
      if (installed) await cdp.send("PWA.uninstall", { manifestId });
    }
  }
  await nav("Discover");
  await button("Sample titles").click();
  await button("Save Neon City").click();
  await button("Edit Neon City").waitFor();
  const title = { id: "tmdb:movie:123", source: "tmdb", mediaType: "movie", externalId: 123,
    name: "Saved Movie", type: "Movie", genres: ["Crime"], overview: "Locally saved description.", year: 2025 };
  await page.route("**/api/metadata/search?**", route => route.fulfill({
    json: { titles: [title], page: 1, totalPages: 1 },
  }));
  await button("Movies & TV").click();
  await page.getByRole("searchbox").fill("Saved Movie");
  await button("Save Saved Movie").click();
  await button("Edit Saved Movie").waitFor();
  await nav("Playlists");
  await button("Create a playlist").click();
  await page.getByLabel("Playlist name").fill("Offline picks");
  await button("Create playlist").click();
  await page.getByText("Offline picks", { exact: true }).click();
  await page.getByRole("heading", { name: "Offline picks" }).waitFor();
  await page.evaluate(() => { localStorage.setItem("test-offline", "1"); window.dispatchEvent(new Event("offline")); });
  disconnected = true;
  await context.setOffline(true);
  await page.getByText(/Your saved library is still available/).waitFor();
  const cold = await context.newPage();
  await cold.goto(origin);
  await cold.getByText(/Your saved library is still available/).waitFor();
  await cold.getByText("Neon City", { exact: true }).waitFor();
  await cold.getByRole("link",{name:"Decision Mode"}).click();
  await cold.getByRole("button",{name:"Dark",exact:true}).click();
  await cold.getByRole("button",{name:"Surprise me"}).click();
  await cold.getByRole("heading",{name:"Saved Movie"}).waitFor();
  await cold.getByRole("button",{name:"Try another result"}).click();
  await cold.getByRole("heading",{name:"Neon City"}).waitFor();
  await cold.close();
  await button("Manage titles").click();
  await page.getByLabel("Neon City").check();
  await button("Save titles").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("article").filter({ hasText: "Neon City" }).waitFor();
  await nav("Collection");
  await button("Filters").click();
  await button("Crime").click();
  await button("Edit Neon City").click();
  assert.equal(await page.getByLabel("Offline picks").isChecked(), true);
  await page.getByLabel("Personal notes").fill("Saved offline");
  await page.getByLabel("Personal tags").fill("Offline tag");
  await page.getByRole("dialog").getByLabel("Priority").selectOption("Must Watch");
  await button("Save changes").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("article").filter({ hasText: "Neon City" }).getByRole("link", { name: "Title details" }).click();
  await page.getByRole("heading", { name: "Neon City" }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Neon City" }).waitFor();
  await nav("Collection");
  await page.getByRole("article").filter({ hasText: "Saved Movie" }).getByRole("link", { name: "Title details" }).click();
  await page.getByText("Locally saved description.").waitFor();
  await page.reload();
  await page.getByText("Locally saved description.").waitFor();
  await button("Edit saved title").click();
  await button("Remove from Collection").click();
  await button("Confirm removal").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await nav("Playlists");
  await button("New Smart Playlist").click();
  await page.getByLabel("Start from a template").selectOption("Recently Added");
  await button("Save Smart Playlist").click();
  await page.getByText("Recently Added",{exact:true}).click();
  await button("Edit Neon City").waitFor();
  await page.reload();
  await button("Edit Neon City").waitFor();
  await nav("Playlists");
  await page.getByText("Offline picks", { exact: true }).click();
  await button("Rename").click();
  await page.getByLabel("Playlist name").fill("Renamed offline");
  await button("Save name").click();
  await page.getByRole("heading", { name: "Renamed offline" }).waitFor();
  await button("Edit Neon City").click();
  assert.equal(await page.getByLabel("Renamed offline").isChecked(), true, "membership before update");
  await page.keyboard.press("Escape");
  await nav("Playlists");
  await button("Create a playlist").click();
  await page.getByLabel("Playlist name").fill("Temporary offline list");
  await button("Create playlist").click();
  await page.getByText("Temporary offline list", { exact: true }).click();
  await button("Delete").click();
  await button("Delete playlist").click();
  await page.getByRole("heading", { name: "Playlists", exact: true }).waitFor();
  await page.setViewportSize({ width: 1440, height: 900 });
  await nav("Discover");
  await page.waitForFunction(() => document.querySelector('input[type="search"]')?.disabled);
  assert.equal(await page.getByRole("searchbox").isDisabled(), true);
  disconnected = false;
  await context.setOffline(false);
  await page.evaluate(() => { localStorage.removeItem("test-offline"); window.dispatchEvent(new Event("online")); });
  await page.getByText("Connection restored.").waitFor();
  await page.route("**/api/metadata/search?**", route => route.fulfill({
    json: { titles: [], page: 1, totalPages: 0 },
  }));
  await page.getByRole("searchbox").fill("Arrival");
  await page.getByText("No movies or TV shows on this page. Try another page or search.").waitFor();
  revision++;
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await button("Update and refresh").waitFor();
  await Promise.all([page.waitForNavigation(), button("Update and refresh").click()]);
  await nav("Collection");
  await button("Edit Neon City").click();
  assert.equal(await page.getByLabel("Personal notes").inputValue(), "Saved offline");
  assert.equal(await page.getByLabel("Personal tags").inputValue(), "Offline tag");
  assert.equal(await page.getByRole("dialog").getByLabel("Priority").inputValue(), "Must Watch");
  assert.equal(await page.getByLabel("Renamed offline").isChecked(), true, "membership after update");
  await page.keyboard.press("Escape");
  await nav("Playlists");
  await page.getByText("Renamed offline", { exact: true }).click();
  await button("Delete").click();
  await button("Delete playlist").click();
  await page.getByRole("heading", { name: "Playlists", exact: true }).waitFor();
});
