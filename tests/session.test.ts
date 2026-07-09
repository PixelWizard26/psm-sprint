import { describe, expect, it } from "vitest";
import { DAY_MS, newProgress } from "@/lib/leitner";
import { questions } from "@/lib/questions";
import { buildSession, type ProgressMap, weakTopics } from "@/lib/session";
import type { QuestionProgress } from "@/lib/types";

const NOW = Date.parse("2026-07-09T12:00:00Z");

function attempted(over: Partial<QuestionProgress>): QuestionProgress {
  return { ...newProgress(), attempts: 1, correct: 1, box: 2, dueAt: NOW + DAY_MS, ...over };
}

describe("session builder", () => {
  it("serves 10 new questions to a fresh learner", () => {
    const s = buildSession(questions, {}, NOW);
    expect(s).toHaveLength(10);
    expect(new Set(s.map((q) => q.id)).size).toBe(10);
  });

  it("puts due reviews first, capped at 6, most overdue first", () => {
    const progress: ProgressMap = {};
    for (let i = 0; i < 8; i++) {
      progress[questions[i].id] = attempted({ dueAt: NOW - (8 - i) * DAY_MS });
    }
    const s = buildSession(questions, progress, NOW);
    const dueChosen = s.filter((q) => progress[q.id]);
    expect(dueChosen.length).toBeGreaterThanOrEqual(6);
    expect(s[0].id).toBe(questions[0].id); // most overdue leads
  });

  it("mixes in up to 2 questions from the weakest topic", () => {
    const progress: ProgressMap = {};
    // one topic answered badly (not due), everything else untouched
    const weak = questions.filter((q) => q.topic === "Daily Scrum").slice(0, 5);
    for (const q of weak) {
      progress[q.id] = attempted({ attempts: 4, correct: 1, dueAt: NOW + 2 * DAY_MS });
    }
    const s = buildSession(questions, progress, NOW);
    const weakChosen = s.filter((q) => q.topic === "Daily Scrum" && progress[q.id]);
    expect(weakChosen.length).toBe(2);
    // rest are new
    expect(s.filter((q) => !progress[q.id]).length).toBe(8);
  });

  it("fills with extra due reviews when the bank has no new questions left", () => {
    const progress: ProgressMap = {};
    for (const q of questions) progress[q.id] = attempted({ dueAt: NOW - DAY_MS });
    const s = buildSession(questions, progress, NOW);
    expect(s).toHaveLength(10);
  });

  it("identifies weak topics as accuracy below 70%", () => {
    const progress: ProgressMap = {
      [questions[0].id]: attempted({ attempts: 10, correct: 6 }),
    };
    const weak = weakTopics(questions, progress);
    expect(weak.map((t) => t.topic)).toContain(questions[0].topic);
    const progressOk: ProgressMap = {
      [questions[0].id]: attempted({ attempts: 10, correct: 8 }),
    };
    expect(weakTopics(questions, progressOk)).toHaveLength(0);
  });
});
