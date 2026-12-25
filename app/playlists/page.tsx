import { Suspense } from "react";
import { Playlists } from "@/features/library/playlists";

export default function PlaylistsPage() {
  return (
    <Suspense fallback={<p role="status">Opening playlists…</p>}>
      <Playlists />
    </Suspense>
  );
}
