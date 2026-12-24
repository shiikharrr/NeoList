import { ArrowRight, Film, Library, ListVideo, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { FilmReelArtwork } from "@/components/film-reel-artwork";

const spaces = [
  { title: "Collection", description: "Your saved titles, in one calm place.", href: "/collection", icon: Library },
  { title: "Playlists", description: "Curate a mood, moment or marathon.", href: "/playlists", icon: ListVideo },
];

export default function HomePage() {
  return <AppShell><div className="mx-auto max-w-6xl">
    <section className="relative overflow-hidden rounded-[2rem] border border-border bg-gradient-to-br from-[#242424] via-surface to-[#0e0e0e] px-6 py-7 sm:px-10 sm:py-9 lg:grid lg:min-h-[350px] lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-2 lg:px-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_45%,rgba(255,255,255,0.12),transparent_34%)]" />
      <div className="relative z-10 max-w-xl">
        <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted"><Sparkles size={14} className="text-white" />Your watch space</p>
        <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl">Make deciding what to watch feel cinematic.</h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg">Save the titles you’re curious about, shape them into playlists, and find your next favorite without the endless scroll.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/discover" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-background transition-colors hover:bg-[#e5e5e5]">Discover something <ArrowRight size={17} /></Link>
          <Link href="/playlists" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-black/20 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.08]"><Plus size={17} />Create a playlist</Link>
        </div>
      </div>
      <FilmReelArtwork />
    </section>

    <section className="mt-9" aria-labelledby="spaces-heading">
      <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">At a glance</p><h2 id="spaces-heading" className="mt-2 font-display text-2xl font-semibold">Start with your space</h2></div><Link href="/discover" className="hidden items-center gap-1 text-sm text-muted hover:text-white sm:flex">Browse discover <ArrowRight size={15} /></Link></div>
      <div className="grid gap-4 sm:grid-cols-2">{spaces.map(({ title, description, href, icon: Icon }) => <Link key={href} href={href} className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-white/60 hover:bg-elevated"><div className="mb-8 flex size-10 items-center justify-center rounded-xl border border-border bg-white/[0.05] text-white"><Icon size={20} /></div><div className="flex items-end justify-between"><div><h3 className="font-display text-lg font-semibold">{title}</h3><p className="mt-1 text-sm text-muted">{description}</p></div><ArrowRight size={18} className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-white" /></div></Link>)}</div>
    </section>

    <section className="mt-9 rounded-2xl border border-dashed border-border bg-surface/60 px-5 py-6 sm:px-6" aria-labelledby="welcome-heading"><div className="flex items-start gap-4"><div className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-white text-background sm:flex"><Film size={19} /></div><div><h2 id="welcome-heading" className="font-display text-lg font-semibold">A fresh screen, ready for your picks.</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">NeoList is ready in guest mode. Your future library will stay on this device, with a clear reminder before local data can be lost.</p></div></div></section>
  </div></AppShell>;
}
