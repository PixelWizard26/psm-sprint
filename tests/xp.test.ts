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
  it("uses Scrum vocabulary and keeps Observer through Professional as the first rungs", () => {
    // The original six ranks stay put so nobody is renamed or demoted when the
    // ladder is extended above them.
    expect(LEVELS.slice(0, 6).map((l) => l.name)).toEqual([
      "Observer",
      "Team Member",
      "Facilitator",
      "Coach",
      "Scrum Master",
      "Professional",
    ]);
  });

  it("climbs well beyond Professional so there is always a next rank", () => {
    expect(LEVELS.length).toBeGreaterThan(6);
    expect(LEVELS[LEVELS.length - 1].name).toBe("Luminary");
    // top rung sits near full mastery of the 252-question bank
    expect(LEVELS[LEVELS.length - 1].xp).toBeGreaterThan(30000);
  });

  it("every level carries an emblem-ready tagline", () => {
    for (const l of LEVELS) expect(l.tagline.length).toBeGreaterThan(0);
  });

  it("is a rising curve, not linear", () => {
    const gaps = LEVELS.slice(1).map((l, i) => l.xp - LEVELS[i].xp);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it("resolves the right level and progress", () => {
    expect(levelForXp(0).name).toBe("Observer");
    expect(levelForXp(299).name).toBe("Observer");
    expect(levelForXp(300).name).toBe("Team Member");
    expect(levelForXp(7500).name).toBe("Professional");
    expect(levelForXp(12000).name).toBe("Practitioner");
    expect(levelForXp(999999).name).toBe("Luminary");
    expect(levelForXp(999999).progress).toBe(1);
  });
});
