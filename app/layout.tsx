import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { GuestLibrary } from "@/features/library/guest";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WAHHList", template: "%s · WAHHList" },
  description: "A calmer way to decide what to watch.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>
          <GuestLibrary>{children}</GuestLibrary>
        </AppShell>
      </body>
    </html>
  );
}
