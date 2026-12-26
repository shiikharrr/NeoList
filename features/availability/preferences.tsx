"use client";
import { useEffect, useState } from "react";
import { useGuest, useChange } from "../library/guest";
import { Problem } from "../library/controls";
import type { Options } from "./service";
import { ProviderIcon } from "./client";
import { useOnline } from "../pwa/network";
export function StreamingPreferences() {
  const online = useOnline();
  const { state } = useGuest();
  const { submit, pending, error } = useChange();
  const [country, setCountry] = useState(state.preferences?.country ?? "IN");
  const [selected, setSelected] = useState(state.preferences?.providers ?? []);
  const [options, setOptions] = useState<Options>();
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let active = true;
    if (!online) { setOptions(undefined); setFailure(""); return; }
    const controller = new AbortController();
    setOptions(undefined); setFailure("");
    fetch(`/api/availability?options=1&country=${country}`, { signal: controller.signal }).then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (active) setOptions(data);
    }).catch(e => { if (active) setFailure(e.message); });
    return () => { active = false; controller.abort(); };
  }, [country, attempt, online]);
  return <section className="space-y-4 rounded-2xl border border-border bg-surface p-4">
    <h2 className="section-title">Streaming preferences</h2>
    <p className="text-sm text-muted">Choose your country and favorite services. This does not detect or verify subscriptions.</p>
    <label className="label">Availability country
      <select className="field" value={country} onChange={e => { setCountry(e.target.value); setSelected([]); setSaved(false); }}>
        {!options?.countries.some(c => c.code === country) && <option value={country}>{country === "IN" ? "India" : country}</option>}
        {options?.countries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
    </label>
    {!online && <p>Streaming service settings require a connection.</p>}
    {online && !options && !failure && <p role="status">Loading countries and services…</p>}
    <Problem error={failure} />
    {failure && <button className="secondary" onClick={() => setAttempt(n => n + 1)}>Retry services</button>}
    {options && <fieldset>
      <legend className="mb-2 font-semibold">Preferred services</legend>
      <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
        {options.providers.map(p => <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" aria-label={p.name} className="size-4 shrink-0" checked={selected.includes(p.id)} onChange={e => { setSelected(e.target.checked ? [...selected, p.id] : selected.filter(id => id !== p.id)); setSaved(false); }} />
          <ProviderIcon provider={p} />{p.name}
        </label>)}
      </div>
      {!options.providers.length && <p>No services reported for this country.</p>}
    </fieldset>}
    <Problem error={error} />
    <button className="primary" disabled={pending || !options} onClick={() => submit({ kind: "preferences", country, providers: selected }, () => setSaved(true))}>Save streaming preferences</button>
    {saved && <p role="status">Streaming preferences saved.</p>}
  </section>;
}
