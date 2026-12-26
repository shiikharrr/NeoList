import Link from "next/link";
import { HardDrive } from "lucide-react";
import { BottomNavigation, Sidebar } from "./navigation";
import { BrandLogo } from "./brand-logo";
import { AccountIndicator } from "@/features/cloud/account-panel";

export function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-[calc(72px+env(safe-area-inset-top))] items-center justify-between border-b border-white/[0.07] bg-background/90 px-5 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:px-8">
          <Link href="/" className="flex min-h-11 items-center gap-2 lg:hidden">
            <BrandLogo />
          </Link>
          <div className="hidden text-sm text-muted lg:block">Your watch space</div>
          <Link href="/profile" className="flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white">
            <HardDrive size={16} /><AccountIndicator />
          </Link>
        </header>
        <main className="shell-grid min-h-[calc(100vh-72px)] px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:px-8 lg:px-12 lg:pb-12 lg:pt-8">
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
      <BottomNavigation />
    </div>
  );
}
