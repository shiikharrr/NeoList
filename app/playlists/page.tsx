import { ListVideo } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function PlaylistsPage() { return <AppShell><PagePlaceholder icon={ListVideo} eyebrow="Playlists" title="Shape a mood" description="Create and organize custom playlists for every mood, moment and maybe." action={{ label: "Create your first playlist", href: "/playlists" }} /></AppShell>; }
