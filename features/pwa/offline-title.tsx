"use client";
import { useEffect, useState } from "react";
import { TitleDetails } from "../metadata/details";
export function OfflineTitle() {
  const [id, setId] = useState("");
  useEffect(() => {
    const match = location.pathname.match(/^\/titles\/([^/]+)\/?$/);
    if (match) {
      try { setId(decodeURIComponent(match[1])); } catch { /* Invalid URL. */ }
    }
  }, []);
  return id ? <TitleDetails key={id} id={id} /> : <p>Open a saved title from your Collection.</p>;
}
