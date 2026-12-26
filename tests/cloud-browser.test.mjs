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
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:54321", "Use the isolated mock project");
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
  let admin = false, resets = 0;
  const person = { id:"22222222-2222-4222-8222-222222222222", email:"target@example.invalid", role:"user", titles:0, playlists:0 };
  const api = createServer(async (req,res)=>{
    let raw="";
    for await (const chunk of req) raw+=chunk;
    const args = JSON.parse(raw || "{}");
    res.setHeader("content-type","application/json");
    if (req.url.startsWith("/auth/v1/recover") && args.email===person.email) {
      resets++; return res.end("{}");
    }
    if (!admin || req.headers.authorization!=="Bearer "+jwt) {res.statusCode=403; return res.end("{}");}
    if (req.url.includes("console_allowed")) return res.end("true");
    if (req.url.includes("console_action")) return res.end(JSON.stringify({ok:true,email:person.email}));
    res.end(JSON.stringify({registered:1,users:[person],lists:[],items:[],events:[]}));
  });
  await new Promise(resolve=>api.listen(54321,"127.0.0.1",resolve));
  t.after(()=>{api.close();api.closeAllConnections();});
  const denied = await context.request.get(origin+"/admin/users/"+person.id);
  assert.ok(!(await denied.text()).includes(person.email));
  assert.equal((await context.request.post(origin+"/admin/action",{data:{}})).status(),403);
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
  const ordinary = page.waitForResponse(r=>r.url().endsWith("/admin/session"));
  await nav("Profile");
  await page.getByText(/Cloud sync · Synced/).waitFor();
  assert.equal((await ordinary).status(),403);
  assert.equal(cloud.items[0].notes, "Account note");
  assert.equal(await page.getByText("Admin console").count(),0);
  admin = true;
  const authorization = page.waitForResponse(r=>r.url().endsWith("/admin/session"));
  await page.reload();
  assert.equal((await authorization).status(),200);
  await page.getByText("Admin console").click();
  await page.getByRole("heading",{name:"Admin overview"}).waitFor();
  await page.getByRole("link",{name:"Audit",exact:true}).click();
  await page.getByRole("heading",{name:"Audit log"}).waitFor();
  await page.getByRole("link",{name:"Users",exact:true}).click();
  await page.getByText(person.email).click();
  await page.setViewportSize({width:390,height:844});
  await button("Suspend account").click();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await button("Send password reset").click();
  await button("Confirm").click();
  await page.getByText("Recovery request accepted.").waitFor();
  assert.equal(resets,1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  admin=false;
  assert.ok(!(await (await context.request.get(origin+"/admin/users/"+person.id)).text()).includes(person.email));
  await page.goto(origin+"/profile");
  await button("Sign out").click();
  await page.getByRole("heading", { name: "Guest profile" }).waitFor();
  await nav("Collection");
  await button("Edit Neon City").click();
  assert.equal(await page.getByLabel("Personal notes").inputValue(), "");
});
