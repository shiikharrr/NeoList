"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { AvailabilityPanel } from "@/features/availability/client";
import { useAuth } from "@/features/cloud/auth";
import { defaults, formats, moods, rank, suggestions, times, type DecisionModePreferences, type DecisionResult } from "@/features/decision/engine";
import { providerChoices, usePool } from "@/features/decision/pool";
import { Cover, Empty, Problem } from "@/features/library/controls";
import { useGuest, useChange } from "@/features/library/guest";
import { priorities, statuses, type Item } from "@/features/library/model";
import { TitleEditor } from "@/features/library/titles";

function Pick({result}:{result:DecisionResult}) {
  const {title,item,explanation}=result;
  const {state}=useGuest();
  const {submit,error,pending}=useChange();
  const [editing,edit]=useState(false);
  const save=(status:Item["status"])=>submit({kind:"save",item:{...item,status},
    playlistIds:state.memberships.filter(m=>m.contentId===title.id).map(m=>m.playlistId)});
  return <article className="grid gap-5 rounded-3xl border border-border bg-surface p-5 sm:grid-cols-[30%_1fr]">
    <Cover title={title} className="mx-auto aspect-[7/10] w-36 rounded-xl sm:w-full"/>
    <div className="min-w-0 space-y-3">
      <h2 className="page-title">{title.name}</h2>
      <p className="text-sm text-muted">{title.anime ? "Anime · " : ""}{title.type} · {title.genres.join(" · ") || "Genres unknown"}</p>
      <p>{title.runtime ? title.runtime+" min"+(title.type==="Series"?" per episode":"") : "Runtime unknown"} · {title.rating!=null ? title.rating.toFixed(1)+"/10" : "Rating unknown"} ({title.source?"TMDB":"Fixture"})</p>
      <p className="rounded-xl bg-elevated p-3 text-sm leading-6">{explanation}</p>
      <div className="flex flex-wrap gap-2">
        <Link className="primary" href={"/titles/"+encodeURIComponent(title.id)}>Title details</Link>
        <button className="secondary" onClick={()=>edit(true)}>Add to playlist · Change priority</button>
        {item.status!=="Watching" && <button className="secondary" disabled={pending} onClick={()=>void save("Watching")}>Mark as watching</button>}
        {item.status!=="Completed" && <button className="secondary" disabled={pending} onClick={()=>void save("Completed")}>Mark as completed</button>}
      </div>
      <Problem error={error}/>
      <AvailabilityPanel id={title.id} details/>
    </div>
    {editing && <TitleEditor title={title} close={()=>edit(false)}/>}
  </article>;
}

function read(key:string) {
  try {return JSON.parse(localStorage.getItem(key) || "{}");} catch {return {};}
}

export default function Decision() {
  const {state}=useGuest();
  const key="wahh:decision:"+(useAuth().session?.user.id ?? "guest");
  const [prefs,set]=useState<DecisionModePreferences>(()=>({...defaults,...read(key)?.prefs}));
  const [recent,remember]=useState<string[]>(()=>{const ids=read(key)?.recent; return Array.isArray(ids)?ids:[];});
  const [baseline,freeze]=useState<string[]>(recent);
  const [step,go]=useState(0);
  const [index,select]=useState(0);
  const [single,focus]=useState(false);
  const [warning,warn]=useState(false);
  const {pool,providers,notice,busy}=usePool();
  const results=rank(pool,prefs,baseline);
  const current=results[index%results.length];
  const shown=step===2 && !busy ? current?.title.id : undefined;
  useEffect(()=>{
    if (shown) remember(old=>[shown,...old.filter(x=>x!==shown)].slice(0,10));
  },[shown]);
  useEffect(()=>{
    try {localStorage.setItem(key,JSON.stringify({prefs,recent}));} catch {warn(true);}
  },[key,prefs,recent]);
  function show(one:boolean) {
    freeze(recent);select(0);focus(one);go(2);
  }
  function choices(field:"mood"|"runtime"|"type",label:string,values:string[],any:string) {
    return <fieldset><legend className="mb-3 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">{["",...values].map(v=>
        <button key={v} aria-pressed={prefs[field]===v} className="secondary rounded-full motion-reduce:transition-none aria-pressed:bg-white aria-pressed:text-black"
          onClick={()=>set({...prefs,[field]:v})}>{v || any}</button>)}</div>
    </fieldset>;
  }
  return <div className="mx-auto max-w-4xl space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="page-title">Decision Mode</h1>
      <button className="secondary" onClick={()=>{set(defaults);remember([]);go(0);}}>Reset</button>
    </div>
    {warning && <p role="alert">Preferences couldn’t be saved on this device.</p>}
    {!pool.length ? <Empty>Save a few titles to get your first picks.<Link className="primary" href="/discover">Browse Discover</Link></Empty> : <>
      <p className="text-sm text-muted" aria-live="polite">Step {step+1} of 3 · {["Mood & time","Viewing preferences","Your picks"][step]} · {state.items.length} saved</p>
      <div className="flex gap-2" aria-hidden>{[0,1,2].map(n=><span key={n} className={"h-1 flex-1 rounded-full motion-safe:transition-colors "+(n<=step?"bg-white":"bg-border")}/>)}</div>
      {step!==2 && <section className="space-y-6 rounded-3xl border border-border bg-gradient-to-br from-elevated to-background p-5 sm:p-8">
        {step===0 ? <>
          {choices("mood","What are you in the mood for?",Object.keys(moods),"Any mood")}
          {choices("runtime","How much time do you have?",times,"No preference")}
        </> : <>
          {choices("type","What would you like to watch?",formats,"Any type")}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="label">Platform
              <select className="field" value={prefs.provider} onChange={e=>set({...prefs,provider:e.target.value})}>
                <option value="">All, including unknown</option>
                {providerChoices(providers).map(([id,name])=><option key={id} value={id}>{name}</option>)}
                {/^[0-9]+$/.test(prefs.provider) && !providers.has(prefs.provider) && <option value={prefs.provider}>No current offers</option>}
              </select>
            </label>
            <label className="label">Watch status<select className="field" value={prefs.status} onChange={e=>set({...prefs,status:e.target.value})}>
              <option value="">Any status</option>{["Not completed",...statuses].map(v=><option key={v}>{v}</option>)}
            </select></label>
            <label className="label">Priority<select className="field" value={prefs.priority} onChange={e=>set({...prefs,priority:e.target.value})}>
              <option value="">Any priority</option>{priorities.map(v=><option key={v}>{v}</option>)}
            </select></label>
          </div>
        </>}
        <p className="text-sm text-muted">Unknown runtimes and offers won’t match those filters. Series times are per episode.</p>
      </section>}
      {notice}
      <div className="flex flex-wrap gap-2">
        {step>0 && <button className="secondary" onClick={()=>go(step-1)}>Back</button>}
        {step===0 && <button className="primary" onClick={()=>go(1)}>Continue <ArrowRight size={16}/></button>}
        {step===1 && <button className="primary" onClick={()=>show(false)}>Show my picks</button>}
        <button className="secondary" onClick={()=>show(true)}><Sparkles size={16}/>Surprise me</button>
        {step===2 && !busy && results.length>1 && <button className="primary" onClick={()=>{select((index+1)%results.length);focus(false);}}>Try another result</button>}
      </div>
      {step===2 && !busy && (current ? <>
        <p role="status">{single?"Your surprise pick":"Pick "+(index%results.length+1)+" of "+results.length}</p>
        {!single && results.length>1 && <div role="group" aria-label="Ranked picks" className="flex flex-wrap gap-2">
          {results.map((r,n)=><button key={r.title.id} aria-pressed={r===current}
            className="secondary max-w-full break-words py-2 text-left aria-pressed:bg-white aria-pressed:text-black"
            onClick={()=>select(n)}>{n+1}. {r.title.name}</button>)}
        </div>}
        <Pick key={current.title.id} result={current}/>
      </> : <Empty><strong>No saved titles match.</strong>{suggestions(prefs)}<Link className="primary" href="/collection">Browse Collection</Link></Empty>)}
    </>}
  </div>;
}
