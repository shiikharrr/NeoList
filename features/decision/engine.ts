import type { Availability } from "../availability/service";
import type { Title } from "../library/catalog";
import { priorities, savedTitles, type Item, type Library } from "../library/model";

export const moods = {
  Funny: ["Comedy"],
  "Feel Good": ["Comedy","Family","Music"],
  Romantic: ["Romance","Rom-Com"],
  Emotional: ["Drama","Romance"],
  "Mind-Bending": ["Sci-Fi","Science Fiction","Sci-Fi & Fantasy","Mystery","Psychological","Thriller"],
  Horror: ["Horror"],
  Suspenseful: ["Mystery","Crime","Thriller"],
  "Thought-Provoking": ["Drama","Documentary","Mystery","Psychological"],
  Family: ["Family","Kids","Animation"],
  "Action-Packed": ["Action","Adventure","Action & Adventure"],
  Relaxing: ["Nature","Music","Family"],
  Dark: ["Crime","Horror","Thriller"],
};
export type Mood = keyof typeof moods;
export const times = ["Under 90 minutes","90–120 minutes","Over 2 hours","Several episodes"];
export const formats = ["Movie","TV show","Anime","Documentary"];
export type DecisionModePreferences = {
  mood:Mood|""; runtime:string; type:string; provider:string; status:string; priority:string;
};
export const defaults:DecisionModePreferences = {mood:"",runtime:"",type:"",provider:"",status:"Not completed",priority:""};
export const fields = {
  genre:"Genre", mood:"Mood", provider:"Provider", offer:"Offer type", type:"Content type",
  runtime:"Runtime", rating:"Minimum rating", release:"Release status", priority:"Priority",
  status:"Watch status", tag:"Personal tag", added:"Added within",
};
export type SmartPlaylistRule = { field:keyof typeof fields; value:string };
export type SmartPlaylistMatchMode = "all"|"any";
export type SmartPlaylist = {
  id:string; name:string; pinned:boolean; mode:SmartPlaylistMatchMode; region:string; rules:SmartPlaylistRule[];
};
export type Candidate = {title:Title; item:Item; availability?:Availability; preferred:number[]};
export type DecisionResult = Candidate & {score:number; explanation:string};

export function candidates(state:Library, country:string, entries:Record<string,{data?:Availability}>, details:Record<string,Partial<Title>>={}) {
  const items = new Map(state.items.map(item=>[item.contentId,item]));
  return savedTitles(state).map(t=>{
    const data = entries[t.id]?.data;
    return {title:{...t,...details[t.id]}, item:items.get(t.id)!, preferred:state.preferences?.providers ?? [],
      availability:data?.country===country && data.id===t.id ? data : undefined};
  });
}

function offerMatches(c:Candidate,provider:string,kind:string) {
  return c.availability?.offers.find(o=>(!kind || o.kind===kind) &&
    (!provider || provider==="available" || (provider==="preferred" ? c.preferred.includes(o.id) : provider===String(o.id))));
}

function test(c:Candidate,{field,value}:SmartPlaylistRule,now:number):boolean {
  const {title:t,item:i,availability:a} = c;
  const series = t.mediaType==="tv" || t.type==="Series";
  const genre = (g:string)=>t.genres.includes(g) || t.type===g;
  switch(field) {
    case "genre": return genre(value);
    case "mood": return Object.hasOwn(moods,value) && moods[value as Mood].some(genre);
    case "type": return value==="TV show" ? series : value==="Anime" ? t.type==="Anime" || !!t.anime :
      value==="Documentary" ? genre(value) : value===t.type;
    case "runtime":
      if (value===times[3]) return series;
      if (!t.runtime || t.runtime<=0) return false;
      return value===times[0] ? t.runtime<90 : value===times[1] ? t.runtime>=90 && t.runtime<=120 :
        value===times[2] ? t.runtime>120 : value==="Under 2 hours" && t.runtime<120;
    case "rating": return t.rating!=null && t.rating>=Number(value);
    case "release": {
      const date = new Date(now).toISOString().slice(0,10);
      return !!a?.releases.some(r=>value==="Upcoming" ? r.date>date : value==="Released" && r.date<=date);
    }
    case "provider": return !!offerMatches(c,value,"");
    case "offer": return !!offerMatches(c,"",value);
    case "priority": return i.priority===value;
    case "status": return value==="Not completed" ? i.status!=="Completed" : i.status===value;
    case "tag": return i.tags.some(tag=>tag.toLowerCase()===value.toLowerCase());
    case "added": return i.addedAt<=now && i.addedAt>=now-Number(value)*86400000;
    default: return false;
  }
}
export function smartMatches(c:Candidate,list:Pick<SmartPlaylist,"rules"|"mode"|"region">,now=Date.now()) {
  const {rules,mode,region}=list;
  if (!rules.length) return false;
  if (region && c.availability?.country!==region) c={...c,availability:undefined};
  if (mode==="any") return rules.some(r=>test(c,r,now));
  const providers=rules.filter(r=>r.field==="provider");
  const offers=rules.filter(r=>r.field==="offer");
  return rules.every(r=>test(c,r,now)) && providers.every(p=>offers.every(o=>!!offerMatches(c,p.value,o.value)));
}

export function rank(pool:Candidate[],prefs:DecisionModePreferences,recent:string[]=[],limit=5):DecisionResult[] {
  const rules=Object.entries(prefs).filter(([,v])=>v).map(([field,value])=>({field,value})) as SmartPlaylistRule[];
  return pool.filter(c=>rules.every(r=>test(c,r,0))).map(c=>{
    const offer=offerMatches(c,prefs.provider,"");
    const index=recent.indexOf(c.title.id);
    const score=(priorities.length-priorities.indexOf(c.item.priority))*10 + (offer?6:0)
      - (index<0?0:Math.max(0,50-index*5));
    const match=prefs.mood && moods[prefs.mood].find(g=>c.title.genres.includes(g) || c.title.type===g);
    const reasons=[match ? prefs.mood+" ("+match+")" : "",prefs.runtime,prefs.type,offer?.name,c.item.priority,c.item.status].filter(Boolean);
    return {...c,score,explanation:"Matches "+reasons.join(" · ")+". "+
      (!c.title.runtime?"Runtime unknown. ":"")+(!c.availability?"Availability unknown.":!offer?"No offers listed.":"")};
  }).sort((a,b)=>b.score-a.score || b.item.addedAt-a.item.addedAt || a.title.id.localeCompare(b.title.id)).slice(0,limit);
}
export function suggestions(p:DecisionModePreferences) {
  return [p.runtime && "Expand the runtime",p.provider && "Include all providers",p.status && "Include completed titles",
    "Remove a filter","Browse the full Collection"].filter(Boolean).join(" · ");
}

export const templates:Record<string,SmartPlaylistRule[]> = {
  "Must Watch":[{field:"priority",value:"Must Watch"}],
  "Under 2 Hours":[{field:"runtime",value:"Under 2 hours"}],
  "Not Watched":[{field:"status",value:"Not Started"}],
  "Available on My Services":[{field:"provider",value:"preferred"}],
  "Comedy Tonight":[{field:"genre",value:"Comedy"},{field:"status",value:"Not completed"}],
  "Horror to Watch":[{field:"genre",value:"Horror"},{field:"status",value:"Not completed"}],
  "High Rated":[{field:"rating",value:"8"}],
  "Recently Added":[{field:"added",value:"30"}],
  "Watching Now":[{field:"status",value:"Watching"}],
  "Available in India":[{field:"provider",value:"available"}],
};
