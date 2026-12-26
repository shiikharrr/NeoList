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
  let moderator = false;
  const queue = ["First movie","Second movie","Third movie"].map((title,i)=>({
    id: "33333333-3333-4333-8333-33333333333"+i,title,kind:"title",status:"pending",
    submitted_at:user.created_at,submitter_mask:"abcdef",proposal:"Add this movie",events:[],
  }));
  const api = createServer(async (req,res)=>{
    let raw="";
    for await (const chunk of req) raw+=chunk;
    const args = JSON.parse(raw || "{}");
    res.setHeader("content-type","application/json");
    if (req.url.startsWith("/auth/v1/recover") && args.email===person.email) {
      resets++; return res.end("{}");
    }
    if (req.headers.authorization==="Bearer "+jwt && req.url.includes("moderation_")) {
      if (!admin && !moderator) {res.statusCode=403; return res.end('{"code":"42501"}');}
      if (req.url.includes("moderation_allowed")) return res.end("true");
      if (req.url.includes("moderation_read")) return res.end(JSON.stringify({
        pending:queue.filter(row=>row.status==="pending").length,
        rows:queue.filter(row=>(row.status!=="pending")===!!args.history),
      }));
      const row=queue.find(row=>row.id===args.contribution);
      if (!row || row.status!=="pending") return res.end("false");
      row.status={approve:"approved",reject:"rejected",request_info:"needs_info"}[args.decision];
      row.events.push({date:user.created_at,previous:"pending",status:row.status,reason:args.explanation});
      return res.end("true");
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
  await nav("Playlists");
  await button("New Smart Playlist").click();
  await page.getByLabel("Start from a template").selectOption("Not Watched");
  await button("Save Smart Playlist").click();
  await page.getByText("Not Watched",{exact:true}).waitFor();
  await context.setOffline(false);
  for (let n=0; n<100 && !cloud.smartPlaylists?.length; n++) await page.waitForTimeout(50);
  assert.equal(cloud.smartPlaylists[0].name,"Not Watched");
  await page.reload();
  await page.getByText("Not Watched",{exact:true}).click();
  await button("Edit Neon City").waitFor();
  await nav("Collection");
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  const ordinary = page.waitForResponse(r=>r.url().endsWith("/admin/session"));
  await nav("Profile");
  await page.getByText(/Cloud sync · Synced/).waitFor();
  assert.equal((await ordinary).status(),403);
  assert.equal(cloud.items[0].notes, "Account note");
  assert.equal(await page.getByText("Admin console").count(),0);
  const post = (path,data)=>context.request.post(origin+path,{headers:{Origin:origin,Authorization:"Bearer "+jwt},data});
  const review = {id:queue[0].id,action:"approve",reason:""};
  assert.ok(!(await (await context.request.get(origin+"/moderation")).text()).includes("First movie"));
  assert.equal((await post("/moderation/action",review)).status(),403);
  moderator=true;
  await page.reload();
  await page.getByRole("link",{name:"Moderation"}).click();
  await page.getByText("First movie").waitFor();
  assert.equal(await page.getByText("Admin console").count(),0);
  for (const operation of ["role","suspend","unblock","reset","delete"]) {
    assert.equal((await post("/admin/action",{subject:person.id,operation,role:"admin",
      confirmation:operation==="delete"?"DELETE "+person.id:operation})).status(),403);
  }
  assert.equal(resets,0);
  assert.equal((await post("/moderation/action",{...review,action:"reject"})).status(),400);
  await button("Approve").first().click();
  await page.getByText("Approved. Decision recorded.").waitFor();
  await page.setViewportSize({width:375,height:812});
  for (const label of ["Reject","Request more information"]) {
    await button(label).first().click();
    await page.getByText(/Enter a reason/).first().waitFor();
    await page.getByLabel(/Reason/).first().fill("Check date");
    await button(label).first().click();
    await page.getByText(label==="Reject"?"Rejected. Decision recorded.":"More information requested. Decision recorded.").waitFor();
  }
  await page.getByText("No pending contributions.").waitFor();
  await page.getByText("Review history").click();
  await page.getByText("Check date").first().waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  moderator=false;
  assert.equal((await post("/moderation/action",review)).status(),403);
  assert.ok(!(await (await context.request.get(origin+"/moderation?tab=history")).text()).includes("First movie"));
  await page.goto(origin+"/profile");
  admin = true;
  const authorization = page.waitForResponse(r=>r.url().endsWith("/admin/session"));
  await page.reload();
  assert.equal((await authorization).status(),200);
  await page.getByText("Admin console").click();
  await page.getByRole("heading",{name:"Admin overview"}).waitFor();
  assert.ok((await (await context.request.get(origin+"/moderation?tab=history")).text()).includes("First movie"));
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
