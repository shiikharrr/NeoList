"use client";
import { useEffect, useRef, useState } from "react";
import { useOnline } from "./network";

export function PwaStatus() {
  const online = useOnline();
  const wasOffline = useRef(false);
  const [reconnected, setReconnected] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [updating, setUpdating] = useState(false);
  useEffect(() => {
    if (!online) { wasOffline.current = true; setReconnected(false); return; }
    if (wasOffline.current) {
      wasOffline.current = false;
      setReconnected(true);
      const timer = window.setTimeout(() => setReconnected(false), 5000);
      return () => window.clearTimeout(timer);
    }
  }, [online]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void registration?.update().catch(() => {});
    };
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(reg => {
      if (!active) return;
      registration = reg;
      if (reg.waiting) setWaiting(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (active && worker.state === "installed" && navigator.serviceWorker.controller) setWaiting(worker);
        });
      });
    }).catch(() => { /* The app remains usable when workers are unavailable. */ });
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, []);
  useEffect(() => {
    // Next client navigation needs network RSC responses. Use document navigation offline.
    const follow = (event: MouseEvent) => {
      if (navigator.onLine || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a");
      if (!link || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !/^\/(?:$|decision$|collection$|playlists$|discover$|profile$|titles\/)/.test(url.pathname)) return;
      event.preventDefault();
      event.stopPropagation();
      location.assign(url.href);
    };
    const back = () => { if (!navigator.onLine) location.reload(); };
    document.addEventListener("click", follow, true);
    window.addEventListener("popstate", back, true);
    return () => {
      document.removeEventListener("click", follow, true);
      window.removeEventListener("popstate", back, true);
    };
  }, []);
  if (online && !reconnected && !waiting) return null;
  return <div className="mb-4 space-y-2 rounded-xl border border-border bg-surface p-3 text-sm text-muted" role="status">
    {!online && <p><strong className="text-white">You’re offline.</strong> Your saved library is still available on this device.</p>}
    {reconnected && online && <p>Connection restored.</p>}
    {waiting && <div className="flex flex-wrap items-center gap-3">
      <span>An app update is ready. Your local library will be preserved.</span>
      <button className="secondary" disabled={updating} onClick={() => {
        setUpdating(true);
        navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
        waiting.postMessage({ type: "ACTIVATE_UPDATE" });
      }}>Update and refresh</button>
    </div>}
  </div>;
}
