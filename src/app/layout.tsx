import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { BottomNav, MobileTopBar, Sidebar } from "@/components/AppNav";
import { CloudSync } from "@/components/CloudSync";
import { SwRegister } from "@/components/SwRegister";
import { themeInitScript } from "@/lib/theme";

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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#131a21" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${publicSans.variable} ${plexMono.variable} ${caveat.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh">
        <div className="mx-auto flex min-h-dvh w-full max-w-7xl">
          <Sidebar />
          <div className="flex min-h-dvh flex-1 flex-col">
            <MobileTopBar />
            <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-5 md:max-w-4xl md:px-8 md:pb-14 md:pt-9">
              {children}
            </main>
          </div>
        </div>
        <BottomNav />
        <SwRegister />
        <CloudSync />
      </body>
    </html>
  );
}
