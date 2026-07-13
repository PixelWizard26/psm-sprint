import { describe, expect, it } from "vitest";
import { questions } from "@/lib/questions";
import { DAY_MS, INITIAL_STABILITY, newProgress } from "@/lib/recall";
import { buildSession, type ProgressMap, weakTopics } from "@/lib/session";
import type { QuestionProgress } from "@/lib/types";

const NOW = Date.parse("2026-07-09T12:00:00Z");

// Default: reviewed just now (fresh, not due). Tests override lastReviewedAt
// to age an item into the "due" band (recall decays below the threshold).
function attempted(over: Partial<QuestionProgress>): QuestionProgress {
  return { ...newProgress(), attempts: 1, correct: 1, level: 1, stability: INITIAL_STABILITY, lastReviewedAt: NOW, ...over };
}

describe("session builder", () => {
  it("serves 10 new questions to a fresh learner", () => {
    const s = buildSession(questions, {}, NOW);
    expect(s).toHaveLength(10);
    expect(new Set(s.map((q) => q.id)).size).toBe(10);
  });

  it("puts due reviews first, capped at 6, most-forgotten first", () => {
    const progress: ProgressMap = {};
    for (let i = 0; i < 8; i++) {
      // older lastReviewedAt = lower recall probability = more urgent
      progress[questions[i].id] = attempted({ lastReviewedAt: NOW - (8 - i) * DAY_MS });
    }
    const s = buildSession(questions, progress, NOW);
    const dueChosen = s.filter((q) => progress[q.id]);
    expect(dueChosen.length).toBeGreaterThanOrEqual(6);
    expect(s[0].id).toBe(questions[0].id); // most likely forgotten leads
  });

  it("mixes in up to 2 questions from the weakest topic", () => {
    const progress: ProgressMap = {};
    // one topic answered badly, but reviewed just now (not due)
    const weak = questions.filter((q) => q.topic === "Daily Scrum").slice(0, 5);
    for (const q of weak) {
      progress[q.id] = attempted({ attempts: 4, correct: 1, lastReviewedAt: NOW });
    }
    const s = buildSession(questions, progress, NOW);
    const weakChosen = s.filter((q) => q.topic === "Daily Scrum" && progress[q.id]);
    expect(weakChosen.length).toBe(2);
    expect(s.filter((q) => !progress[q.id]).length).toBe(8); // rest are new
  });

  it("fills with extra due reviews when the bank has no new questions left", () => {
    const progress: ProgressMap = {};
    for (const q of questions) progress[q.id] = attempted({ lastReviewedAt: NOW - 3 * DAY_MS });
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
