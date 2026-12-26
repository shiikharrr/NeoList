import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import next from "next";
import { chromium } from "playwright-core";

// Build with the documented local mock URL and key before enabling this test.
test("account migration and logout preserve the guest library", { skip: process.env.TEST_CLOUD_BROWSER !== "1", timeout: 90000 }, async t => {
  const app = next({ dev: false });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ channel: process.env.NEOLIST_BROWSER || "msedge", headless: true });
  t.after(async () => { await browser.close(); server.close(); await app.close(); });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  let cloud = { revision: 0, items: [], playlists: [], memberships: [], metadata: {} };
  const operations = new Map();
  const user = { id: "11111111-1111-4111-8111-111111111111", email: "test@example.com", aud: "authenticated", role: "authenticated",
    app_metadata: {}, user_metadata: {}, created_at: "2025-01-01T00:00:00Z" };
  const jwt = [Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"),
    Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now()/1000)+3600, role: "authenticated" })).toString("base64url"), "signature"].join(".");
  await context.route("http://127.0.0.1:54321/**", async route => {
    const url = new URL(route.request().url());
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (url.pathname.endsWith("/token")) return route.fulfill({ headers, json: {
      access_token: jwt, refresh_token: "mock-refresh", token_type: "bearer", expires_in: 3600, user,
    } });
    if (url.pathname.endsWith("/logout")) return route.fulfill({ status: 204, headers });
    if (url.pathname.endsWith("/read_library")) return route.fulfill({ headers, json: cloud });
    if (url.pathname.endsWith("/write_library")) {
      const { snapshot, expected_revision, operation_id } = route.request().postDataJSON();
      if (operations.has(operation_id)) return route.fulfill({ headers, json: operations.get(operation_id) });
      assert.equal(expected_revision, cloud.revision);
      cloud = { ...snapshot, revision: expected_revision + 1 };
      operations.set(operation_id, cloud.revision);
      return route.fulfill({ headers, json: cloud.revision });
    }
    return route.fulfill({ status: 404, headers, json: {} });
  });
  const nav = name => page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
  const button = name => page.getByRole("button", { name, exact: true });
  await page.goto(origin + "/discover");
  await button("Sample titles").click();
  await button("Save Neon City").click();
  await button("Edit Neon City").waitFor();
  await nav("Profile");
  await button("Sign up").click();
  await button("Create account").click();
  await page.getByRole("alert").getByText("Enter a valid email address.").waitFor();
  await button("Sign in").click();
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("password123");
  await button("Sign in").last().click();
  await page.getByRole("dialog", { name: "Move guest library to your account?" }).waitFor();
  await button("Merge both libraries").click();
  await button("Keep guest copy").waitFor();
  assert.equal(cloud.items[0].contentId, "neon-city");
  await button("Keep guest copy").click();
  await nav("Collection");
  await button("Edit Neon City").click();
  await context.setOffline(true);
  await page.getByLabel("Personal notes").fill("Account note");
  await button("Save changes").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await context.setOffline(false);
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await nav("Profile");
  await page.getByText(/Cloud sync · Synced/).waitFor();
  assert.equal(cloud.items[0].notes, "Account note");
  await button("Sign out").click();
  await page.getByRole("heading", { name: "Guest profile" }).waitFor();
  await nav("Collection");
  await button("Edit Neon City").click();
  assert.equal(await page.getByLabel("Personal notes").inputValue(), "");
});
