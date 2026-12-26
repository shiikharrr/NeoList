import { test } from "node:test";
import { strict as assert } from "node:assert";
import { candidates, defaults, moods, rank, smartMatches, suggestions, templates, type SmartPlaylist } from "../features/decision/engine";
import { applyChange, emptyLibrary, newItem } from "../features/library/model";
import { normalize } from "../features/metadata/service";
import { mergeLibraries } from "../features/cloud/merge";
import type { Availability } from "../features/availability/service";

const library={...emptyLibrary(),items:["first-rain","after-midnight","neon-city","summit"].map(newItem)};
const pool=candidates(library,"IN",{});
const data:Availability={id:"first-rain",country:"IN",checkedAt:"2026-01-01",releases:[{date:"2030-01-01",type:"Digital"}],
  offers:[{id:8,name:"Netflix",kind:"flatrate"},{id:2,name:"Store",kind:"rent"}]};
const entries={"first-rain":{data}};
const available=candidates({...library,preferences:{country:"IN",providers:[8]}},"IN",entries);
const list:SmartPlaylist={id:"one",name:"Comedy",mode:"all",pinned:false,region:"",rules:templates["Comedy Tonight"]};

test("mood uses multiple official genres without changing them",()=>{
  assert.equal(Object.keys(moods).length,12);
  for(const mood of ["Romantic","Funny"] as const) assert.equal(rank(pool,{...defaults,mood})[0].title.id,"first-rain");
  assert.deepEqual(pool[0].title.genres,["Comedy","Romance"]);
  assert.equal(rank(pool,{...defaults,mood:"Mind-Bending"}).length,2);
});
test("runtime boundaries, episode and type filtering exclude unknown times",()=>{
  for(const runtime of [90,120]) {
    const c={...pool[0],title:{...pool[0].title,runtime}};
    assert.equal(rank([c,pool[3]],{...defaults,runtime:"90–120 minutes"}).length,1);
  }
  assert.equal(rank(pool,{...defaults,type:"TV show",runtime:"Several episodes"})[0].title.id,"after-midnight");
  assert.equal(rank(pool,{...defaults,type:"Documentary"})[0].title.id,"summit");
  assert.match(rank([pool[3]],defaults)[0].explanation,/Runtime unknown/);
  const t=normalize({id:1,name:"A",episode_run_time:[24],original_language:"ja",genres:[{id:1,name:"Animation"}],vote_average:8,vote_count:5},"tv");
  assert.equal(t.runtime,24);
  assert.equal(t.rating,8);
  assert.equal(rank([{...pool[0],title:t}],{...defaults,type:"Anime"}).length,1);
});
test("status defaults, priority and recently shown ranking are deterministic",()=>{
  const high={...pool[1],item:{...pool[1].item,priority:"Must Watch" as const}};
  const completed={...pool[2],item:{...pool[2].item,status:"Completed" as const}};
  const input=[pool[0],high,completed];
  assert.deepEqual(rank(input,defaults).map(r=>r.title.id),["after-midnight","first-rain"]);
  assert.equal(rank(input,defaults,[high.title.id])[0].title.id,"first-rain");
  assert.equal(rank(input,{...defaults,status:"Completed"}).length,1);
  assert.equal(rank(input,{...defaults,status:""}).length,3);
});
test("provider, preferred service and region require confirmed offers even offline",()=>{
  for(const provider of ["preferred","8","available"]) {
    assert.match(rank(available,{...defaults,provider})[0].explanation,/Netflix.*Later/);
    assert.equal(rank(pool,{...defaults,provider}).length,0);
    assert.equal(rank(candidates(library,"US",entries),{...defaults,provider}).length,0);
  }
  assert.match(rank(pool,defaults)[0].explanation,/Availability unknown/);
  assert.equal(rank(available,defaults)[0].title.id,"first-rain");
  assert.match(suggestions({...defaults,runtime:"Under 90 minutes",provider:"preferred"}),/runtime.*providers.*completed.*Collection/);
});
test("match all binds provider and offer, match any permits independent local rules",()=>{
  const rules:SmartPlaylist["rules"]=[{field:"provider",value:"8"},{field:"offer",value:"rent"}];
  assert.equal(smartMatches(available[0],{...list,rules}),false);
  assert.equal(smartMatches(available[0],{...list,rules,mode:"any"}),true);
  assert.equal(smartMatches(pool[0],list),true);
  assert.equal(smartMatches(pool[1],list),false);
  assert.equal(smartMatches(pool[1],{...list,mode:"any"}),true);
  assert.equal(smartMatches(available[0],{...list,region:"US",rules:templates["Available in India"]}),false);
  assert.equal(smartMatches(available[0],{...list,rules:[{field:"release",value:"Upcoming"}]},Date.UTC(2026,1)),true);
});
test("guest definitions survive serialization, account merge and removal without changing membership",()=>{
  const original=applyChange(library,{kind:"create",id:"one",name:"Manual"});
  const guest=applyChange(original,{kind:"smart",list});
  const restored=JSON.parse(JSON.stringify(guest));
  assert.deepEqual(restored.smartPlaylists,[list]);
  const merged=mergeLibraries(restored,{...emptyLibrary(),smartPlaylists:[{...list,id:"two"}]});
  assert.equal(merged.smartPlaylists?.length,2);
  assert.deepEqual(merged.items,library.items);
  const deleted=applyChange(merged,{kind:"deleteSmart",id:"one"});
  assert.deepEqual(deleted.playlists,original.playlists);
  assert.deepEqual(deleted.memberships,original.memberships);
  assert.equal(deleted.smartPlaylists?.length,1);
});
