"use client";

import { useEffect, useState } from "react";
import { THEME_KEY } from "@/lib/theme";

function current(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // The real theme lives on <html> (set by the pre-paint script); read it
    // once mounted so SSR and first client render agree, then reflect it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(current());
    setMounted(true);
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* private mode — the toggle still works for this session */
    }
    setTheme(next);
  };

  const dark = theme === "dark";
  return (
    <button
      onClick={toggle}
      aria-label={mounted ? `Switch to ${dark ? "light" : "dark"} mode` : "Toggle theme"}
      aria-pressed={mounted ? dark : undefined}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-ink-soft transition hover:text-ink ${className}`}
    >
      {/* icon reflects the current theme; suppressHydrationWarning since it's client-derived */}
      <span suppressHydrationWarning aria-hidden className="text-base leading-none">
        {mounted && dark ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
          </svg>
        )}
      </span>
    </button>
  );
}
