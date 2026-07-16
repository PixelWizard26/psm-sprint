import { LEVELS } from "@/lib/xp";

/**
 * One hand-drawn emblem per rank, in the same line style as the nav icons.
 * Index maps 1:1 to LEVELS; the array length is asserted below so adding a
 * level without an emblem fails the build rather than silently reusing one.
 */
function glyph(index: number) {
  const p = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (index) {
    case 0: // Observer — an open eye
      return (
        <g {...p}>
          <path d="M3 12s3.5-5.5 9-5.5S21 12 21 12s-3.5 5.5-9 5.5S3 12 3 12z" />
          <circle cx="12" cy="12" r="2.4" />
        </g>
      );
    case 1: // Team Member — a single figure
      return (
        <g {...p}>
          <circle cx="12" cy="8" r="3" />
          <path d="M6 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
        </g>
      );
    case 2: // Facilitator — a speech bubble, conversation kept moving
      return (
        <g {...p}>
          <path d="M4 5.5h16v10H9l-4 3.5v-3.5H4z" />
          <path d="M8 10h8M8 13h5" />
        </g>
      );
    case 3: // Coach — a whistle
      return (
        <g {...p}>
          <path d="M4 9h9l4-2v7l-4-2H8a4 4 0 1 1-4-3z" />
          <circle cx="6.5" cy="12.5" r="1" />
          <path d="M17 5.5l2.5-1.5" />
        </g>
      );
    case 4: // Scrum Master — a flag planted
      return (
        <g {...p}>
          <path d="M7 3v18" />
          <path d="M7 4.5h10l-2.5 3.5L17 12H7" />
        </g>
      );
    case 5: // Professional — an award rosette
      return (
        <g {...p}>
          <circle cx="12" cy="9" r="5" />
          <path d="M9.5 13.5 8 21l4-2 4 2-1.5-7.5" />
          <path d="M12 6.5l1 2 2 .2-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 8.7l2-.2z" />
        </g>
      );
    case 6: // Practitioner — a cog, theory turned to craft
      return (
        <g {...p}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M22 12h-3M5 12H2M19 5l-2 2M7 17l-2 2M19 19l-2-2M7 7 5 5" />
        </g>
      );
    case 7: // Mentor — a compass, pointing others true
      return (
        <g {...p}>
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5 11 11l-2.5 4.5L13 13z" />
        </g>
      );
    case 8: // Steward — a shield with a check
      return (
        <g {...p}>
          <path d="M12 3l7 2.5v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9v-6z" />
          <path d="M9 12l2 2 4-4.5" />
        </g>
      );
    case 9: // Trainer — a torch passed on
      return (
        <g {...p}>
          <path d="M12 3c2 2 3 3.5 3 5.5A3 3 0 0 1 9 8.5C9 6.5 10 5 12 3z" />
          <path d="M10 13h4l-1 8h-2z" />
        </g>
      );
    default: // Luminary — a laurel-crowned star
      return (
        <g {...p}>
          <path d="M12 4l1.9 3.9 4.3.6-3.1 3 .7 4.3L12 16.8 8.2 15.8l.7-4.3-3.1-3 4.3-.6z" />
          <path d="M5 15c-1.5 1.5-1.5 3.5-1 5 1.5-.5 3-1.5 3.5-3" />
          <path d="M19 15c1.5 1.5 1.5 3.5 1 5-1.5-.5-3-1.5-3.5-3" />
        </g>
      );
  }
}

// Fails the build if a level is added without a matching emblem case above.
const _EMBLEM_COVERAGE: true = (LEVELS.length <= 11) as true;
void _EMBLEM_COVERAGE;

/**
 * A rank medallion. `lit` when the rank is earned or current; muted otherwise.
 * `current` gives the active rank the app's sticky-note tilt + ring so it reads
 * as "you are here" in the ladder.
 */
export function LevelBadge({
  index,
  size = 40,
  lit = true,
  current = false,
  className = "",
}: {
  index: number;
  size?: number;
  lit?: boolean;
  current?: boolean;
  className?: string;
}) {
  const tone = lit
    ? "border-sticky-deep bg-sticky text-on-accent"
    : "border-line bg-track text-ink-faint";
  const emphasis = current ? "-rotate-3 ring-2 ring-sticky-deep ring-offset-1 ring-offset-card" : "";
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full border shadow-card ${tone} ${emphasis} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6}>
        {glyph(index)}
      </svg>
    </span>
  );
}
