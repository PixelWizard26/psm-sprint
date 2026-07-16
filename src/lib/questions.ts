import nearDupPairs from "../../data/near_duplicates.json";
import raw from "../../data/questions.json";
import type { Question } from "./types";

export const questions = raw as Question[];

export const questionById = new Map(questions.map((q) => [q.id, q]));

/** Symmetric map of question id -> ids of its near-duplicates (from the parser). */
export const nearDuplicateIds: Map<string, Set<string>> = (() => {
  const m = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (!m.has(a)) m.set(a, new Set());
    m.get(a)!.add(b);
  };
  for (const { a, b } of nearDupPairs as Array<{ a: string; b: string }>) {
    link(a, b);
    link(b, a);
  }
  return m;
})();

/** Fixed taxonomy order, from the 2020 Guide's own structure. */
export const TOPICS = [
  "Scrum Theory & Empiricism",
  "Scrum Values",
  "Scrum Team & Accountabilities",
  "Sprint",
  "Sprint Planning",
  "Daily Scrum",
  "Sprint Review",
  "Sprint Retrospective",
  "Product Backlog",
  "Sprint Backlog",
  "Increment",
  "Definition of Done",
  "Product Goal",
  "Scaling & Misc",
] as const;

/** Topics that actually have questions, in taxonomy order. */
export const activeTopics = TOPICS.filter((t) => questions.some((q) => q.topic === t));
