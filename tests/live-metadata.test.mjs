import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { test } from "node:test";
import next from "next";
import { chromium } from "playwright-core";

test("live TMDB search, details, posters and guest persistence", { timeout: 120000 }, async t => {
  const app = next({ dev: false });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const profile = await mkdtemp(join(tmpdir(), "wahhlist-live-"));
  let browser, page;
  t.after(async () => {
    if (t.passed === false && page && !page.isClosed()) console.log(await page.locator("main").innerText());
    await browser?.close();
    server.close();
    await app.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  });
  browser = await chromium.launchPersistentContext(profile, {
    channel: process.env.NEOLIST_BROWSER || "msedge", headless: true,
    viewport: { width: 390, height: 844 }, reducedMotion: "reduce", timeout: 15000,
  });
  page = browser.pages()[0];
  page.setDefaultTimeout(15000);
  const role = (type, name) => page.getByRole(type, { name, exact: true });
  const nav = async name => {
    await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
    await role("heading", name).waitFor();
  };
  await page.goto(origin + "/playlists");
  await role("button", "Create a playlist").click();
  await page.getByLabel("Playlist name").fill("Live verification");
  await role("button", "Create playlist").click();
  await page.getByText("Live verification", { exact: true }).waitFor();
  for (const name of ["Arrival", "Severance"]) {
    await nav("Discover");
    const resultPromise = page.waitForResponse(r => r.url().includes("/api/metadata/search?"), { timeout: 20000 });
    await page.getByRole("searchbox").fill(name);
    let response = await resultPromise;
    for (let retry = 0; !response.ok() && retry < 2; retry++) {
      console.log("Temporary search failure; verifying Retry search");
      const retryResponse = page.waitForResponse(r => r.url().includes("/api/metadata/search?"), { timeout: 20000 });
      await role("button", "Retry search").click();
      response = await retryResponse;
    }
    assert.equal(response.status(), 200, "Live search must succeed");
    const data = await response.json();
    const title = data.titles.find(t => t.name === name);
    assert.ok(title, "Expected title returned by live search");
    assert.ok(title.genres.length && title.overview && title.releaseDate && title.posterUrl);
    const availabilityResponse = await page.request.get(origin + "/api/availability?id=" + encodeURIComponent(title.id) + "&country=IN");
    assert.equal(availabilityResponse.status(), 200, "Live availability must succeed");
    const availability = await availabilityResponse.json();
    assert.equal(availability.country, "IN");
    assert.ok(availability.checkedAt);
    assert.ok(Array.isArray(availability.offers));
    for (const offer of availability.offers) {
      assert.ok(["flatrate", "rent", "buy", "free", "ads"].includes(offer.kind));
      assert.ok(offer.name);
    }
    if (availability.link) assert.equal(new URL(availability.link).hostname, "www.themoviedb.org");
    console.log(name + " India availability verified (" + availability.offers.length + " reported offers)");
    const usResponse = await page.request.get(origin + "/api/availability?id=" + encodeURIComponent(title.id) + "&country=US");
    assert.equal(usResponse.status(), 200);
    const us = await usResponse.json();
    assert.equal(us.country, "US");
    assert.ok(Array.isArray(us.offers));
    console.log(name + " US availability verified (" + us.offers.length + " reported offers)");
    await page.locator(`a[href="/titles/${encodeURIComponent(title.id)}"]`).click();
    await role("heading", name).waitFor();
    await page.waitForFunction(() => {
      const poster = document.querySelector('main img[src*="image.tmdb.org"]');
      return poster?.complete && poster.naturalWidth > 0;
    }, undefined, { timeout: 20000 });
    await role("button", "Save to Collection").click();
    await page.getByLabel("Live verification").check();
    await page.getByLabel("Personal notes").fill("Verified live metadata");
    await page.getByRole("dialog").getByRole("button", { name: "Save to Collection", exact: true }).click();
    await role("button", "Edit saved title").waitFor();
    await page.reload();
    await role("button", "Edit saved title").click();
    assert.equal(await page.getByLabel("Personal notes").inputValue(), "Verified live metadata");
    assert.ok(await page.getByLabel("Live verification").isChecked());
    await page.keyboard.press("Escape");
    console.log(name + " live search, details, poster and save verified");
  }
  await nav("Collection");
  await page.reload();
  await role("button", "Edit Arrival").waitFor();
  await role("button", "Edit Severance").waitFor();
  await nav("Playlists");
  await page.getByText("Live verification", { exact: true }).click();
  await role("heading", "Live verification").waitFor();
  await page.reload();
  await role("button", "Edit Arrival").waitFor();
  await role("button", "Edit Severance").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("Collection and playlist memberships persisted after refresh");
});
