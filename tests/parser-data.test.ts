import { describe, expect, it } from "vitest";
import { questions, TOPICS } from "@/lib/questions";

// Gate A runs in Python against the same file; this re-asserts the invariants
// the app depends on, so a bad regeneration of questions.json fails CI too.
describe("parsed question bank", () => {
  it("has exactly 252 questions", () => {
    expect(questions).toHaveLength(252);
  });

  it("has 181 single-answer and 71 multi-answer questions", () => {
    expect(questions.filter((q) => q.correct.length === 1)).toHaveLength(181);
    expect(questions.filter((q) => q.correct.length > 1)).toHaveLength(71);
  });

  it("selectType matches the number of correct answers", () => {
    for (const q of questions) {
      expect(q.selectType, q.id).toBe(q.correct.length > 1 ? "multi" : "single");
    }
  });

  it("every correct letter exists among the options", () => {
    for (const q of questions) {
      const letters = new Set(q.options.map((o) => o.letter));
      for (const c of q.correct) expect(letters.has(c), `${q.id} answer ${c}`).toBe(true);
    }
  });

  it("has at least 2 options and 1 correct answer everywhere, none empty", () => {
    for (const q of questions) {
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(2);
      expect(q.correct.length, q.id).toBeGreaterThanOrEqual(1);
      for (const o of q.options) expect(o.text.trim().length, `${q.id} ${o.letter}`).toBeGreaterThan(0);
    }
  });

  it("uses only topics from the fixed taxonomy", () => {
    const allowed = new Set<string>(TOPICS);
    for (const q of questions) expect(allowed.has(q.topic), `${q.id}: ${q.topic}`).toBe(true);
  });

  it("every non-current question carries a reviewFlag reason", () => {
    for (const q of questions) {
      if (q.guideAlignment !== "current") {
        expect(q.reviewFlag, q.id).toBeTruthy();
      }
    }
  });
});
