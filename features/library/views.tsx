"use client";

import Link from "next/link";
import { StreamingPreferences } from "../availability/preferences";
import { AccountPanel } from "../cloud/account-panel";
import { useAuth } from "../cloud/auth";
import { ArrowRight, Library } from "lucide-react";
import { MetadataDiscover } from "../metadata/discover";
import { MetadataCredits } from "../metadata/credits";
import { Empty } from "./controls";
import { StorageNotice, useGuest } from "./guest";
import { savedTitles } from "./model";
import { PlaylistGrid } from "./playlists";
import { PosterGrid, TitleBrowser } from "./titles";

function EmptyCollection() {
  return (
    <Empty>
      <Library />
      <p>Save your first title to start your collection.</p>
      <Link href="/discover" className="secondary">Browse Discover<ArrowRight size={16} /></Link>
    </Empty>
  );
}

export function HomeLibrary() {
  const { state } = useGuest();
  const recent = savedTitles(state).slice(0, 5);
  return (
    <div className="mt-6 space-y-7">
      <StorageNotice />
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">Your playlists</h2>
          <Link href="/playlists" className="secondary">View all<ArrowRight size={16} /></Link>
        </div>
        <PlaylistGrid limit={4} />
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">Recently saved</h2>
          <Link href="/collection" className="secondary">Collection<ArrowRight size={16} /></Link>
        </div>
        {recent.length ? <PosterGrid titles={recent} /> : <EmptyCollection />}
      </section>
    </div>
  );
}

export function Collection() {
  const { state } = useGuest();
  const titles = savedTitles(state);
  return (
    <>
      <h1 className="page-title">Collection</h1>
      {titles.length ? <TitleBrowser titles={titles} /> : <EmptyCollection />}
    </>
  );
}

export function Discover() {
  return (
    <>
      <div>
        <h1 className="page-title">Discover</h1>
        <p className="mt-2 text-muted">Find movies and TV shows, then save and personalize your picks.</p>
      </div>
      <MetadataDiscover />
      <StorageNotice />
    </>
  );
}

export function Profile() {
  const { state } = useGuest();
  const { session } = useAuth();
  return (
    <>
      <h1 className="page-title">{session ? "Account profile" : "Guest profile"}</h1>
      <AccountPanel />
      <StreamingPreferences />
      <MetadataCredits />
      {!session && <StorageNotice />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link className="secondary" href="/collection">Collection · {state.items.length}<ArrowRight size={16} /></Link>
        <Link className="secondary" href="/playlists">Playlists · {state.playlists.length}<ArrowRight size={16} /></Link>
      </div>
    </>
  );
}
