"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { levelForXp } from "@/lib/xp";

export function TopBar() {
  const pathname = usePathname();
  const hydrated = useAppStore((s) => s.hasHydrated);
  const xp = useAppStore((s) => s.xp);
  const streak = useAppStore((s) => s.streak);
  const level = levelForXp(xp);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-board/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link href="/" className="font-display text-lg font-bold tracking-tight">
          Sprint
          {pathname !== "/" && <span className="sr-only"> — back to the board</span>}
        </Link>
        {hydrated && (
          <div className="flex items-center gap-2 font-util text-xs">
            <span
              className="rounded-md border border-line bg-card px-2 py-1"
              title={`Streak: ${streak.streak} day${streak.streak === 1 ? "" : "s"} · ${streak.freezes} freeze${streak.freezes === 1 ? "" : "s"} banked · ${streak.sprints} Sprint${streak.sprints === 1 ? "" : "s"} completed`}
            >
              <span aria-hidden>▸</span> day {streak.streak}
            </span>
            <span className="rounded-md bg-sticky px-2 py-1 font-semibold text-ink shadow-sm" title={level.name}>
              {xp} XP
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
