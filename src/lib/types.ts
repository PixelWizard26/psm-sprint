export type SelectType = "single" | "multi";

export type GuideAlignment = "current" | "outdated-terminology" | "suspect-answer";

export interface Option {
  letter: string;
  text: string;
}

export interface Question {
  id: string;
  number: number;
  text: string;
  options: Option[];
  correct: string[];
  selectType: SelectType;
  explanation: string;
  topic: string;
  guideAlignment: GuideAlignment;
  reviewFlag: string | null;
}

export type MasteryState = "new" | "learning" | "familiar" | "mastered";

export interface QuestionProgress {
  /** discrete mastery streak: 0/1/2, +1 on correct, -1 on wrong. 2 = mastered. */
  level: number;
  /** days until recall probability decays to ~37% (e^-1) — scheduling signal only, independent of level */
  stability: number;
  /** epoch ms of the last time this was answered, null if never */
  lastReviewedAt: number | null;
  attempts: number;
  correct: number;
  /** ISO date mastery was achieved, null if not (or lost again) */
  masteredAt: string | null;
  /** ever answered wrong, at any point */
  everWrong: boolean;
  /** was the very first attempt correct */
  firstTryCorrect: boolean | null;
  /** wrong at least once before the current mastery (for the Retrospective badge) */
  masteredAfterFailure: boolean;
}

export interface StreakState {
  /** ISO date of the last study day */
  lastStudyDay: string | null;
  /** consecutive study days (freezes bridge gaps) */
  streak: number;
  /** banked streak freezes, max 2 */
  freezes: number;
  /** completed Sprints (every 5 consecutive study days) */
  sprints: number;
}

export interface AnswerEvents {
  correct: boolean;
  /** a genuinely effortful retrieval — recall probability had decayed below ~50% at test time */
  effortfulRecall: boolean;
  newlyMastered: boolean;
  firstTry: boolean;
  xpGained: number;
}
