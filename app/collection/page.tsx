import { Library } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function CollectionPage() { return <AppShell><PagePlaceholder icon={Library} eyebrow="Collection" title="Your saved titles" description="Your personal collection will live here, with quick filters for what to watch next." /></AppShell>; }
