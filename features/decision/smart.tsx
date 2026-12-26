"use client";

import Link from "next/link";
import { useState } from "react";
import { Pin, SlidersHorizontal } from "lucide-react";
import { offerLabels } from "../availability/service";
import { genres } from "../library/catalog";
import { Modal, Problem, Empty } from "../library/controls";
import { useChange, useGuest } from "../library/guest";
import { priorities, statuses } from "../library/model";
import { PosterGrid } from "../library/titles";
import { fields, formats, moods, smartMatches, templates, times, type SmartPlaylist, type SmartPlaylistRule } from "./engine";
import { providerChoices, usePool } from "./pool";

function Builder({list,close}:{list?:SmartPlaylist;close:()=>void}) {
  const {state}=useGuest();
  const {submit,pending,error}=useChange();
  const [draft,set]=useState<SmartPlaylist>(()=>list ?? {
    id:crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-"),
    name:"",rules:templates["Must Watch"],region:"",mode:"all",pinned:false,
  });
  const {rules,region}=draft;
  const needsProviders=rules.some(r=>r.field==="provider");
  const {pool,providers,notice}=usePool(region.length===2?region:undefined,needsProviders,false);
  function options(field:SmartPlaylistRule["field"]):string[][] {
    if (field==="provider") return providerChoices(providers);
    if (field==="offer") return Object.entries(offerLabels);
    const choices={
      genre:[...new Set([...genres,...pool.flatMap(c=>c.title.genres),"Horror","Documentary","Drama","Family","Animation"])].sort(),
      mood:Object.keys(moods),type:formats,runtime:[...times,"Under 2 hours"],rating:["5","6","7","7.5","8","8.5","9"],
      release:["Upcoming","Released"],priority:priorities,status:["Not completed",...statuses],
      tag:[...new Set(state.items.flatMap(i=>i.tags))],added:["1","7","14","30","90","365"],
    }[field];
    return choices.map(v=>[v,field==="added"?v+" days":field==="rating"?v+" / 10":v]);
  }
  function change(index:number,rule:SmartPlaylistRule) {
    set({...draft,rules:rules.map((r,i)=>i===index?rule:r)});
  }
  return <Modal name={list?"Edit Smart Playlist":"New Smart Playlist"} close={close}>
    <form className="grid gap-4" onSubmit={e=>{e.preventDefault();void submit({kind:"smart",list:draft},close);}}>
      <label className="label">Start from a template
        <select className="field" value="" onChange={e=>{
          const name=e.target.value;
          if (name) set({...draft,name:list?draft.name:name,mode:"all",rules:templates[name],region:name==="Available in India"?"IN":""});
        }}>
          <option value="">Choose a template</option>{Object.keys(templates).map(name=><option key={name}>{name}</option>)}
        </select>
      </label>
      <label className="label">Smart Playlist name
        <input className="field" required maxLength={100} value={draft.name} onChange={e=>set({...draft,name:e.target.value})}/>
      </label>
      <label className="label">Match rules
        <select className="field" value={draft.mode} onChange={e=>set({...draft,mode:e.target.value==="all"?"all":"any"})}>
          <option value="all">Match all conditions</option><option value="any">Match any condition</option>
        </select>
      </label>
      <label className="label">Region for offers and releases · two-letter code
        <input className="field" pattern="[A-Z]{2}" placeholder={"Profile region · "+(state.preferences?.country ?? "IN")} maxLength={2}
          value={region} onChange={e=>set({...draft,region:e.target.value.toUpperCase().replace(/[^A-Z]/g,"")})}/>
      </label>
      {rules.map((rule,i)=>{
        const choices=options(rule.field);
        return <fieldset key={i} className="grid min-w-0 gap-2 rounded-xl bg-elevated p-3">
          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            <select className="field" aria-label={"Rule "+(i+1)} value={rule.field} onChange={e=>{
              const field=e.target.value as SmartPlaylistRule["field"];
              change(i,{field,value:options(field)[0]?.[0] ?? ""});
            }}>{Object.entries(fields).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
            {rule.field==="tag" ? <input required className="field" aria-label="Personal tag" list={"tags"+i} placeholder="Enter tag"
              value={rule.value} onChange={e=>change(i,{...rule,value:e.target.value})}/> :
              <select required className="field" aria-label={fields[rule.field]+" "+(i+1)} value={rule.value} onChange={e=>change(i,{...rule,value:e.target.value})}>
                {!choices.some(([v])=>v===rule.value) && <option value={rule.value}>{rule.value} · Unlisted</option>}
                {choices.map(([value,label])=><option key={value} value={value}>{label}</option>)}
              </select>}
            {rule.field==="tag" && <datalist id={"tags"+i}>{choices.map(([v])=><option key={v}>{v}</option>)}</datalist>}
          </div>
          {rules.length>1 && <button type="button" className="secondary" onClick={()=>set({...draft,rules:rules.filter((_,n)=>n!==i)})}>Remove rule {i+1}</button>}
        </fieldset>;
      })}
      <button className="secondary" type="button" onClick={()=>set({...draft,rules:[...rules,{field:"genre",value:"Comedy"}]})}>Add condition</button>
      {needsProviders && notice}
      <Problem error={error}/>
      <button className="primary" disabled={pending}>Save Smart Playlist</button>
    </form>
  </Modal>;
}

export function SmartLists() {
  const {state}=useGuest();
  const [creating,create]=useState(false);
  const lists=[...state.smartPlaylists ?? []].sort((a,b)=>Number(b.pinned)-Number(a.pinned));
  return <section className="space-y-3 border-t border-border pt-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="section-title">Smart Playlists</h2>
      <button className="secondary" onClick={()=>create(true)}><SlidersHorizontal size={16}/>New Smart Playlist</button>
    </div>
    <p className="text-sm text-muted">Set rules once. Titles join and leave automatically as your Collection changes.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {lists.map(list=><Link key={list.id} className="min-w-0 space-y-2 rounded-2xl border border-border bg-surface p-5 hover:bg-elevated"
        href={"/playlists?smart="+encodeURIComponent(list.id)}>
        <span className="flex items-center gap-2 break-all font-display text-lg font-semibold">{list.pinned && <Pin size={16}/>}{list.name}</span>
        <span className="block text-sm text-muted">Match {list.mode} · {list.rules.map(r=>fields[r.field]).join(" · ")}</span>
      </Link>)}
    </div>
    {creating && <Builder close={()=>create(false)}/>}
  </section>;
}

export function SmartDetail({list}:{list:SmartPlaylist}) {
  const {submit,error,pending}=useChange();
  const [dialog,open]=useState("");
  const needs=(...keys:string[])=>list.rules.some(r=>keys.includes(r.field));
  const {pool,notice,busy,country,providers}=usePool(list.region,needs("provider","offer","release"),needs("runtime","rating","type"));
  const titles=pool.filter(c=>smartMatches(c,list)).map(c=>c.title);
  const close=()=>open("");
  return <>
    <Link className="secondary" href="/playlists">All playlists</Link>
    <h1 className="page-title">{list.name}</h1>
    <p className="break-words text-sm text-muted">Match {list.mode} conditions · {country} · {list.rules.map(r=>{
      const choices=r.field==="provider"?providerChoices(providers):r.field==="offer"?Object.entries(offerLabels):[];
      return fields[r.field]+" · "+(choices.find(([v])=>v===r.value)?.[1] ?? r.value)+(r.field==="added"?" days":"");
    }).join(" / ")}</p>
    <div className="flex flex-wrap gap-2">
      <button className="primary" onClick={()=>open("edit")}>Edit rules</button>
      <button className="secondary" disabled={pending} onClick={()=>submit({kind:"smart",list:{...list,pinned:!list.pinned}})}>{list.pinned?"Unpin":"Pin"}</button>
      <button className="secondary" onClick={()=>open("delete")}>Delete</button>
    </div>
    <Problem error={error}/>
    {notice}
    {titles.length ? <PosterGrid titles={titles} region={country}/> : !busy && <Empty>No matches yet. Edit the rules or save more titles. Unknown values don’t match a rule.</Empty>}
    {dialog==="edit" && <Builder list={list} close={close}/>}
    {dialog==="delete" && <Modal name="Delete Smart Playlist?" close={close}>
      <p className="mb-4">All saved titles and manual playlists will stay in your library.</p>
      <Problem error={error}/>
      <button disabled={pending} className="primary" onClick={()=>submit({kind:"deleteSmart",id:list.id},()=>location.replace("/playlists"))}>Delete Smart Playlist</button>
    </Modal>}
  </>;
}
