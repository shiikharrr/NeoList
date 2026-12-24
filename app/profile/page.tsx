import { UserRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function ProfilePage() { return <AppShell><PagePlaceholder icon={UserRound} eyebrow="Profile" title="Your watch space" description="Guest mode keeps NeoList simple. Account sync and profile settings will arrive in a later milestone." /></AppShell>; }
