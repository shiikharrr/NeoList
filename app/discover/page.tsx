import { Compass } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function DiscoverPage() { return <AppShell><PagePlaceholder icon={Compass} eyebrow="Discover" title="Find your next watch" description="Search and browse movies, shows, anime and documentaries. Discovery is coming in the next milestone." /></AppShell>; }
