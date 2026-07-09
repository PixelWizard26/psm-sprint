"use client";

/**
 * Dashboard charts, hand-rolled SVG. Palette validated (dataviz method):
 * new = empty-track neutral, learning #7D9CDF, familiar #2B59C3,
 * mastered #E5A400 — 2px board gaps between segments, legend with counts
 * (visible labels are the contrast relief), never color alone.
 */

// Empty track follows the theme; the three filled states keep their validated
// hues (they read on both the light and dark card surfaces).
const STATE_COLORS = {
  new: "var(--color-track)",
  learning: "#7d9cdf",
  familiar: "#3f6fd8",
  mastered: "#e5a400",
} as const;

export interface MasteryCounts {
  new: number;
  learning: number;
  familiar: number;
  mastered: number;
}

export function MasteryDonut({ counts }: { counts: MasteryCounts }) {
  const total = counts.new + counts.learning + counts.familiar + counts.mastered;
  const entries = [
    { key: "mastered", label: "Mastered", value: counts.mastered },
    { key: "familiar", label: "Familiar", value: counts.familiar },
    { key: "learning", label: "Learning", value: counts.learning },
    { key: "new", label: "Not started", value: counts.new },
  ] as const;

  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const gap = total > 0 ? 2 : 0; // px of board between segments

  return (
    <figure className="flex items-center gap-5">
      <svg viewBox="0 0 128 128" className="h-32 w-32 shrink-0" role="img" aria-label={`Mastery: ${counts.mastered} of ${total} questions mastered`}>
        <circle cx="64" cy="64" r={R} fill="none" stroke={STATE_COLORS.new} strokeWidth="16" />
        {entries
          .filter((e) => e.key !== "new" && e.value > 0)
          .map((e) => {
            const frac = e.value / total;
            const len = Math.max(0, frac * C - gap);
            const el = (
              <circle
                key={e.key}
                cx="64"
                cy="64"
                r={R}
                fill="none"
                stroke={STATE_COLORS[e.key]}
                strokeWidth="16"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 64 64)"
                strokeLinecap="butt"
              />
            );
            offset += frac * C;
            return el;
          })}
        <text x="64" y="60" textAnchor="middle" className="fill-ink font-display" fontSize="26" fontWeight="700">
          {counts.mastered}
        </text>
        <text x="64" y="78" textAnchor="middle" className="fill-ink-soft" fontSize="11">
          of {total} mastered
        </text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {entries.map((e) => (
          <li key={e.key} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm border border-ink/10" style={{ background: STATE_COLORS[e.key] }} aria-hidden />
            <span className="text-ink-soft">{e.label}</span>
            <span className="ml-auto pl-3 font-util text-xs text-ink">{e.value}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export interface TopicStat {
  topic: string;
  attempts: number;
  accuracy: number; // 0..1
}

export function TopicBars({ stats }: { stats: TopicStat[] }) {
  if (stats.length === 0) {
    return <p className="text-sm text-ink-soft">Answer a few questions and your per-topic accuracy shows up here.</p>;
  }
  return (
    <ul className="space-y-2">
      {stats.map((s) => {
        const pct = Math.round(s.accuracy * 100);
        return (
          <li key={s.topic} className="text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate">{s.topic}</span>
              <span className={`font-util text-xs ${s.accuracy < 0.7 ? "font-semibold text-flag" : "text-ink-soft"}`}>
                {pct}%{s.accuracy < 0.7 ? " ▲" : ""}
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-track" role="img" aria-label={`${s.topic}: ${pct} percent accuracy over ${s.attempts} answers`}>
              <div className="h-full rounded-full bg-marker" style={{ width: `${Math.max(2, pct)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export interface BurndownProps {
  totalQuestions: number;
  mastered: number;
  examDate: string; // ISO yyyy-mm-dd
  /** history of {date, mastered} snapshots derived from progress */
  history: Array<{ date: string; mastered: number }>;
}

/**
 * Sprint-burndown line: questions not yet mastered vs days until the exam.
 * Solid ink = your actual remaining line; dashed = the pace needed to hit zero
 * by exam day.
 */
export function Burndown({ totalQuestions, mastered, examDate, history }: BurndownProps) {
  const today = new Date().toISOString().slice(0, 10);
  const daysLeft = Math.max(0, Math.ceil((Date.parse(examDate) - Date.parse(today)) / 86400000));

  const points = [...history];
  if (points.length === 0 || points[points.length - 1].date !== today) {
    points.push({ date: today, mastered });
  }
  const first = points[0];
  const spanDays = Math.max(1, (Date.parse(examDate) - Date.parse(first.date)) / 86400000);

  const W = 560;
  const H = 150;
  const PAD = { l: 34, r: 12, t: 10, b: 22 };
  const x = (date: string) => PAD.l + ((Date.parse(date) - Date.parse(first.date)) / 86400000 / spanDays) * (W - PAD.l - PAD.r);
  // more remaining = higher on the chart; the line burns DOWN to zero
  const y = (remaining: number) => PAD.t + (1 - remaining / totalQuestions) * (H - PAD.t - PAD.b);

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.date).toFixed(1)},${y(totalQuestions - p.mastered).toFixed(1)}`).join(" ");
  const remaining = totalQuestions - mastered;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Burndown: ${remaining} questions left to master, ${daysLeft} days until the exam`}>
        {/* gridline at zero and start */}
        <line x1={PAD.l} y1={y(0)} x2={W - PAD.r} y2={y(0)} stroke="var(--color-line)" strokeWidth="1" />
        <line x1={PAD.l} y1={y(totalQuestions)} x2={W - PAD.r} y2={y(totalQuestions)} stroke="var(--color-line)" strokeWidth="1" strokeDasharray="2 3" />
        <text x={PAD.l - 6} y={y(0) + 4} textAnchor="end" fontSize="10" className="fill-ink-soft font-util">0</text>
        <text x={PAD.l - 6} y={y(totalQuestions) + 4} textAnchor="end" fontSize="10" className="fill-ink-soft font-util">{totalQuestions}</text>
        {/* needed pace */}
        <line
          x1={x(today)}
          y1={y(remaining)}
          x2={x(examDate)}
          y2={y(0)}
          stroke="var(--color-ink-faint)"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        {/* actual */}
        <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(today)} cy={y(remaining)} r="4" fill="var(--color-ink)" stroke="var(--color-card)" strokeWidth="2" />
        <text x={Math.min(x(today) + 8, W - 90)} y={Math.max(y(remaining) - 8, 12)} fontSize="11" className="fill-ink font-util">
          {remaining} left
        </text>
        <text x={W - PAD.r} y={H - 6} textAnchor="end" fontSize="10" className="fill-ink-soft font-util">
          exam · {daysLeft}d
        </text>
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-ink-soft">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 bg-ink" aria-hidden /> your remaining</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-ink-faint" aria-hidden /> pace needed</span>
      </figcaption>
    </figure>
  );
}
