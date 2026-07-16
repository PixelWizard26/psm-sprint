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

/**
 * Levels named from Scrum's own vocabulary; thresholds are a rising curve, not
 * linear. The ladder runs from first-day Observer all the way to Luminary — the
 * upper rungs sit near full mastery of the 252-question bank, so there's always
 * a next rank to climb toward. Each level carries a one-line tagline for the
 * ladder card and pairs with an emblem in components/LevelBadge.
 */
export const LEVELS = [
  { name: "Observer", xp: 0, tagline: "Watching the board take shape." },
  { name: "Team Member", xp: 300, tagline: "In the Sprint and pulling work." },
  { name: "Facilitator", xp: 900, tagline: "Keeping the conversation moving." },
  { name: "Coach", xp: 2000, tagline: "Growing the people around you." },
  { name: "Scrum Master", xp: 4000, tagline: "Guarding the team and the framework." },
  { name: "Professional", xp: 7500, tagline: "Fluent in the Guide, exam in reach." },
  { name: "Practitioner", xp: 11500, tagline: "Theory turned into instinct." },
  { name: "Mentor", xp: 16500, tagline: "Teaching is the deepest revision." },
  { name: "Steward", xp: 22500, tagline: "Trusted with the whole framework." },
  { name: "Trainer", xp: 29500, tagline: "You could teach this course." },
  { name: "Luminary", xp: 37500, tagline: "The bank holds nothing you fear." },
] as const;

export interface LevelInfo {
  index: number;
  name: string;
  tagline: string;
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
  return { index, name: LEVELS[index].name, tagline: LEVELS[index].tagline, floor, ceiling, progress };
}
