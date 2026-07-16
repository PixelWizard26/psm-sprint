"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { QuestionPlayer, type PlayerResult } from "@/components/QuestionPlayer";
import { stripChooseHint } from "@/lib/format";
import { questionById, questions } from "@/lib/questions";
import { buildSession, weakTopics } from "@/lib/session";
import { useAppStore } from "@/lib/store";
import type { Question } from "@/lib/types";

export default function LearnPage() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const [generation, setGeneration] = useState(0);
  const [results, setResults] = useState<PlayerResult[] | null>(null);

  // Build the queue once the persisted progress is available; a new
  // generation deals a fresh session.
  const queue = useMemo<Question[] | null>(() => {
    if (!hydrated) return null;
    // eslint-disable-next-line react-hooks/purity -- session start time is intentionally captured once per deal
    return buildSession(questions, useAppStore.getState().progress, Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, generation]);

  if (!hydrated || queue === null) {
    return <p className="py-20 text-center text-sm text-ink-soft">Dealing the cards…</p>;
  }

  if (results) {
    return (
      <Recap
        results={results}
        onAgain={() => {
          setResults(null);
          setGeneration((g) => g + 1);
        }}
      />
    );
  }

  // A Learn session is a short round of questions — no clock. Timed pressure
  // lives in the Mock exam, not here.
  return <QuestionPlayer queue={queue} onComplete={(r) => setResults(r)} />;
}

function Recap({ results, onAgain }: { results: PlayerResult[]; onAgain: () => void }) {
  const progress = useAppStore((s) => s.progress);
  const xpTotal = results.reduce((s, r) => s + r.xpGained, 0);
  const correct = results.filter((r) => r.correct).length;
  const mastered = results.filter((r) => r.newlyMastered).length;
  // forward motion: correct answers on questions not already mastered
  const advanced = results.filter((r) => r.correct && r.state !== "mastered").length;
  // setbacks: a miss on something you'd already got familiar with or mastered
  const setbacks = results.filter((r) => !r.correct && (r.state === "familiar" || r.state === "mastered")).length;

  const weak = weakTopics(questions, progress);
  const focus = weak[0]?.topic ?? null;

  // The single wrong answer most worth re-reading: prefer one whose card
  // carries a Guide flag (there's extra learning on it), else the one you'd
  // climbed furthest on before missing.
  const stateRank: Record<string, number> = { new: 0, learning: 1, familiar: 2, mastered: 3 };
  const wrong = results.filter((r) => !r.correct);
  const flaggedWrong = wrong.find((r) => questionById.get(r.questionId)?.reviewFlag);
  const reread = flaggedWrong ?? [...wrong].sort((a, b) => stateRank[b.state] - stateRank[a.state])[0] ?? null;
  const rereadQ = reread ? questionById.get(reread.questionId) : null;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">Session recap</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {results.length === 1
            ? "One question this round."
            : `${results.length} questions this round.`}{" "}
          Short and steady is how this sticks — come back when you have a few minutes.
        </p>
      </header>

      {results.length > 0 && (
        <section
          className={`-rotate-1 rounded-xl border p-4 text-center shadow-card ${
            mastered > 0 ? "border-sticky-deep bg-sticky text-on-accent" : "border-line bg-card"
          }`}
          role="status"
        >
          {mastered > 0 ? (
            <>
              <p className="font-display text-2xl font-bold leading-none">
                {mastered} question{mastered === 1 ? "" : "s"} mastered
              </p>
              <p className="mt-1.5 text-sm text-on-accent/80">
                {mastered === 1
                  ? "One more locked in for good. That's the whole game."
                  : "Locked in for good. Sessions like this are how the exam gets easy."}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-soft">
              Nothing hit <span className="font-semibold text-ink">Mastered</span> this round — that takes two correct
              answers on the same card. You moved {advanced} forward; keep circling back and they&#39;ll get there.
            </p>
          )}
        </section>
      )}

      {results.length > 0 && (
        <section className="grid grid-cols-3 gap-2 text-center">
          <Stat label="XP earned" value={`+${xpTotal}`} highlight />
          <Stat label="correct" value={`${correct}/${results.length}`} />
          <Stat label="mastery moved" value={`${advanced}↑${setbacks > 0 ? ` ${setbacks}↓` : ""}`} />
        </section>
      )}

      {focus && (
        <section className="rounded-xl border border-line bg-card p-4 shadow-card">
          <p className="font-util text-xs uppercase tracking-wide text-ink-soft">Next session’s focus</p>
          <p className="mt-1 font-display text-lg font-semibold">{focus}</p>
          <p className="mt-0.5 text-sm text-ink-soft">Your lowest-accuracy topic right now. It’ll be mixed in automatically.</p>
        </section>
      )}

      {rereadQ && (
        <section className="rounded-xl border border-line bg-card p-4 shadow-card">
          <p className="font-util text-xs uppercase tracking-wide text-ink-soft">Worth re-reading</p>
          <h2 className="mt-2 font-display font-semibold leading-snug">{stripChooseHint(rereadQ.text)}</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {rereadQ.options.map((o) => (
              <li
                key={o.letter}
                className={`rounded-md px-2.5 py-1.5 ${rereadQ.correct.includes(o.letter) ? "bg-confirm-pale font-medium" : "text-ink-soft"}`}
              >
                {rereadQ.correct.includes(o.letter) ? "✓ " : ""}
                {o.letter}. {o.text}
              </li>
            ))}
          </ul>
          {rereadQ.explanation && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{rereadQ.explanation}</p>}
          {rereadQ.reviewFlag && (
            <p className="mt-3 rounded-sm bg-sticky p-2.5 text-sm text-on-accent">
              <span className="font-hand text-lg leading-none">note </span>
              {rereadQ.reviewFlag}
            </p>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button onClick={onAgain} className="rounded-lg bg-primary px-4 py-3 font-display font-semibold text-on-primary shadow-card">
          Another session
        </button>
        <Link href="/" className="rounded-lg border border-line bg-card px-4 py-3 text-center font-display font-semibold shadow-card">
          Back to the board
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 shadow-card ${highlight ? "-rotate-1 border-sticky-deep bg-sticky text-on-accent" : "border-line bg-card"}`}>
      <p className="font-display text-xl font-bold leading-none">{value}</p>
      <p className={`mt-1 text-[11px] ${highlight ? "text-on-accent/70" : "text-ink-soft"}`}>{label}</p>
    </div>
  );
}
