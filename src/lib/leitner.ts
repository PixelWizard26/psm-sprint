import type { Box, MasteryState, QuestionProgress } from "./types";

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Days until the next review, per Leitner box. Box 1 = same session.
 * Tuned for exam prep: this schedule lets a well-known question reach
 * "Mastered" in ~3 weeks of correct answers. (A longer 0/1/3/7/21 curve is
 * better for years-out retention but leaves mastery ~8 weeks away, which
 * reads as "nothing is happening" during a real study run.)
 */
export const BOX_INTERVAL_DAYS: Record<Box, number> = { 1: 0, 2: 1, 3: 2, 4: 4, 5: 7 };

export function newProgress(): QuestionProgress {
  return {
    box: 1,
    attempts: 0,
    correct: 0,
    dueAt: 0,
    box5CorrectDates: [],
    masteredAt: null,
    everWrong: false,
    firstTryCorrect: null,
    masteredAfterFailure: false,
  };
}

export function isoDate(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export interface LeitnerResult {
  next: QuestionProgress;
  promoted: boolean;
  newlyMastered: boolean;
}

/**
 * Apply one answer. Correct promotes one box (capped at 5); wrong demotes to
 * box 1 — always. Mastery = correct in box 5 twice on separate days; a wrong
 * answer clears it and it must be re-earned.
 */
export function applyAnswer(prev: QuestionProgress, wasCorrect: boolean, now: number): LeitnerResult {
  const today = isoDate(now);
  const attempts = prev.attempts + 1;
  const firstTryCorrect = prev.firstTryCorrect === null ? wasCorrect : prev.firstTryCorrect;

  if (!wasCorrect) {
    return {
      next: {
        ...prev,
        box: 1,
        attempts,
        firstTryCorrect,
        everWrong: true,
        box5CorrectDates: [],
        masteredAt: null,
        dueAt: now,
      },
      promoted: false,
      newlyMastered: false,
    };
  }

  const promoted = prev.box < 5;
  const box = (promoted ? prev.box + 1 : 5) as Box;

  let box5CorrectDates = prev.box5CorrectDates;
  let masteredAt = prev.masteredAt;
  let newlyMastered = false;
  let masteredAfterFailure = prev.masteredAfterFailure;
  if (prev.box === 5) {
    if (!box5CorrectDates.includes(today)) {
      box5CorrectDates = [...box5CorrectDates, today];
    }
    if (masteredAt === null && box5CorrectDates.length >= 2) {
      masteredAt = today;
      newlyMastered = true;
      masteredAfterFailure = prev.everWrong;
    }
  }

  return {
    next: {
      ...prev,
      box,
      attempts,
      correct: prev.correct + 1,
      firstTryCorrect,
      box5CorrectDates,
      masteredAt,
      masteredAfterFailure,
      dueAt: now + BOX_INTERVAL_DAYS[box] * DAY_MS,
    },
    promoted,
    newlyMastered,
  };
}

export function masteryState(p: QuestionProgress | undefined): MasteryState {
  if (!p || p.attempts === 0) return "new";
  if (p.masteredAt !== null) return "mastered";
  if (p.box <= 2) return "learning";
  return "familiar";
}

export function isDue(p: QuestionProgress | undefined, now: number): boolean {
  return !!p && p.attempts > 0 && p.dueAt <= now;
}
