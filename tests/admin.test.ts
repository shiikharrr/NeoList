import { test } from "node:test";
import { strict as assert } from "node:assert";
import { filters, parseAction } from "../features/admin/policy";
const subject="11111111-1111-4111-8111-111111111111";
test("admin filters restrict pages, search, sort and periods",()=>{
  assert.deepEqual(filters({page:"-1",sort:"unknown",days:"2"}),{page_no:1,term:"",days:7,ordering:"newest"});
  assert.deepEqual(filters({page:"3",q:"  movie ",sort:"signin",days:"30"}),{page_no:3,term:"movie",days:30,ordering:"signin"});
});
test("deletion requires exact target confirmation",()=>{
  const args={subject,operation:"delete"};
  for (const confirmation of [null,"delete","DELETE","DELETE 22222222-2222-4222-8222-222222222222"]) {
    assert.equal(parseAction({...args,confirmation}),null);
  }
  assert.ok(parseAction({...args,confirmation:"DELETE "+subject}));
});
test("admin action allowlist and reset ignore supplied address and credentials",()=>{
  assert.equal(parseAction({subject,operation:"role",confirmation:"role",role:"owner"}),null);
  assert.equal(parseAction({subject,operation:"toString",confirmation:"toString"}),null);
  assert.deepEqual(parseAction({subject,operation:"reset",confirmation:"reset",email:"test@example.invalid",password:"ignored"}),
    {subject,operation:"reset",confirmation:"reset",new_role:null});
});

import { evidenceLink, parseReview } from "../features/admin/review";
test("review only accepts explicit decisions and strips spoofed fields",()=>{
  const request={id:subject,action:"approve",reason:" ",actor:subject,role:"admin",status:"pending"};
  assert.deepEqual(parseReview(request),{contribution:subject,decision:"approve",explanation:""});
  for (const action of ["reset","role","delete","toString","__proto__",""]) {
    assert.equal(parseReview({...request,action}),null);
  }
  assert.equal(parseReview({...request,id:"wrong"}),null);
  assert.equal(parseReview({...request,reason:"x".repeat(1001)}),null);
});
test("rejection and requests for information require a meaningful reason",()=>{
  for (const action of ["reject","request_info"]) {
    for (const reason of [""," \t\n",null,123]) assert.equal(parseReview({id:subject,action,reason}),null);
    assert.equal(parseReview({id:subject,action,reason:" Check year "})?.explanation,"Check year");
  }
});
test("evidence links exclude scripts, credentials and insecure destinations",()=>{
  for (const value of ["javascript:alert(1)","http://example.org","https://a:b@example.org","plain evidence"]) {
    assert.equal(evidenceLink(value),null);
  }
  assert.equal(evidenceLink("https://example.org/movie"),"https://example.org/movie");
});
