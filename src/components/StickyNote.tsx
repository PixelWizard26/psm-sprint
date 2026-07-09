import type { GuideAlignment } from "@/lib/types";

/**
 * The signature element: a 2020-Guide correction pinned to the card like a
 * coach's sticky note. Calm, not alarming — the dump's flaws become teaching.
 */
export function StickyNote({ alignment, reason }: { alignment: GuideAlignment; reason: string }) {
  const label = alignment === "suspect-answer" ? "check this answer" : "2020 Guide update";
  return (
    <aside
      className="-rotate-1 rounded-sm bg-sticky p-3 text-on-accent shadow-sticky"
      aria-label={`Guide note: ${label}`}
    >
      <p className="font-hand text-xl leading-none">{label}</p>
      <p className="mt-1.5 text-sm leading-snug">{reason}</p>
    </aside>
  );
}
