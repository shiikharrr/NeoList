import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { gateway, cookie } from "@/features/admin/server";
import { actions, filters, uuid } from "@/features/admin/policy";
import { AccountActions } from "@/features/admin/controls";
import { metadataService } from "@/features/metadata/server";

type Person = {
  id: string; email: string; display_name?: string; created_at: string; last_sign_in_at?: string;
  email_confirmed_at?: string; role: string; suspended: boolean; deletion_requested_at?: string;
  titles: number; playlists: number;
};
type Detail = {
  preferences?: { country: string; providers: number[] };
  lists: {name:string; pinned:boolean; size:number}[];
  items: {name:string; status:string; priority:string; tags:string[]}[];
};
type Event = {actor:string; target:string; action:string; detail?:string; occurred_at:string; success:boolean};
const date = (value?:string) => value ? new Date(value).toISOString().slice(0,16).replace("T"," ") + " UTC" : "—";
const status = (user:Person) => [user.suspended ? "Suspended" : user.email_confirmed_at ? "Active" : "Unconfirmed",
  user.deletion_requested_at && "Deletion requested"].filter(Boolean).join(" · ");
const box = "rounded-2xl border border-border bg-surface p-4 space-y-3";
const table = "w-full text-left text-sm [&_td]:p-3 [&_th]:p-3 [&_th]:text-muted [&_tr]:border-b [&_tr]:border-border";

async function DetailView({user,data}:{user:Person;data:Detail}) {
  const pref = data.preferences;
  const options = pref?.providers.length ? await metadataService.availabilityOptions(pref.country).catch(()=>null) : null;
  const services = pref?.providers.map(id=>options?.providers.find(p=>p.id===id)?.name ?? "Provider #"+id);
  const fields = { "User ID":user.id, Email:user.email, "Display name":user.display_name, Role:user.role, Status:status(user),
    Created:date(user.created_at), "Last sign-in":date(user.last_sign_in_at), "Email verified":date(user.email_confirmed_at),
    Collection:user.titles, Playlists:user.playlists, Region:pref?.country ?? "India (default)", Services:services?.join(", ") || "None selected" };
  return <>
    <h1 className="page-title">Account details</h1>
    <dl className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-3">
      {Object.entries(fields).map(([k,v])=><div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="break-all">{v ?? "—"}</dd></div>)}
    </dl>
    <AccountActions id={user.id} role={user.role} suspended={user.suspended} requested={!!user.deletion_requested_at}/>
    <section className={box}><h2 className="section-title">Playlists</h2>
      {data.lists.length ? data.lists.map(p=><p className="break-words" key={p.name}>{p.name} · {p.size} titles {p.pinned && "· Pinned"}</p>) : "No playlists."}
    </section>
    <section className={box}><h2 className="section-title">Collection</h2>
      {data.items.length ? data.items.map((i,index)=><article key={index} className="break-words border-t border-border pt-3">
        <strong>{i.name}</strong><p>{i.status} · {i.priority}</p><p className="text-sm text-muted">Tags · {i.tags.join(", ") || "None"}</p>
      </article>) : "No saved titles."}
    </section>
  </>;
}
export default async function Admin({params,searchParams}:{
  params:Promise<{path?:string[]}>; searchParams:Promise<Record<string,string|string[]|undefined>>
}) {
  const path = (await params).path ?? [];
  const query = await searchParams;
  const section = !path.length ? "overview" : path[0]==="users" && path.length===2 && uuid.test(path[1]) ? "detail" :
    path.length===1 && ["users","audit"].includes(path[0]) ? path[0] : notFound();
  const client = gateway((await cookies()).get(cookie)?.value);
  if (!client) notFound();
  const f = filters(query);
  const {data,error} = await client.rpc("console_read",{section,...f,subject:path[1] ?? null});
  if (error || !data || (section==="detail" && !data.users[0])) notFound();
  const people:Person[] = data.users ?? [];
  const events:Event[] = data.events ?? [];
  const href = (page:number)=>"?" + new URLSearchParams({page:String(page),sort:f.ordering,q:f.term});
  const queue = section==="overview" ? await client.rpc("moderation_read") : null;
  const metrics = {"Registered users":data.registered,["New in "+f.days+" days"]:data.recent,"Saved titles":data.titles,
    Playlists:data.playlists,Suspended:data.suspended,"Active users":null,"Provider launches":null,"Pending contributions":queue?.data?.pending};
  return <div className="min-w-0 space-y-5">
    <nav aria-label="Administration" className="flex flex-wrap gap-2">
      {["Overview","Users","Audit"].map(label=><a key={label} className="secondary aria-[current=page]:bg-white aria-[current=page]:text-black"
        aria-current={label.toLowerCase()===(section==="detail"?"users":section)?"page":undefined}
        href={label==="Overview"?"/admin":"/admin/"+label.toLowerCase()}>{label}</a>)}
      <a className="secondary" href="/moderation">Moderation</a>
    </nav>
    {typeof query.done==="string" && Object.hasOwn(actions,query.done) && <p role="status">{query.done==="reset"?"Recovery request accepted.":"Account action completed."}</p>}
    {section==="overview" && <>
      <h1 className="page-title">Admin overview</h1>
      <div className="flex flex-wrap gap-2">{[1,7,30,90].map(n=><a key={n} className="secondary aria-[current=page]:bg-white aria-[current=page]:text-black"
        aria-current={f.days===n?"page":undefined} href={"?days="+n}>{n} {n===1?"day":"days"}</a>)}</div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(metrics).map(([k,v])=><div className={box} key={k}>
        <dt className="text-sm text-muted">{k}</dt><dd className="font-display text-2xl">{v ?? "Unavailable"}</dd></div>)}</dl>
    </>}
    {section==="users" && <>
      <h1 className="page-title">Users</h1>
      <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input aria-label="Search users" placeholder="Email, name or user ID" maxLength={150} className="field" name="q" defaultValue={f.term}/>
        <select aria-label="Sort users" className="field" name="sort" defaultValue={f.ordering}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="signin">Last sign-in</option>
        </select><button className="primary">Search</button>
      </form>
      {!people.length ? <p>No matching accounts.</p> : <div className="overflow-auto" tabIndex={0}><table className={table}>
        <thead><tr>{["Account","Role","Status","Titles","Playlists","Created","Last sign-in"].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{people.slice(0,20).map(p=><tr key={p.id}><td><a className="underline" href={"/admin/users/"+p.id}>{p.email || p.id}</a><br/>{p.display_name}</td>
          <td>{p.role}</td><td>{status(p)}</td><td>{p.titles}</td><td>{p.playlists}</td><td>{date(p.created_at)}</td><td>{date(p.last_sign_in_at)}</td></tr>)}</tbody>
      </table></div>}
    </>}
    {section==="detail" && <DetailView user={people[0]} data={data}/>}
    {section==="audit" && <><h1 className="page-title">Audit log</h1>
      {!events.length && <p>No recorded actions.</p>}
      {events.slice(0,20).map((e,i)=><article key={i} className={box+" break-all text-sm"}>
        <h2 className="font-bold">{actions[e.action as keyof typeof actions] ?? e.action} · {e.success?"Success":"Failed"}</h2>
        <p>{date(e.occurred_at)} · {e.detail}</p><p>Admin · {e.actor}</p><p>Target · {e.target}</p>
      </article>)}</>}
    {["users","audit"].includes(section) && <div className="flex items-center gap-3">
      {f.page_no>1 && <a className="secondary" href={href(f.page_no-1)}>Previous</a>} Page {f.page_no}
      {Math.max(people.length,events.length)>20 && <a className="secondary" href={href(f.page_no+1)}>Next</a>}
    </div>}
  </div>;
}
