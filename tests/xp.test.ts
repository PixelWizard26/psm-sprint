import { describe, expect, it } from "vitest";
import { answerXp, LEVELS, levelForXp } from "@/lib/xp";

describe("XP math", () => {
  it("awards 10 per correct answer", () => {
    expect(answerXp({ correct: true, firstTry: false, effortfulRecall: false, newlyMastered: false })).toBe(10);
  });

  it("adds the +5 first-try bonus", () => {
    expect(answerXp({ correct: true, firstTry: true, effortfulRecall: false, newlyMastered: false })).toBe(15);
  });

  it("adds +20 for an effortful recall", () => {
    expect(answerXp({ correct: true, firstTry: false, effortfulRecall: true, newlyMastered: false })).toBe(30);
  });

  it("adds +100 per mastery", () => {
    expect(answerXp({ correct: true, firstTry: false, effortfulRecall: false, newlyMastered: true })).toBe(110);
  });

  it("stacks all bonuses: 10 + 5 + 20 + 100", () => {
    expect(answerXp({ correct: true, firstTry: true, effortfulRecall: true, newlyMastered: true })).toBe(135);
  });

  it("never charges for wrong answers", () => {
    expect(answerXp({ correct: false, firstTry: false, effortfulRecall: false, newlyMastered: false })).toBe(0);
  });
});

describe("levels", () => {
  it("uses Scrum vocabulary, Observer through Professional", () => {
    expect(LEVELS.map((l) => l.name)).toEqual([
      "Observer",
      "Team Member",
      "Facilitator",
      "Coach",
      "Scrum Master",
      "Professional",
    ]);
  });

  it("is a rising curve, not linear", () => {
    const gaps = LEVELS.slice(1).map((l, i) => l.xp - LEVELS[i].xp);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it("resolves the right level and progress", () => {
    expect(levelForXp(0).name).toBe("Observer");
    expect(levelForXp(299).name).toBe("Observer");
    expect(levelForXp(300).name).toBe("Team Member");
    expect(levelForXp(999999).progress).toBe(1);
  });
});
