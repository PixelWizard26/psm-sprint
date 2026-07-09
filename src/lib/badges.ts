import type { ProgressMap } from "./session";
import type { Question } from "./types";

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
}

export const BADGES: BadgeDef[] = [
  { id: "empiricist", name: "Empiricist", description: "100% accuracy across every Scrum Theory & Empiricism question" },
  { id: "timeboxer", name: "Timeboxer", description: "Finish a mock exam with more than 5 minutes to spare" },
  { id: "retrospective", name: "Retrospective", description: "Master 10 questions you had previously failed" },
  { id: "definition-of-done", name: "Definition of Done", description: "Master every question in one topic" },
  { id: "guide-aligned", name: "Guide-Aligned", description: "Correctly answer every outdated-terminology question" },
];

export interface BadgeContext {
  questions: Question[];
  progress: ProgressMap;
  /** seconds left when the last mock exam was submitted, null if none */
  lastExamSecondsLeft: number | null;
}

/** Returns ids of all badges whose condition currently holds. */
export function earnedBadges(ctx: BadgeContext): string[] {
  const { questions, progress } = ctx;
  const earned: string[] = [];

  const theory = questions.filter((q) => q.topic === "Scrum Theory & Empiricism");
  if (
    theory.length > 0 &&
    theory.every((q) => {
      const p = progress[q.id];
      return p && p.attempts > 0 && p.correct === p.attempts;
    })
  ) {
    earned.push("empiricist");
  }

  if (ctx.lastExamSecondsLeft !== null && ctx.lastExamSecondsLeft > 5 * 60) {
    earned.push("timeboxer");
  }

  const redemptions = questions.filter((q) => {
    const p = progress[q.id];
    return p?.masteredAt && p.masteredAfterFailure;
  }).length;
  if (redemptions >= 10) earned.push("retrospective");

  const topics = new Set(questions.map((q) => q.topic));
  for (const topic of topics) {
    const inTopic = questions.filter((q) => q.topic === topic);
    if (inTopic.every((q) => progress[q.id]?.masteredAt)) {
      earned.push("definition-of-done");
      break;
    }
  }

  const outdated = questions.filter((q) => q.guideAlignment === "outdated-terminology");
  if (
    outdated.length > 0 &&
    outdated.every((q) => {
      const p = progress[q.id];
      return p && p.correct > 0;
    })
  ) {
    earned.push("guide-aligned");
  }

  return earned;
}
