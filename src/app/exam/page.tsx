"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StickyNote } from "@/components/StickyNote";
import { stripChooseHint } from "@/lib/format";
import { gradeAnswer } from "@/lib/grading";
import { questions } from "@/lib/questions";
import { useAppStore, type MockExamRecord } from "@/lib/store";
import type { Question } from "@/lib/types";

const EXAM_SIZE = 80;
const EXAM_MINUTES = 60;
const PASS_MARK = 0.85;

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Stage = "intro" | "running" | "results";

export default function ExamPage() {
  const recordMockExam = useAppStore((s) => s.recordMockExam);
  const [stage, setStage] = useState<Stage>("intro");
  const [paper, setPaper] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [pos, setPos] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(EXAM_MINUTES * 60);
  const [record, setRecord] = useState<MockExamRecord | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const start = () => {
    setPaper(shuffle(questions).slice(0, EXAM_SIZE));
    setAnswers({});
    setFlags(new Set());
    setPos(0);
    setDeadline(Date.now() + EXAM_MINUTES * 60 * 1000);
    setSecondsLeft(EXAM_MINUTES * 60);
    setRecord(null);
    setConfirmSubmit(false);
    setStage("running");
  };

  const submit = useCallback(
    (remainingSeconds: number) => {
      const perTopic: Record<string, { total: number; correct: number }> = {};
      let correctCount = 0;
      for (const q of paper) {
        const t = (perTopic[q.topic] ??= { total: 0, correct: 0 });
        t.total++;
        if (gradeAnswer(q.correct, answers[q.id] ?? [])) {
          t.correct++;
          correctCount++;
        }
      }
      const rec: MockExamRecord = {
        date: new Date().toISOString(),
        total: paper.length,
        correct: correctCount,
        passed: correctCount / paper.length >= PASS_MARK,
        secondsLeft: remainingSeconds,
        perTopic,
      };
      recordMockExam(rec);
      setRecord(rec);
      setStage("results");
    },
    [paper, answers, recordMockExam],
  );

  // countdown; auto-submit at zero
  useEffect(() => {
    if (stage !== "running") return;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) submit(0);
    }, 500);
    return () => clearInterval(t);
  }, [stage, deadline, submit]);

  if (stage === "intro") {
    return (
      <div className="mx-auto max-w-md space-y-5 py-10">
        <h1 className="font-display text-2xl font-bold tracking-tight">Mock exam</h1>
        <ul className="space-y-2 rounded-xl border border-line bg-card p-5 text-sm leading-relaxed shadow-card">
          <li><strong className="font-util">{EXAM_SIZE}</strong> questions, drawn fresh from all 252</li>
          <li><strong className="font-util">{EXAM_MINUTES}</strong> minutes on the clock — it submits itself at zero</li>
          <li><strong className="font-util">{Math.round(PASS_MARK * 100)}%</strong> to pass ({Math.ceil(EXAM_SIZE * PASS_MARK)} correct) — the real PSM-I bar</li>
          <li>No feedback until the end. Flag anything to revisit.</li>
          <li>Doesn’t touch your mastery progress — this is a measurement, not practice.</li>
        </ul>
        <button onClick={start} className="w-full rounded-xl bg-primary px-5 py-4 font-display text-lg font-semibold text-on-primary shadow-card">
          Start the clock
        </button>
        <Link href="/" className="block text-center text-sm text-marker underline">
          Not now
        </Link>
      </div>
    );
  }

  if (stage === "results" && record) {
    const pct = Math.round((record.correct / record.total) * 100);
    const wrongOnes = paper.filter((q) => !gradeAnswer(q.correct, answers[q.id] ?? []));
    return (
      <div className="space-y-5">
        <header className={`-rotate-1 rounded-sm p-5 text-center shadow-sticky ${record.passed ? "bg-sticky text-on-accent" : "bg-card border border-line"}`}>
          <p className="font-hand text-2xl leading-none">{record.passed ? "that's a pass" : "not this time"}</p>
          <p className="mt-2 font-display text-4xl font-bold">{pct}%</p>
          <p className={`mt-1 text-sm ${record.passed ? "text-on-accent/80" : "text-ink-soft"}`}>
            {record.correct}/{record.total} correct · pass mark {Math.round(PASS_MARK * 100)}% ·{" "}
            {Math.floor(record.secondsLeft / 60)}:{String(record.secondsLeft % 60).padStart(2, "0")} left on the clock
          </p>
        </header>

        <section className="rounded-xl border border-line bg-card p-5 shadow-card">
          <h2 className="font-display text-lg font-semibold">By topic</h2>
          <ul className="mt-3 space-y-2">
            {Object.entries(record.perTopic)
              .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)
              .map(([topic, t]) => {
                const p = Math.round((t.correct / t.total) * 100);
                return (
                  <li key={topic} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="truncate">{topic}</span>
                      <span className="font-util text-xs text-ink-soft">
                        {t.correct}/{t.total}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-track">
                      <div className={`h-full rounded-full ${p < 70 ? "bg-flag" : "bg-marker"}`} style={{ width: `${Math.max(2, p)}%` }} />
                    </div>
                  </li>
                );
              })}
          </ul>
        </section>

        {wrongOnes.length > 0 && (
          <section className="rounded-xl border border-line bg-card p-5 shadow-card">
            <h2 className="font-display text-lg font-semibold">
              Review the {wrongOnes.length} you missed
            </h2>
            <ul className="mt-3 divide-y divide-line">
              {wrongOnes.map((q) => (
                <li key={q.id} className="py-3">
                  <details>
                    <summary className="cursor-pointer text-sm font-medium leading-snug">{stripChooseHint(q.text)}</summary>
                    <div className="mt-2 space-y-2 text-sm">
                      <p className="text-ink-soft">
                        Your answer: {(answers[q.id] ?? []).join(", ") || "—"} · Correct: <strong>{q.correct.join(", ")}</strong>
                      </p>
                      {q.explanation && <p className="whitespace-pre-line leading-relaxed text-ink-soft">{q.explanation}</p>}
                      {q.reviewFlag && <StickyNote alignment={q.guideAlignment} reason={q.reviewFlag} />}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button onClick={start} className="rounded-lg bg-primary px-4 py-3 font-display font-semibold text-on-primary shadow-card">
            Take another
          </button>
          <Link href="/" className="rounded-lg border border-line bg-card px-4 py-3 text-center font-display font-semibold shadow-card">
            The board
          </Link>
        </div>
      </div>
    );
  }

  // running
  const q = paper[pos];
  const sel = answers[q.id] ?? [];
  const answeredCount = paper.filter((p) => (answers[p.id] ?? []).length > 0).length;
  const low = secondsLeft <= 5 * 60;

  const toggle = (letter: string) => {
    setAnswers((a) => {
      const cur = a[q.id] ?? [];
      const next =
        q.selectType === "multi" ? (cur.includes(letter) ? cur.filter((l) => l !== letter) : [...cur, letter]) : [letter];
      return { ...a, [q.id]: next };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-util text-xs">
        <span className="text-ink-soft">
          {pos + 1} / {paper.length} · {answeredCount} answered
        </span>
        <span className={`rounded-md px-2 py-1 ${low ? "bg-flag text-on-primary" : "border border-line bg-card text-ink"}`} role="timer" aria-label={`${Math.floor(secondsLeft / 60)} minutes ${secondsLeft % 60} seconds left`}>
          {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
        </span>
      </div>

      <section className="rounded-xl border border-line bg-card p-5 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-lg font-semibold leading-snug">{stripChooseHint(q.text)}</h1>
          <button
            onClick={() =>
              setFlags((f) => {
                const next = new Set(f);
                if (next.has(q.id)) next.delete(q.id);
                else next.add(q.id);
                return next;
              })
            }
            aria-pressed={flags.has(q.id)}
            className={`shrink-0 rounded-md border px-2 py-1 font-util text-xs ${flags.has(q.id) ? "border-sticky-deep bg-sticky" : "border-line bg-card text-ink-soft"}`}
          >
            ⚑ {flags.has(q.id) ? "flagged" : "flag"}
          </button>
        </div>
        {q.selectType === "multi" && <p className="mt-1.5 font-util text-xs text-ink-soft">Pick {q.correct.length}</p>}
        <ol className="mt-4 space-y-2">
          {q.options.map((o) => (
            <li key={o.letter}>
              <button
                onClick={() => toggle(o.letter)}
                role={q.selectType === "multi" ? "checkbox" : "radio"}
                aria-checked={sel.includes(o.letter)}
                className={`flex w-full items-start gap-3 rounded-lg border-2 px-3 py-2.5 text-left text-[15px] leading-snug transition-colors hover:border-marker-soft ${
                  sel.includes(o.letter) ? "border-marker bg-marker-pale" : "border-line bg-card"
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center font-util text-[11px] font-semibold ${
                    q.selectType === "multi" ? "rounded" : "rounded-full"
                  } ${sel.includes(o.letter) ? "bg-primary text-on-primary" : "border border-ink-faint text-ink-soft"}`}
                >
                  {o.letter}
                </span>
                <span>{o.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setPos(Math.max(0, pos - 1))} disabled={pos === 0} className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold shadow-card disabled:opacity-40">
          ← Previous
        </button>
        <button onClick={() => setPos(Math.min(paper.length - 1, pos + 1))} disabled={pos === paper.length - 1} className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold shadow-card disabled:opacity-40">
          Next →
        </button>
      </div>

      {/* palette */}
      <nav aria-label="Question palette" className="rounded-xl border border-line bg-card p-3 shadow-card">
        <div className="grid grid-cols-10 gap-1.5">
          {paper.map((p, i) => {
            const done = (answers[p.id] ?? []).length > 0;
            const flagged = flags.has(p.id);
            return (
              <button
                key={p.id}
                onClick={() => setPos(i)}
                aria-label={`Question ${i + 1}${done ? ", answered" : ""}${flagged ? ", flagged" : ""}${i === pos ? ", current" : ""}`}
                className={`relative h-7 rounded font-util text-[10px] ${
                  i === pos ? "bg-primary text-on-primary" : done ? "bg-marker-pale text-ink" : "bg-board text-ink-soft"
                } ${flagged ? "ring-2 ring-sticky-deep" : ""}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </nav>

      {confirmSubmit ? (
        <div className="rounded-xl border border-flag bg-flag-pale p-4 text-sm">
          <p>
            {paper.length - answeredCount > 0
              ? `${paper.length - answeredCount} question${paper.length - answeredCount === 1 ? " is" : "s are"} unanswered and will count as wrong.`
              : "Everything is answered."}{" "}
            Submit for grading?
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => submit(secondsLeft)} className="rounded-lg bg-primary px-4 py-2.5 font-display font-semibold text-on-primary">
              Submit
            </button>
            <button onClick={() => setConfirmSubmit(false)} className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold">
              Keep working
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setConfirmSubmit(true)} className="w-full rounded-lg border-2 border-ink bg-card px-4 py-3 font-display font-semibold shadow-card">
          Finish and grade
        </button>
      )}
    </div>
  );
}
