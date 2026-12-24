import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "NeoList", template: "%s · NeoList" },
  description: "A calmer way to decide what to watch.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
