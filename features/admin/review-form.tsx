"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../cloud/auth";
import { decisions, type Decision } from "./review";

export function ReviewForm({id}:{id:string}) {
  const {session} = useAuth();
  const router = useRouter();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [reason,setReason] = useState("");
  async function submit(action:Decision) {
    if (!session || busy) return;
    if (action !== "approve" && !reason.trim()) {
      setError("Enter a reason to reject or request more information.");
      return;
    }
    setBusy(true);
    setError("");
    const response = await fetch("/moderation/action", {
      method:"POST", headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
      body:JSON.stringify({id,action,reason}),
    }).catch(()=>null);
    if (response?.ok) {
      router.replace("/moderation?done="+action);
      router.refresh();
      return;
    }
    setBusy(false);
    setError(response?.status===409 ? "This submission is no longer pending for you. Refresh the queue." :
      response?.status===403 ? "Access denied. Reopen Moderation from Profile." :
      "Could not confirm the decision. Refresh the queue before trying again.");
  }
  return <div className="space-y-3 border-t border-border pt-4">
    <label className="label">Reason · required unless approving
      <textarea className="field" maxLength={1000} rows={2} value={reason}
        disabled={busy} onChange={e=>setReason(e.target.value)}/>
    </label>
    <div className="flex flex-wrap gap-2">
      {(Object.keys(decisions) as Decision[]).map(key=>
        <button key={key} disabled={busy || !session} onClick={()=>void submit(key)}
          className={key==="approve"?"primary":"secondary"}>{decisions[key]}</button>)}
    </div>
    {busy && <p role="status">Saving decision…</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
