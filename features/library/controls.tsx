import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Title } from "./catalog";
import { useGuest } from "./guest";
import { useOnline } from "../pwa/network";

export function Modal({ name, close, children }: { name: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { pending } = useGuest();
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby={id} onCancel={e => { e.preventDefault(); if (!pending) close(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-border bg-surface px-5 pb-5 text-white shadow-2xl">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-surface py-3">
        <h2 id={id} className="section-title break-words">{name}</h2>
        <button className="icon-button" disabled={pending} onClick={close} aria-label="Close dialog"><X size={20} /></button>
      </div>
      {children}
    </dialog>
  );
}

export function Cover({ title, className }: { title: Title; className: string }) {
  const online = useOnline();
  const [failed, setFailed] = useState(false);
  if (title.source === "tmdb") return (
    <span className={`relative block overflow-hidden bg-elevated ${className}`}>
      {title.posterUrl && !failed && online ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={title.posterUrl} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : <span className="absolute inset-0 grid place-items-center p-2 text-center text-xs text-muted">Poster unavailable</span>}
    </span>
  );
  const panel = title.art ?? 0;
  const hero = panel < 3;
  return (
    <span aria-hidden className={`block shrink-0 bg-elevated ${className}`} style={{
      backgroundImage: hero ? "url(/fixtures/film-frames.webp)" : "url(/fixtures/catalog.webp)",
      backgroundSize: hero ? "300% 100%" : "300% 200%",
      backgroundPosition: `${(panel % 3) * 50}% ${panel < 6 ? 0 : 100}%`,
    }} />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-surface/60 px-4 py-8 text-center text-sm leading-6 text-muted">{children}</div>;
}

export function Problem({ error }: { error: string }) {
  return error ? <p className="rounded-xl border border-muted p-3 text-sm text-white" role="alert">{error}</p> : null;
}
