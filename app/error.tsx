"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="grid min-h-screen place-items-center bg-background px-6 text-center"><div><h1 className="font-display text-2xl font-semibold">Something went wrong</h1><p className="mt-3 text-sm text-muted">NeoList couldn’t load this view.</p><button onClick={reset} className="mt-6 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-background hover:bg-[#e5e5e5]">Try again</button></div></div>;
}
