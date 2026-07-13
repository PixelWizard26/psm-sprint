// Recall engine — two separate signals working together:
//
//   1. MASTERY LEVEL — a discrete streak counter (0/1/2), matching how
//      Quizlet's classic Learn mode and Knowt's mastery bar surface to the
//      user: answer correctly twice in a row (from scratch) and it's
//      mastered. Miss it once and the level drops by one step — a real
//      setback, but not obliterated back to square one. This drives the
//      "mastered" badge, the mastery donut, and the redemption-badge logic.
//
//   2. STABILITY — a continuous forgetting-curve estimate (same family as
//      Anki's FSRS scheduler) used purely to decide WHEN a question should
//      resurface across days/sessions, independent of whether it's currently
//      "mastered." A mastered item can still come back up for review once its
//      predicted recall probability drops.
//
// This is "adaptive spaced repetition," not any vendor's production algorithm:
// the level system reproduces the user-visible behavior of that class of app,
// and the stability signal borrows the forgetting-curve idea, tuned from
// spacing-effect research rather than real usage data.

import type { MasteryState, QuestionProgress } from "./types";

export const DAY_MS = 24 * 60 * 60 * 1000;

// --- Mastery level (discrete, streak-based) ---------------------------

/** Level needed to count as mastered — this many consecutive correct answers from scratch. */
export const MASTERY_LEVEL = 2;

// --- Stability (continuous, for scheduling only) -----------------------

/** Stability of a brand-new item, in days — recall decays fast until it's been tested. */
export const INITIAL_STABILITY = 0.5;
/** Floor so a lapsed item still shows up again soon, not instantly every session. */
export const MIN_STABILITY = 0.3;
/** How much a successful, effortful recall grows stability. Higher = faster mastery, less rehearsal. */
export const GROWTH_RATE = 1.6;
/** Multiplier applied to stability on a wrong answer — a real setback, not a soft nudge. */
export const LAPSE_PENALTY = 0.3;
/** Below this recall probability, an item is "urgent" (due) regardless of anything else. */
export const URGENT_THRESHOLD = 0.7;

export function newProgress(): QuestionProgress {
  return {
    level: 0,
    stability: INITIAL_STABILITY,
    lastReviewedAt: null,
    attempts: 0,
    correct: 0,
    everWrong: false,
    firstTryCorrect: null,
    masteredAt: null,
    masteredAfterFailure: false,
  };
}

export function isoDate(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * Estimated probability of correct recall right now, given time since the last
 * review and the item's stability. Never-reviewed items return 0 (they're not
 * "forgotten", they're unknown — session building treats new vs. low-recall
 * separately). Scheduling signal only; no bearing on the mastery level.
 */
export function recallProbability(p: QuestionProgress | undefined, now: number): number {
  if (!p || p.lastReviewedAt === null) return 0;
  const elapsedDays = (now - p.lastReviewedAt) / DAY_MS;
  return Math.exp(-elapsedDays / p.stability);
}

export interface RecallResult {
  next: QuestionProgress;
  newlyMastered: boolean;
  /** true if this recall happened while probability had decayed below ~50% — a genuinely effortful retrieval */
  effortfulRecall: boolean;
}

/**
 * Apply one answer.
 *
 * Mastery level: +1 on correct (capped at MASTERY_LEVEL), -1 on wrong (floored
 * at 0) — a miss costs one step, it doesn't wipe out prior progress. masteredAt
 * is set the moment level first reaches MASTERY_LEVEL and cleared the moment a
 * wrong answer knocks it below — it has to be re-earned with a fresh streak.
 *
 * Stability: separate axis, only used for scheduling. A wrong answer cuts
 * stability hard even though the level only drops one step.
 */
export function applyAnswer(prev: QuestionProgress, wasCorrect: boolean, now: number): RecallResult {
  const today = isoDate(now);
  const attempts = prev.attempts + 1;
  const firstTryCorrect = prev.firstTryCorrect === null ? wasCorrect : prev.firstTryCorrect;
  const rBefore = recallProbability(prev, now);
  const wasMastered = prev.level >= MASTERY_LEVEL;

  if (!wasCorrect) {
    const level = Math.max(0, prev.level - 1);
    return {
      next: {
        ...prev,
        level,
        stability: Math.max(MIN_STABILITY, prev.stability * LAPSE_PENALTY),
        lastReviewedAt: now,
        attempts,
        firstTryCorrect,
        everWrong: true,
        masteredAt: level >= MASTERY_LEVEL ? prev.masteredAt : null,
      },
      newlyMastered: false,
      effortfulRecall: false,
    };
  }

  const level = Math.min(MASTERY_LEVEL, prev.level + 1);
  const newlyMastered = !wasMastered && level >= MASTERY_LEVEL;
  const effortfulRecall = prev.lastReviewedAt !== null && rBefore < 0.5;
  // First-ever review: no rBefore signal yet, seed stability normally.
  const growth = prev.lastReviewedAt === null ? 1 : GROWTH_RATE * (1 - rBefore) + 0.15;
  const stability = prev.stability * (1 + growth);

  return {
    next: {
      ...prev,
      level,
      stability,
      lastReviewedAt: now,
      attempts,
      correct: prev.correct + 1,
      firstTryCorrect,
      masteredAt: newlyMastered ? today : prev.masteredAt,
      masteredAfterFailure: newlyMastered ? prev.everWrong : prev.masteredAfterFailure,
    },
    newlyMastered,
    effortfulRecall,
  };
}

export function masteryState(p: QuestionProgress | undefined): MasteryState {
  if (!p || p.attempts === 0) return "new";
  if (p.level >= MASTERY_LEVEL) return "mastered";
  if (p.level === 1) return "familiar";
  return "learning";
}

/**
 * An item is "due" once its recall probability has decayed below the urgent
 * threshold — independent of mastery level. A mastered item can still come
 * back due for review; mastery is not a permanent exemption.
 */
export function isDue(p: QuestionProgress | undefined, now: number): boolean {
  if (!p || p.attempts === 0) return false;
  return recallProbability(p, now) < URGENT_THRESHOLD;
}
