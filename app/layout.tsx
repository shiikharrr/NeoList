import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/app-shell";
import { GuestLibrary } from "@/features/library/guest";
import { PwaStatus } from "@/features/pwa/status";
import { AuthProvider } from "@/features/cloud/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WAHHList", template: "%s · WAHHList" },
  description: "Organize everything you want to watch",
  appleWebApp: { capable: true, title: "WAHHList", statusBarStyle: "black" },
  icons: { apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#000000" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <AppShell>
            <PwaStatus />
            <GuestLibrary>{children}</GuestLibrary>
          </AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
