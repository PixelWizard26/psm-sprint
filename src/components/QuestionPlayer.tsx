"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LevelUpOverlay } from "@/components/LevelUpOverlay";
import { StickyNote } from "@/components/StickyNote";
import { formatFor, stripChooseHint, type QuestionFormat } from "@/lib/format";
import { gradeAnswer, optionVerdict, type OptionVerdict } from "@/lib/grading";
import { questions as allQuestions } from "@/lib/questions";
import { useAppStore } from "@/lib/store";
import type { Box, Question } from "@/lib/types";

export interface PlayerResult {
  questionId: string;
  correct: boolean;
  xpGained: number;
  promoted: boolean;
  newlyMastered: boolean;
  box: Box;
}

interface Props {
  queue: Question[];
  /** end the session early once this many ms have elapsed (checked at question boundaries) */
  timeLimitMs?: number;
  onComplete: (results: PlayerResult[], meta: { timedOut: boolean }) => void;
}

type Phase = "answer" | "think" | "selfcheck" | "reveal";

const BOX_LABEL: Record<Box, string> = {
  1: "recognition",
  2: "recognition",
  3: "full choice",
  4: "challenge",
  5: "recall",
};

export function QuestionPlayer({ queue, timeLimitMs, onComplete }: Props) {
  const recordAnswer = useAppStore((s) => s.recordAnswer);
  const progressMap = useAppStore((s) => s.progress);
  const reduceMotion = useReducedMotion();

  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<string[]>([]);
  const [wasCorrect, setWasCorrect] = useState(false);
  const [xpGained, setXpGained] = useState(0);
  const [levelUp, setLevelUp] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(timeLimitMs ? Math.floor(timeLimitMs / 1000) : null);
  const resultsRef = useRef<PlayerResult[]>([]);
  const startedAt = useRef<number | null>(null);
  const doneRef = useRef(false);
  const pendingAdvance = useRef(false);

  // The session clock starts at first paint, not at module load.
  useEffect(() => {
    startedAt.current ??= Date.now();
  }, []);

  const question = queue[index];
  // Box is captured when the question is shown, so answering doesn't reshuffle the format.
  const box = useMemo<Box>(
    () => (progressMap[question?.id ?? ""]?.box ?? 1) as Box,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [question?.id],
  );
  const format = useMemo<QuestionFormat>(
    () => formatFor(question, box, allQuestions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [question?.id, box],
  );
  const [phase, setPhase] = useState<Phase>(() => (format.kind === "recall" ? "think" : "answer"));

  useEffect(() => {
    if (!timeLimitMs) return;
    const t = setInterval(() => {
      const started = (startedAt.current ??= Date.now());
      setSecondsLeft(Math.max(0, Math.ceil((started + timeLimitMs - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(t);
  }, [timeLimitMs]);

  const finish = useCallback(
    (timedOut: boolean) => {
      if (doneRef.current) return;
      doneRef.current = true;
      onComplete(resultsRef.current, { timedOut });
    },
    [onComplete],
  );

  const advance = useCallback(() => {
    const timeUp = timeLimitMs !== undefined && Date.now() - (startedAt.current ?? Date.now()) >= timeLimitMs;
    if (index + 1 >= queue.length || timeUp) {
      finish(timeUp && index + 1 < queue.length);
      return;
    }
    const nextQ = queue[index + 1];
    const nextBox = (progressMap[nextQ.id]?.box ?? 1) as Box;
    setIndex(index + 1);
    setSelection([]);
    setXpGained(0);
    setPhase(formatFor(nextQ, nextBox, allQuestions).kind === "recall" ? "think" : "answer");
  }, [index, queue, timeLimitMs, finish, progressMap]);

  const commit = useCallback(
    (correct: boolean, thenAdvance = false) => {
      const o = recordAnswer(question.id, correct);
      resultsRef.current.push({
        questionId: question.id,
        correct,
        xpGained: o.xpGained,
        promoted: o.promoted,
        newlyMastered: o.newlyMastered,
        box,
      });
      setWasCorrect(correct);
      setXpGained(o.xpGained);
      if (o.levelUp) setLevelUp(o.levelUp);
      if (thenAdvance) {
        // recall: everything was already on screen — move straight on
        // (after the level-up overlay, if one just fired)
        if (o.levelUp) pendingAdvance.current = true;
        else setTimeout(advance, 0);
      } else {
        setPhase("reveal");
      }
    },
    [question, recordAnswer, box, advance],
  );

  const submit = useCallback(() => {
    if (phase !== "answer" || selection.length === 0) return;
    const correct =
      format.kind === "reverse" ? selection[0] === question.id : gradeAnswer(question.correct, selection);
    commit(correct);
  }, [phase, selection, format.kind, question, commit]);

  const toggle = useCallback(
    (value: string) => {
      if (phase !== "answer") return;
      const multi = format.kind !== "reverse" && question.selectType === "multi";
      setSelection((sel) =>
        multi ? (sel.includes(value) ? sel.filter((v) => v !== value) : [...sel, value]) : [value],
      );
    },
    [phase, format.kind, question.selectType],
  );

  const selfGrade = useCallback(
    (knewIt: boolean) => {
      if (phase !== "selfcheck") return;
      commit(knewIt, true);
    },
    [phase, commit],
  );

  // Full keyboard play: 1-8 select, Enter submits, Space reveals/advances.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (levelUp) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (phase === "answer" && e.key >= "1" && e.key <= "8") {
        const values =
          format.kind === "reverse"
            ? (format.reverseChoices ?? []).map((c) => c.id)
            : format.options.map((o) => o.letter);
        const i = Number(e.key) - 1;
        if (i < values.length) {
          e.preventDefault();
          toggle(values[i]);
        }
      } else if (phase === "answer" && e.key === "Enter") {
        e.preventDefault();
        submit();
      } else if (phase === "think" && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setPhase("selfcheck");
      } else if (phase === "selfcheck" && (e.key === "1" || e.key === "2")) {
        e.preventDefault();
        selfGrade(e.key === "1");
      } else if (phase === "reveal" && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, format, toggle, submit, advance, selfGrade, levelUp]);

  if (!question) return null;

  const displayText = stripChooseHint(question.text);
  const isMulti = question.selectType === "multi" && format.kind !== "reverse";
  const isChoice = format.kind === "recognition" || format.kind === "full" || format.kind === "hidden-count";

  return (
    <div className="relative mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between font-util text-xs text-ink-soft">
        <span>
          {index + 1} / {queue.length} · {BOX_LABEL[box]}
        </span>
        {secondsLeft !== null && (
          <span aria-label={`Time left: ${Math.floor(secondsLeft / 60)} minutes ${secondsLeft % 60} seconds`}>
            {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
          </span>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.section
          key={question.id}
          initial={reduceMotion ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, x: -24 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="rounded-xl border border-line bg-card p-5 shadow-card"
        >
          {/* ------- question body ------- */}
          {format.kind === "reverse" ? (
            <>
              <p className="font-util text-xs uppercase tracking-wide text-ink-soft">This is the correct answer</p>
              <blockquote className="mt-2 rounded-lg border-l-4 border-marker bg-marker-pale p-3 text-[15px] leading-snug">
                {question.options
                  .filter((o) => question.correct.includes(o.letter))
                  .map((o) => o.text)
                  .join(" — ")}
              </blockquote>
              <h2 className="mt-4 font-display text-lg font-semibold leading-snug">Which question does it answer?</h2>
              <ol className="mt-4 space-y-2">
                {(format.reverseChoices ?? []).map((c, i) => (
                  <OptionRow
                    key={c.id}
                    index={i}
                    text={c.text}
                    selected={selection.includes(c.id)}
                    interactive={phase === "answer"}
                    verdict={
                      phase === "reveal"
                        ? c.id === question.id
                          ? selection.includes(c.id)
                            ? "correct-chosen"
                            : "missed"
                          : selection.includes(c.id)
                            ? "wrong-chosen"
                            : "neutral"
                        : "neutral"
                    }
                    answeredWrong={phase === "reveal" && !wasCorrect}
                    multi={false}
                    onToggle={() => toggle(c.id)}
                  />
                ))}
              </ol>
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-semibold leading-snug">{displayText}</h2>
              {isMulti && (
                <p className="mt-1.5 font-util text-xs text-ink-soft">
                  {format.showCount
                    ? `Pick ${question.correct.length}`
                    : "Pick every answer that applies — the count is on you"}
                </p>
              )}
              {isChoice && (
                <ol className="mt-4 space-y-2">
                  {format.options.map((o, i) => (
                    <OptionRow
                      key={o.letter}
                      index={i}
                      text={o.text}
                      selected={selection.includes(o.letter)}
                      interactive={phase === "answer"}
                      verdict={phase === "reveal" ? optionVerdict(o.letter, question.correct, selection) : "neutral"}
                      answeredWrong={phase === "reveal" && !wasCorrect}
                      multi={isMulti}
                      onToggle={() => toggle(o.letter)}
                    />
                  ))}
                </ol>
              )}
              {format.kind === "recall" && phase === "think" && (
                <p className="mt-3 text-sm text-ink-soft">
                  Say the answer out loud — including <em>why</em> the wrong options are wrong. Then check yourself.
                </p>
              )}
              {format.kind === "recall" && phase === "selfcheck" && (
                <div className="mt-4 space-y-3">
                  <div className="rounded-lg border-l-4 border-confirm bg-confirm-pale p-3">
                    <p className="font-util text-xs uppercase tracking-wide text-ink-soft">Answer</p>
                    <ul className="mt-1 space-y-1 text-[15px] leading-snug">
                      {question.options
                        .filter((o) => question.correct.includes(o.letter))
                        .map((o) => (
                          <li key={o.letter}>
                            <span className="font-semibold">{o.letter}.</span> {o.text}
                          </li>
                        ))}
                    </ul>
                  </div>
                  {question.explanation && (
                    <details open className="rounded-lg bg-board p-3 text-sm leading-relaxed text-ink-soft">
                      <summary className="cursor-pointer font-semibold text-ink">Why</summary>
                      <p className="mt-1 whitespace-pre-line">{question.explanation}</p>
                    </details>
                  )}
                  {question.reviewFlag && (
                    <StickyNote alignment={question.guideAlignment} reason={question.reviewFlag} />
                  )}
                </div>
              )}
            </>
          )}

          {/* ------- actions ------- */}
          {phase === "answer" && (
            <button
              onClick={submit}
              disabled={selection.length === 0}
              className="mt-5 w-full rounded-lg bg-primary px-4 py-3 font-display font-semibold text-on-primary shadow-card transition enabled:hover:bg-primary/90 enabled:active:scale-[0.99] disabled:opacity-40"
            >
              Check
            </button>
          )}
          {phase === "think" && (
            <button
              onClick={() => setPhase("selfcheck")}
              className="mt-5 w-full rounded-lg bg-primary px-4 py-3 font-display font-semibold text-on-primary shadow-card"
            >
              Show the answer
            </button>
          )}
          {phase === "selfcheck" && (
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                onClick={() => selfGrade(true)}
                className="rounded-lg bg-confirm px-4 py-3 font-display font-semibold text-on-primary shadow-card"
              >
                ✓ I knew it
              </button>
              <button
                onClick={() => selfGrade(false)}
                className="rounded-lg border border-line bg-card px-4 py-3 font-display font-semibold text-ink shadow-card"
              >
                Not yet
              </button>
            </div>
          )}
          {phase === "reveal" && (
            <RevealPanel question={question} wasCorrect={wasCorrect} xpGained={xpGained} onContinue={advance} />
          )}
        </motion.section>
      </AnimatePresence>

      <p className="mt-3 hidden text-center font-util text-[11px] text-ink-faint sm:block">
        1–8 select · Enter checks · Space continues
      </p>

      <LevelUpOverlay
        levelName={levelUp}
        onDone={() => {
          setLevelUp(null);
          if (pendingAdvance.current) {
            pendingAdvance.current = false;
            advance();
          }
        }}
      />
    </div>
  );
}

function OptionRow({
  index,
  text,
  selected,
  interactive,
  verdict,
  answeredWrong,
  multi,
  onToggle,
}: {
  index: number;
  text: string;
  selected: boolean;
  interactive: boolean;
  verdict: OptionVerdict;
  answeredWrong: boolean;
  multi: boolean;
  onToggle: () => void;
}) {
  // Reveal styling per the brief: dim the correctly-chosen, highlight the
  // missed one in the accent, pulse the incorrectly selected. Icons always
  // accompany color.
  let cls = "border-line bg-card";
  let icon: string | null = null;
  if (verdict === "correct-chosen") {
    cls = answeredWrong ? "border-confirm bg-confirm-pale opacity-60" : "border-confirm bg-confirm-pale";
    icon = "✓";
  } else if (verdict === "missed") {
    cls = "border-sticky-deep bg-sticky-pale";
    icon = "→";
  } else if (verdict === "wrong-chosen") {
    cls = "border-flag bg-flag-pale animate-pulse-wrong";
    icon = "✗";
  } else if (selected && interactive) {
    cls = "border-marker bg-marker-pale";
  }

  return (
    <li>
      <button
        onClick={onToggle}
        disabled={!interactive}
        role={multi ? "checkbox" : "radio"}
        aria-checked={selected}
        className={`flex w-full items-start gap-3 rounded-lg border-2 px-3 py-2.5 text-left text-[15px] leading-snug transition-colors ${cls} ${interactive ? "cursor-pointer hover:border-marker-soft" : ""}`}
      >
        <span
          aria-hidden
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center font-util text-[11px] font-semibold ${
            multi ? "rounded" : "rounded-full"
          } ${selected || icon ? "bg-primary text-on-primary" : "border border-ink-faint text-ink-soft"}`}
        >
          {icon ?? index + 1}
        </span>
        <span>{text}</span>
      </button>
    </li>
  );
}

function RevealPanel({
  question,
  wasCorrect,
  xpGained,
  onContinue,
}: {
  question: Question;
  wasCorrect: boolean;
  xpGained: number;
  onContinue: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="mt-5 space-y-3">
      <motion.div
        initial={reduceMotion ? false : { scale: 1.35, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 22 }}
        className={`flex items-center justify-between rounded-lg px-3 py-2 font-display font-bold ${
          wasCorrect ? "bg-confirm text-on-primary" : "bg-flag text-on-primary"
        }`}
        role="status"
      >
        <span>{wasCorrect ? "✓ Correct" : "✗ Not quite"}</span>
        {xpGained > 0 && <span className="font-util text-sm font-semibold">+{xpGained} XP</span>}
      </motion.div>

      {question.explanation && (
        <div className="rounded-lg bg-board p-3 text-sm leading-relaxed">
          <p className="font-semibold">Why</p>
          <p className="mt-1 whitespace-pre-line text-ink-soft">{question.explanation}</p>
        </div>
      )}

      {question.reviewFlag && <StickyNote alignment={question.guideAlignment} reason={question.reviewFlag} />}

      <button
        onClick={onContinue}
        className="w-full rounded-lg bg-primary px-4 py-3 font-display font-semibold text-on-primary shadow-card transition hover:bg-primary/90 active:scale-[0.99]"
      >
        Continue
      </button>
    </div>
  );
}
