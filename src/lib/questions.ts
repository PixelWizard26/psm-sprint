import raw from "../../data/questions.json";
import type { Question } from "./types";

export const questions = raw as Question[];

export const questionById = new Map(questions.map((q) => [q.id, q]));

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
