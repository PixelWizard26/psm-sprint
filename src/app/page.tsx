"use client";

import Link from "next/link";
import { Burndown, MasteryDonut, TopicBars } from "@/components/charts";
import { BADGES } from "@/lib/badges";
import { isDue, masteryState } from "@/lib/leitner";
import { questions } from "@/lib/questions";
import { topicAccuracies, weakTopics } from "@/lib/session";
import { useAppStore } from "@/lib/store";
import { levelForXp } from "@/lib/xp";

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

  return (
    <div className="space-y-8">
      {/* The board */}
      <section aria-label="Your board">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">The board</h1>
            <p className="mt-1 text-sm text-ink-soft">
              {started
                ? dueCount > 0
                  ? `${dueCount} card${dueCount === 1 ? "" : "s"} due for review.`
                  : "Nothing due. New cards await."
                : "252 questions, none started. First session takes 7 minutes."}
            </p>
          </div>
          <p className="shrink-0 rounded-md border border-line bg-card px-2.5 py-1.5 text-right font-util text-xs text-ink-soft">
            {level.name}
            <span className="mt-0.5 block h-1.5 w-24 overflow-hidden rounded-full bg-[#e4e7e3]">
              <span className="block h-full rounded-full bg-sticky-deep" style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </span>
          </p>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2" role="img" aria-label={`Board: ${counts.new} not started, ${counts.learning} learning, ${counts.familiar} familiar, ${counts.mastered} mastered`}>
          {(
            [
              ["Not started", counts.new, "bg-card border-line"],
              ["Learning", counts.learning, "bg-marker-pale border-marker-soft"],
              ["Familiar", counts.familiar, "bg-marker text-white border-marker"],
              ["Mastered", counts.mastered, "bg-sticky border-sticky-deep"],
            ] as const
          ).map(([label, value, cls], i) => (
            <div key={label} className={`rounded-lg border p-2 text-center shadow-card ${cls} ${i === 3 ? "-rotate-1" : ""}`}>
              <p className="font-display text-xl font-bold leading-none">{value}</p>
              <p className={`mt-1 text-[11px] leading-tight ${i === 2 ? "text-white/80" : "text-ink-soft"}`}>{label}</p>
            </div>
          ))}
        </div>

        <Link
          href="/learn"
          className="mt-4 block w-full rounded-xl bg-ink px-5 py-4 text-center font-display text-lg font-semibold text-white shadow-card transition hover:bg-ink/90 active:scale-[0.99]"
        >
          {started ? "Start a session" : "Start your first session"}
          <span className="mt-0.5 block font-util text-xs font-normal text-white/70">10 questions · 7 minutes max</span>
        </Link>
      </section>

      {/* Modes */}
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

      {/* Stats */}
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

      {/* Badges */}
      <section aria-label="Badges" className="rounded-xl border border-line bg-card p-5 shadow-card">
        <h2 className="font-display text-lg font-semibold">Badges</h2>
        <ul className="mt-3 space-y-2">
          {BADGES.map((b) => {
            const earned = !!badges[b.id];
            return (
              <li key={b.id} className={`flex items-center gap-3 rounded-lg border p-2.5 ${earned ? "border-sticky-deep bg-sticky-pale" : "border-line"}`}>
                <span
                  aria-hidden
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold ${earned ? "bg-sticky text-ink" : "bg-[#e4e7e3] text-ink-faint"}`}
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
