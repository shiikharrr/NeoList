import type { LucideIcon } from "lucide-react";
import { ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";

export function PagePlaceholder({ icon: Icon, eyebrow, title, description, action }: { icon: LucideIcon; eyebrow: string; title: string; description: string; action?: { label: string; href: string } }) {
  return <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center text-center"><div className="mb-6 grid size-16 place-items-center rounded-2xl border border-border bg-white/[0.08] text-white"><Icon size={28} /></div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-white">{eyebrow}</p><h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-4 max-w-md leading-7 text-muted">{description}</p>{action ? <Link href={action.href} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-background hover:bg-[#e5e5e5]"><Plus size={17} />{action.label}</Link> : <Link href="/" className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-white"><ArrowLeft size={16} />Back home</Link>}</div>;
}
