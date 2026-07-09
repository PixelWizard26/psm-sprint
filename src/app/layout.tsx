import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { CloudSync } from "@/components/CloudSync";
import { SwRegister } from "@/components/SwRegister";
import { TopBar } from "@/components/TopBar";

const spaceGrotesk = localFont({
  src: "../fonts/space-grotesk.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});
const publicSans = localFont({
  src: "../fonts/public-sans.woff2",
  variable: "--font-public-sans",
  weight: "100 900",
  display: "swap",
});
const plexMono = localFont({
  src: "../fonts/ibm-plex-mono.woff2",
  variable: "--font-plex-mono",
  weight: "500",
  display: "swap",
});
const caveat = localFont({
  src: "../fonts/caveat.woff2",
  variable: "--font-caveat",
  weight: "400 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sprint — PSM-I mastery",
  description: "Learn the PSM-I question bank until you actually know it.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Sprint" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#f6f7f5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${publicSans.variable} ${plexMono.variable} ${caveat.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <TopBar />
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-6 sm:px-6">{children}</main>
        <SwRegister />
        <CloudSync />
      </body>
    </html>
  );
}
