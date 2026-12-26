"use client";
import { useEffect, useState } from "react";
import { regionName, useAvailability } from "../availability/client";
import type { Title } from "../library/catalog";
import { useGuest } from "../library/guest";
import { savedTitles } from "../library/model";
import { useOnline } from "../pwa/network";
import { candidates } from "./engine";

type Facts = Pick<Title,"runtime"|"rating"|"anime">;
const lifetime=7*86400000;
async function facts(id:string,online:boolean,signal:AbortSignal):Promise<Facts> {
  const key="wahh:facts:"+id;
  try {
    const cached=JSON.parse(localStorage.getItem(key) || "null");
    if (cached?.facts && (!online || cached.until>Date.now())) {
      const {runtime,rating,anime}=cached.facts;
      return {
        ...(Number.isFinite(runtime) && runtime>0 ? {runtime} : {}),
        ...(Number.isFinite(rating) && rating>=0 && rating<=10 ? {rating} : {}),
        ...(anime===true ? {anime:true} : {}),
      };
    }
  } catch { /* Storage may be unavailable. */ }
  if (!online) return {};
  const response=await fetch("/api/metadata/title?id="+encodeURIComponent(id),{signal});
  if (!response.ok) throw new Error("Details unavailable");
  const data:Title=await response.json();
  if (data.id!==id) throw new Error("Unexpected title");
  const result:Facts={};
  if (data.runtime) result.runtime=data.runtime;
  if (data.rating!=null) result.rating=data.rating;
  if (data.anime) result.anime=true;
  try { localStorage.setItem(key,JSON.stringify({until:Date.now()+lifetime,facts:result})); } catch { /* Optional cache. */ }
  return result;
}

export function usePool(region?:string, offers=true, enrich=true) {
  const {state}=useGuest();
  const online=useOnline();
  const titles=savedTitles(state).filter(t=>t.source==="tmdb");
  const availability=useAvailability(offers?titles.map(t=>t.id):[],region);
  const [details,setDetails]=useState<Record<string,Facts>>({});
  const [attempt,retry]=useState(0);
  const [failed,fail]=useState(false);
  const [loading,setLoading]=useState(false);
  const key=JSON.stringify(enrich?titles.filter(t=>!t.runtime || t.rating==null).map(t=>t.id):[]);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    const ids:string[]=JSON.parse(key);
    setLoading(!!ids.length);
    fail(false);
    async function worker() {
      while (!signal.aborted && ids.length) {
        const id=ids.shift()!;
        try {
          const data=await facts(id,online,signal);
          if (!signal.aborted) setDetails(old=>({...old,[id]:data}));
        } catch { if (!signal.aborted) fail(true); }
      }
    }
    void Promise.all([worker(),worker(),worker()]).then(()=>{if(!signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[key,online,attempt]);
  const {country,entries}=availability;
  const busy=loading || (offers && online && titles.some(t=>!entries[t.id]));
  const error=failed || Object.values(entries).some(e=>e.error || e.data?.releaseError);
  const providers=new Map(Object.values(entries).flatMap(e=>e.data?.offers ?? []).map(o=>[String(o.id),o.name]));
  const pool=candidates(state,country,online?entries:{},details);
  const notice=<div className="space-y-2 text-sm text-muted">
    {offers && <p>Viewing options · {regionName(country)} · JustWatch via TMDB</p>}
    {!online && <p>Offline · Using saved details. Live offers and regional releases are unknown.</p>}
    {busy && <p role="status">Checking saved titles…</p>}
    {error && online && <div role="alert">Some details are unknown. <button className="secondary" onClick={()=>{availability.retry();retry(n=>n+1);}}>Retry checks</button></div>}
  </div>;
  return {pool,providers,notice,busy,country};
}

export function providerChoices(providers:Map<string,string>) {
  return [["available","Any available service"],["preferred","My preferred services"],...providers.entries()];
}
