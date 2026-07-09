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

export type Box = 1 | 2 | 3 | 4 | 5;

export type MasteryState = "new" | "learning" | "familiar" | "mastered";

export interface QuestionProgress {
  box: Box;
  attempts: number;
  correct: number;
  /** epoch ms when this question is next due for review */
  dueAt: number;
  /** ISO dates (YYYY-MM-DD) of distinct days answered correctly while in box 5 */
  box5CorrectDates: string[];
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
  promoted: boolean;
  newlyMastered: boolean;
  firstTry: boolean;
  xpGained: number;
}
