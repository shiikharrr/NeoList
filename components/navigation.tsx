"use client";

import { Compass, Film, Home, Library, ListVideo, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "Home", href: "/", icon: Home },
  { label: "Discover", href: "/discover", icon: Compass },
  { label: "Collection", href: "/collection", icon: Library },
  { label: "Playlists", href: "/playlists", icon: ListVideo },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === href : pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-64 shrink-0 border-r border-white/[0.07] bg-background/80 px-5 py-7 lg:flex lg:flex-col">
      <Link href="/" className="mb-12 flex items-center gap-3 px-3 font-display text-xl font-semibold tracking-tight">
        <span className="grid size-9 place-items-center rounded-xl bg-accent text-background shadow-[0_8px_30px_rgba(255,255,255,0.12)]"><Film size={19} strokeWidth={2.4} /></span>
        Neo<span className="text-muted">List</span>
      </Link>
      <nav aria-label="Primary navigation" className="space-y-1">
        {items.map(({ label, href, icon: Icon }) => {
          const active = isActive(pathname, href);
          return <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${active ? "bg-accent/12 text-white" : "text-muted hover:bg-white/[0.04] hover:text-white"}`} aria-current={active ? "page" : undefined}><Icon size={19} /><span>{label}</span></Link>;
        })}
      </nav>
      <div className="mt-auto border-t border-white/[0.07] pt-4">
        <Link href="/profile" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition-colors hover:bg-white/[0.04] hover:text-white"><UserRound size={19} />Profile</Link>
      </div>
    </aside>
  );
}

export function BottomNavigation() {
  const pathname = usePathname();
  return <nav aria-label="Primary navigation" className="fixed inset-x-0 bottom-0 z-20 border-t border-white/[0.08] bg-background/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden"><div className="mx-auto flex max-w-lg justify-around">{items.map(({ label, href, icon: Icon }) => { const active = isActive(pathname, href); return <Link key={href} href={href} className={`flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-medium ${active ? "text-white" : "text-muted"}`} aria-current={active ? "page" : undefined}><Icon size={20} className={active ? "text-white" : ""} />{label}</Link>; })}</div></nav>;
}
