import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { gateway } from "@/features/admin/server";
import { filters } from "@/features/admin/policy";
import { decisions, evidenceLink, type Decision } from "@/features/admin/review";
import { ReviewForm } from "@/features/admin/review-form";

const states = {pending:"Pending", approved:"Approved", rejected:"Rejected", needs_info:"More information requested"};
const outcome = {approve:states.approved, reject:states.rejected, request_info:states.needs_info};
type Status = keyof typeof states;
type Submission = {
  id:string; kind:"title"|"correction"; submitted_at:string; submitter_mask:string;
  title:string; content_id?:string; current_name?:string; description?:string;
  proposal:string; evidence?:string; status:Status;
  events:{action:Decision; previous:Status; status:Status; date:string; reason?:string; actor?:string}[];
};
const date = (value:string)=>new Date(value).toISOString().slice(0,16).replace("T"," ")+" UTC";

export default async function Moderation({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>
}) {
  const client = gateway((await cookies()).get("wahh-review")?.value);
  if (!client) notFound();
  const query = await searchParams;
  const history = query.tab==="history";
  const {page_no} = filters(query);
  const {data,error,status} = await client.rpc("moderation_read",{history,page_no});
  if (status===403 || status===401 || error?.code==="42501") notFound();
  if (error || !Array.isArray(data?.rows)) return <div className="space-y-4">
    <p role="alert">Could not load submissions. Check your connection.</p>
    <a className="secondary" href="/moderation">Retry</a>
  </div>;
  const rows:Submission[] = data.rows;
  const href = (page:number)=>"?tab="+(history?"history":"pending")+"&page="+page;
  return <div className="min-w-0 space-y-5">
    <h1 className="page-title">Moderation</h1>
    <nav aria-label="Reviews" className="flex flex-wrap gap-2">
      <a className={history?"secondary":"primary"} href="?tab=pending">Pending · {data.pending}</a>
      <a className={history?"primary":"secondary"} href="?tab=history">Review history</a>
    </nav>
    {typeof query.done==="string" && Object.hasOwn(decisions,query.done) &&
      <p role="status">{outcome[query.done as Decision]}. Decision recorded.</p>}
    {!rows.length && <p className="text-muted">{history?"No reviews to show.":"No pending contributions."}</p>}
    {rows.slice(0,10).map(row=>{
      const link = row.evidence && evidenceLink(row.evidence);
      return <article key={row.id} className="space-y-4 rounded-2xl border border-border bg-surface p-4 [overflow-wrap:anywhere] sm:p-6">
        <header className="space-y-1">
          <p className="text-sm text-muted">{row.kind==="title"?"Proposed title":"Metadata correction"} · {states[row.status]}</p>
          <h2 className="section-title">{row.title}</h2>
          <p className="text-sm text-muted">Contributor ···{row.submitter_mask} · {date(row.submitted_at)}</p>
        </header>
        {row.content_id && <div><h3 className="font-semibold">Current record</h3>
          <p>{row.current_name} · {row.content_id}</p><p className="text-muted">{row.description}</p></div>}
        <div><h3 className="font-semibold">Proposed changes</h3><p className="whitespace-pre-wrap">{row.proposal}</p></div>
        <div><h3 className="font-semibold">Evidence</h3>{link ?
          <a className="underline" href={link} target="_blank" rel="noopener noreferrer">{link}</a> :
          <p>{row.evidence || "None provided"}</p>}</div>
        {row.events.map((event,i)=><div key={i} className="border-t border-border pt-3 text-sm">
          <p>{states[event.previous]} → {states[event.status]} · {date(event.date)}</p>
          {event.actor && <p>Reviewer · {event.actor}</p>}<p>{event.reason}</p>
        </div>)}
        {row.status==="pending" && <ReviewForm id={row.id}/>}
      </article>;
    })}
    <div className="flex gap-3">
      {page_no>1 && <a className="secondary" href={href(page_no-1)}>Previous</a>}
      {rows.length>10 && <a className="secondary" href={href(page_no+1)}>Next</a>}
    </div>
  </div>;
}
