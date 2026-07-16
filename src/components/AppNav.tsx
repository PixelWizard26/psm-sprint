"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LevelBadge } from "@/components/LevelBadge";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAppStore } from "@/lib/store";
import { levelForXp } from "@/lib/xp";

type IconName = "board" | "learn" | "exam" | "browse" | "settings" | "cards" | "target";

function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" className={className} aria-hidden>
      {name === "board" && (
        <g {...p}>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </g>
      )}
      {name === "learn" && (
        <g {...p}>
          <path d="M3 6.5 12 3l9 3.5-9 3.5-9-3.5z" />
          <path d="M6 9.5v4.2c0 1.3 2.7 2.8 6 2.8s6-1.5 6-2.8V9.5" />
          <path d="M21 6.6v5.4" />
        </g>
      )}
      {name === "exam" && (
        <g {...p}>
          <rect x="5" y="3.5" width="14" height="17" rx="2" />
          <path d="M9 3.5V6h6V3.5" />
          <path d="M8.5 12.5l2 2 4-4.5" />
        </g>
      )}
      {name === "browse" && (
        <g {...p}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </g>
      )}
      {name === "settings" && (
        <g {...p}>
          <path d="M6 6h12M6 12h12M6 18h12" />
          <circle cx="9" cy="6" r="2" fill="var(--color-card)" />
          <circle cx="15" cy="12" r="2" fill="var(--color-card)" />
          <circle cx="9" cy="18" r="2" fill="var(--color-card)" />
        </g>
      )}
      {name === "cards" && (
        <g {...p}>
          <rect x="3" y="7" width="14" height="12" rx="2" />
          <path d="M7 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2" />
        </g>
      )}
      {name === "target" && (
        <g {...p}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="0.6" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}

interface Item {
  href: string;
  label: string;
  icon: IconName;
}

const PRIMARY: Item[] = [
  { href: "/", label: "Board", icon: "board" },
  { href: "/learn", label: "Learn", icon: "learn" },
  { href: "/exam", label: "Exam", icon: "exam" },
  { href: "/browse", label: "Browse", icon: "browse" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

const SIDEBAR: Item[] = [
  { href: "/", label: "Board", icon: "board" },
  { href: "/learn", label: "Learn", icon: "learn" },
  { href: "/flashcards", label: "Flashcards", icon: "cards" },
  { href: "/exam", label: "Mock exam", icon: "exam" },
  { href: "/drill", label: "Weak spots", icon: "target" },
  { href: "/browse", label: "Browse", icon: "browse" },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Desktop: a persistent left rail that gives the app room to breathe. */
export function Sidebar() {
  const pathname = usePathname();
  const hydrated = useAppStore((s) => s.hasHydrated);
  const xp = useAppStore((s) => s.xp);
  const level = levelForXp(xp);

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-card/60 px-3 py-5 md:flex">
      <Link href="/" className="px-2 font-display text-xl font-bold tracking-tight">
        Sprint
      </Link>
      <nav className="mt-6 flex flex-col gap-1">
        {SIDEBAR.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                active ? "bg-primary text-on-primary shadow-card" : "text-ink-soft hover:bg-board hover:text-ink"
              }`}
            >
              <Icon name={item.icon} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        {hydrated && (
          <div className="rounded-xl border border-line bg-card p-3">
            <div className="flex items-center gap-2.5">
              <LevelBadge index={level.index} size={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-semibold">{level.name}</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-track">
                  <div className="h-full rounded-full bg-sticky-deep" style={{ width: `${Math.round(level.progress * 100)}%` }} />
                </div>
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1.5 font-util text-[11px] text-ink-faint">
              <span className="rounded bg-sticky px-1.5 py-0.5 font-semibold text-on-accent">{xp} XP</span>
              <span className="truncate">
                {level.ceiling !== null ? `${level.ceiling - xp} to ${levelForXp(level.ceiling).name}` : "Top rank reached"}
              </span>
            </p>
          </div>
        )}
        <div className="flex items-center justify-between px-1">
          <Link href="/settings" className="font-util text-xs text-ink-faint hover:text-ink">Settings</Link>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

/** Mobile: top bar with identity + status + theme, so the screen reads as an app. */
export function MobileTopBar() {
  const pathname = usePathname();
  const hydrated = useAppStore((s) => s.hasHydrated);
  const xp = useAppStore((s) => s.xp);
  const streak = useAppStore((s) => s.streak);
  const level = levelForXp(xp);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-board/90 backdrop-blur md:hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" className="font-display text-lg font-bold tracking-tight">
          Sprint
          {pathname !== "/" && <span className="sr-only"> — home</span>}
        </Link>
        <div className="flex items-center gap-2">
          {hydrated && (
            <>
              <LevelBadge index={level.index} size={28} className="!shadow-none" />
              <span className="rounded-md border border-line bg-card px-2 py-1 font-util text-xs text-ink-soft">
                <span aria-hidden>▸</span> {streak.streak}
              </span>
              <span className="rounded-md bg-sticky px-2 py-1 font-util text-xs font-semibold text-on-accent">{xp} XP</span>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

/** Mobile: fixed bottom tab bar — the core app-navigation gesture on a phone. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Primary"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around">
        {PRIMARY.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition ${
                  active ? "text-marker" : "text-ink-faint"
                }`}
              >
                <Icon name={item.icon} className="h-6 w-6" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
