export const XP_CORRECT = 10;
export const XP_FIRST_TRY_BONUS = 5;
/** Bonus for recalling something you were about to forget (recall probability
 *  below ~50% at test time) — rewards the effortful retrieval the testing
 *  effect says actually builds memory, not just any correct tap. */
export const XP_EFFORTFUL_RECALL = 20;
export const XP_MASTERY = 100;

export interface AnswerXpInput {
  correct: boolean;
  firstTry: boolean;
  effortfulRecall: boolean;
  newlyMastered: boolean;
}

/** Wrong answers cost nothing — this is a place to learn, not to be fined. */
export function answerXp({ correct, firstTry, effortfulRecall, newlyMastered }: AnswerXpInput): number {
  if (!correct) return 0;
  return (
    XP_CORRECT +
    (firstTry ? XP_FIRST_TRY_BONUS : 0) +
    (effortfulRecall ? XP_EFFORTFUL_RECALL : 0) +
    (newlyMastered ? XP_MASTERY : 0)
  );
}

/** Levels named from Scrum's own vocabulary; thresholds are a curve, not linear. */
export const LEVELS = [
  { name: "Observer", xp: 0 },
  { name: "Team Member", xp: 300 },
  { name: "Facilitator", xp: 900 },
  { name: "Coach", xp: 2000 },
  { name: "Scrum Master", xp: 4000 },
  { name: "Professional", xp: 7500 },
] as const;

export interface LevelInfo {
  index: number;
  name: string;
  floor: number;
  /** null at the top level */
  ceiling: number | null;
  /** 0..1 progress toward the next level (1 at the top) */
  progress: number;
}

export function levelForXp(xp: number): LevelInfo {
  let index = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xp) {
      index = i;
      break;
    }
  }
  const floor = LEVELS[index].xp;
  const ceiling = index + 1 < LEVELS.length ? LEVELS[index + 1].xp : null;
  const progress = ceiling === null ? 1 : Math.min(1, (xp - floor) / (ceiling - floor));
  return { index, name: LEVELS[index].name, floor, ceiling, progress };
}
