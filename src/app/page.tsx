"use client";

import Link from "next/link";
import { Burndown, MasteryDonut, TopicBars } from "@/components/charts";
import { LevelBadge } from "@/components/LevelBadge";
import { BADGES } from "@/lib/badges";
import { isDue, masteryState } from "@/lib/recall";
import { questions } from "@/lib/questions";
import { topicAccuracies, weakTopics } from "@/lib/session";
import { useAppStore } from "@/lib/store";
import { LEVELS, levelForXp } from "@/lib/xp";

export default function Dashboard() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const progress = useAppStore((s) => s.progress);
  const xp = useAppStore((s) => s.xp);
  const streak = useAppStore((s) => s.streak);
  const badges = useAppStore((s) => s.badges);
  const examDate = useAppStore((s) => s.examDate);
  const mockExams = useAppStore((s) => s.mockExams);

  if (!hydrated) {
    return <p className="py-20 text-center text-sm text-ink-soft">Setting up the board…</p>;
  }

  // eslint-disable-next-line react-hooks/purity -- due counts are a point-in-time reading by design
  const now = Date.now();
  const counts = { new: 0, learning: 0, familiar: 0, mastered: 0 };
  for (const q of questions) counts[masteryState(progress[q.id])]++;
  const dueCount = questions.filter((q) => isDue(progress[q.id], now)).length;
  const level = levelForXp(xp);
  const topics = topicAccuracies(questions, progress);
  const weak = weakTopics(questions, progress);
  const started = counts.new < questions.length;

  // burndown history: cumulative masteries by date
  const masteryDates = Object.values(progress)
    .map((p) => p?.masteredAt)
    .filter((d): d is string => !!d)
    .sort();
  const history: Array<{ date: string; mastered: number }> = [];
  masteryDates.forEach((date, i) => {
    if (history.length > 0 && history[history.length - 1].date === date) history[history.length - 1].mastered = i + 1;
    else history.push({ date, mastered: i + 1 });
  });

  const lastMock = mockExams[mockExams.length - 1];

  const boardCards = [
    { label: "Not started", value: counts.new, cls: "bg-card border-line", label_cls: "text-ink-soft" },
    { label: "Learning", value: counts.learning, cls: "bg-marker-pale border-marker-soft", label_cls: "text-ink-soft" },
    { label: "Familiar", value: counts.familiar, cls: "bg-marker border-marker text-on-primary", label_cls: "text-on-primary/80" },
    { label: "Mastered", value: counts.mastered, cls: "-rotate-1 bg-sticky border-sticky-deep text-on-accent", label_cls: "text-on-accent/80" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">The board</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {started
              ? dueCount > 0
                ? `${dueCount} card${dueCount === 1 ? "" : "s"} due for review.`
                : "Nothing due. New cards await."
              : "252 questions, none started. First session takes 7 minutes."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5 rounded-lg border border-line bg-card px-3 py-2 shadow-card">
          <LevelBadge index={level.index} size={36} />
          <div className="text-right">
            <p className="font-display text-sm font-semibold leading-none">{level.name}</p>
            <span className="mt-1.5 block h-1.5 w-24 overflow-hidden rounded-full bg-track">
              <span className="block h-full rounded-full bg-sticky-deep" style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </span>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Left column: the board itself + entry points */}
        <div className="space-y-6">
          <section aria-label="Your board">
            <div
              className="grid grid-cols-4 gap-2"
              role="img"
              aria-label={`Board: ${counts.new} not started, ${counts.learning} learning, ${counts.familiar} familiar, ${counts.mastered} mastered`}
            >
              {boardCards.map((c) => (
                <div key={c.label} className={`rounded-lg border p-2 text-center shadow-card ${c.cls}`}>
                  <p className="font-display text-xl font-bold leading-none">{c.value}</p>
                  <p className={`mt-1 text-[11px] leading-tight ${c.label_cls}`}>{c.label}</p>
                </div>
              ))}
            </div>

            <Link
              href="/learn"
              className="mt-4 block w-full rounded-xl bg-primary px-5 py-4 text-center font-display text-lg font-semibold text-on-primary shadow-card transition hover:bg-primary/90 active:scale-[0.99]"
            >
              {started ? "Start a session" : "Start your first session"}
              <span className="mt-0.5 block font-util text-xs font-normal text-on-primary/70">10 questions · 7 minutes max</span>
            </Link>
          </section>

          <section aria-label="Study modes" className="grid grid-cols-2 gap-3">
            <ModeCard href="/flashcards" title="Flashcards" desc="Swipe through the deck" />
            <ModeCard
              href="/exam"
              title="Mock exam"
              desc={lastMock ? `Last: ${Math.round((lastMock.correct / lastMock.total) * 100)}% · ${lastMock.passed ? "passed" : "not yet"}` : "80 questions · 60 min · 85%"}
            />
            <ModeCard
              href="/drill"
              title="Weak spots"
              desc={weak.length > 0 ? `${weak.length} topic${weak.length === 1 ? "" : "s"} under 70%` : "No weak topics right now"}
            />
            <ModeCard href="/browse" title="Browse" desc="All 252, searchable" />
          </section>

          {/* Ranks — the full ladder of levels, emblem by emblem */}
          <section aria-label="Ranks" className="rounded-xl border border-line bg-card p-5 shadow-card">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-lg font-semibold">Ranks</h2>
              <span className="font-util text-xs text-ink-soft">
                {level.index + 1} of {LEVELS.length}
              </span>
            </div>
            <ol className="mt-3 space-y-1.5">
              {LEVELS.map((lvl, i) => {
                const earned = i <= level.index;
                const current = i === level.index;
                return (
                  <li
                    key={lvl.name}
                    className={`flex items-center gap-3 rounded-lg border p-2.5 ${
                      current ? "border-sticky-deep bg-sticky-pale" : earned ? "border-line" : "border-transparent opacity-60"
                    }`}
                  >
                    <LevelBadge index={i} size={36} lit={earned} current={current} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className={`font-display text-sm font-semibold ${earned ? "" : "text-ink-soft"}`}>{lvl.name}</p>
                        <span className="shrink-0 font-util text-[11px] text-ink-faint">
                          {current ? "you are here" : earned ? "reached" : `${lvl.xp.toLocaleString()} XP`}
                        </span>
                      </div>
                      <p className="truncate text-xs text-ink-soft">{lvl.tagline}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
            {level.ceiling !== null && (
              <p className="mt-3 text-center font-util text-xs text-ink-soft">
                {(level.ceiling - xp).toLocaleString()} XP to {levelForXp(level.ceiling).name}
              </p>
            )}
          </section>

          {/* Badges — sit under the modes on desktop's left column */}
          <section aria-label="Badges" className="rounded-xl border border-line bg-card p-5 shadow-card">
            <h2 className="font-display text-lg font-semibold">Badges</h2>
            <ul className="mt-3 space-y-2">
              {BADGES.map((b) => {
                const earned = !!badges[b.id];
                return (
                  <li key={b.id} className={`flex items-center gap-3 rounded-lg border p-2.5 ${earned ? "border-sticky-deep bg-sticky-pale" : "border-line"}`}>
                    <span
                      aria-hidden
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold ${earned ? "bg-sticky text-on-accent" : "bg-track text-ink-faint"}`}
                    >
                      {earned ? "✓" : "·"}
                    </span>
                    <div>
                      <p className={`text-sm font-semibold ${earned ? "" : "text-ink-soft"}`}>{b.name}</p>
                      <p className="text-xs text-ink-soft">{b.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Right column: the stats surface */}
        <section aria-label="Progress" className="space-y-5 rounded-xl border border-line bg-card p-5 shadow-card">
          <h2 className="font-display text-lg font-semibold">Mastery</h2>
          <MasteryDonut counts={counts} />
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold">By topic</h3>
            <TopicBars stats={topics.map((t) => ({ topic: t.topic, attempts: t.attempts, accuracy: t.accuracy }))} />
          </div>
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold">Burndown to exam day</h3>
            {examDate ? (
              Date.parse(examDate) > now ? (
                <Burndown totalQuestions={questions.length} mastered={counts.mastered} examDate={examDate} history={history} />
              ) : (
                <p className="text-sm text-ink-soft">
                  Your exam date has passed. <Link className="text-marker underline" href="/settings">Set a new one</Link> to bring the burndown back.
                </p>
              )
            ) : (
              <p className="text-sm text-ink-soft">
                <Link className="text-marker underline" href="/settings">Set your exam date</Link> and a Sprint-style burndown appears here.
              </p>
            )}
          </div>
        </section>
      </div>

      <footer className="flex items-center justify-between text-xs text-ink-faint">
        <span>Streak day {streak.streak} · {streak.sprints} Sprint{streak.sprints === 1 ? "" : "s"} done · {streak.freezes} freeze{streak.freezes === 1 ? "" : "s"} banked</span>
        <Link href="/settings" className="text-marker underline">Settings</Link>
      </footer>
    </div>
  );
}

function ModeCard({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <Link href={href} className="rounded-xl border border-line bg-card p-4 shadow-card transition hover:border-marker-soft active:scale-[0.99]">
      <p className="font-display font-semibold">{title}</p>
      <p className="mt-0.5 text-xs text-ink-soft">{desc}</p>
    </Link>
  );
}
