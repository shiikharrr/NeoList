"use client";

import { Compass, Home, Library, ListVideo, UserRound } from "lucide-react";
import { BrandLogo } from "./brand-logo";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "Home", href: "/", icon: Home },
  { label: "Discover", href: "/discover", icon: Compass },
  { label: "Collection", href: "/collection", icon: Library },
  { label: "Playlists", href: "/playlists", icon: ListVideo },
  { label: "Profile", href: "/profile", icon: UserRound },
];

function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  return items.map(({ label, href, icon: Icon }) => (
    <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
      className={`flex min-h-12 items-center rounded-xl font-medium text-muted hover:bg-surface hover:text-white aria-[current=page]:bg-elevated aria-[current=page]:text-white ${
        mobile ? "flex-col justify-center gap-1 text-[10px] min-[375px]:text-xs" : "gap-3 px-3 text-sm"
      }`}>
      <Icon size={20} />{label}
    </Link>
  ));
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-white/[0.07] bg-background/80 px-5 py-7 lg:block">
      <Link href="/" className="mb-12 flex items-center gap-3 px-3 font-display text-xl font-semibold tracking-tight">
        <BrandLogo className="w-48" />
      </Link>
      <nav aria-label="Primary navigation" className="space-y-1"><NavLinks /></nav>
    </aside>
  );
}

export function BottomNavigation() {
  return (
    <nav aria-label="Primary navigation" className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5"><NavLinks mobile /></div>
    </nav>
  );
}
