import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { FilmReelArtwork } from "@/components/film-reel-artwork";
import { HomeLibrary } from "@/features/library/views";
import { NewPlaylist } from "@/features/library/list-form";

export default function HomePage() {
  return (
    <div>
      <section className="relative overflow-hidden rounded-[2rem] border border-border bg-gradient-to-br from-[#242424] via-surface to-[#0e0e0e] px-6 py-7 sm:px-10 sm:py-9 lg:grid lg:min-h-[350px] lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-2 lg:px-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_45%,rgba(255,255,255,0.12),transparent_34%)]" />
        <div className="relative z-10 max-w-xl">
          <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted"><Sparkles size={14} className="text-white" />Your watch space</p>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl">Make deciding what to watch feel cinematic.</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg">Save the titles you’re curious about, shape them into playlists, and find your next favorite without the endless scroll.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/discover" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-background transition-colors hover:bg-[#e5e5e5]">Discover something <ArrowRight size={17} /></Link>
            <Link href="/decision" className="secondary"><Sparkles size={16}/>Decision Mode</Link>
            <NewPlaylist />
          </div>
        </div>
        <FilmReelArtwork />
      </section>
      <HomeLibrary />
    </div>
  );
}
