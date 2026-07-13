import { describe, expect, it } from "vitest";
import {
  applyAnswer,
  DAY_MS,
  INITIAL_STABILITY,
  isDue,
  MASTERY_LEVEL,
  masteryState,
  newProgress,
  recallProbability,
  URGENT_THRESHOLD,
} from "@/lib/recall";
import type { QuestionProgress } from "@/lib/types";

const T0 = Date.parse("2026-07-01T12:00:00Z");

function answer(p: QuestionProgress, correct: boolean, at: number): QuestionProgress {
  return applyAnswer(p, correct, at).next;
}

describe("mastery level (discrete streak)", () => {
  it("starts new and rises one level per correct answer", () => {
    let p = newProgress();
    expect(masteryState(p)).toBe("new");
    p = answer(p, true, T0);
    expect(p.level).toBe(1);
    expect(masteryState(p)).toBe("familiar");
  });

  it("masters after two correct in a row — same session is fine", () => {
    const p = newProgress();
    const r1 = applyAnswer(p, true, T0);
    expect(r1.newlyMastered).toBe(false);
    const r2 = applyAnswer(r1.next, true, T0 + 60_000); // a minute later, same session
    expect(r2.newlyMastered).toBe(true);
    expect(r2.next.level).toBe(MASTERY_LEVEL);
    expect(masteryState(r2.next)).toBe("mastered");
    expect(r2.next.masteredAt).not.toBeNull();
  });

  it("a wrong answer drops one level (not to zero) and clears mastery", () => {
    let p = newProgress();
    p = answer(p, true, T0);
    p = answer(p, true, T0 + 60_000); // mastered, level 2
    expect(p.level).toBe(2);
    const { next } = applyAnswer(p, false, T0 + DAY_MS);
    expect(next.level).toBe(1); // one step, not obliterated
    expect(next.masteredAt).toBeNull(); // mastery lost, must be re-earned
    expect(masteryState(next)).toBe("familiar");
    expect(next.everWrong).toBe(true);
  });

  it("floors the level at 0 and caps it at MASTERY_LEVEL", () => {
    let p = newProgress();
    p = answer(p, false, T0); // already 0, stays 0
    expect(p.level).toBe(0);
    for (let i = 0; i < 5; i++) p = answer(p, true, T0 + i * DAY_MS);
    expect(p.level).toBe(MASTERY_LEVEL);
  });

  it("records mastery-after-failure for the Retrospective badge", () => {
    let p = newProgress();
    p = answer(p, false, T0); // fail first
    p = answer(p, true, T0 + DAY_MS);
    const r = applyAnswer(p, true, T0 + 2 * DAY_MS);
    expect(r.newlyMastered).toBe(true);
    expect(r.next.masteredAfterFailure).toBe(true);
  });

  it("tracks first-try correctness permanently", () => {
    expect(answer(newProgress(), true, T0).firstTryCorrect).toBe(true);
    let p = answer(newProgress(), false, T0);
    p = answer(p, true, T0 + DAY_MS);
    expect(p.firstTryCorrect).toBe(false);
  });
});

describe("stability & scheduling (forgetting curve)", () => {
  it("a never-reviewed item has recall probability 0 and is not 'due'", () => {
    const p = newProgress();
    expect(recallProbability(p, T0)).toBe(0);
    expect(isDue(p, T0)).toBe(false); // new, not due — session building handles new separately
  });

  it("recall probability decays with elapsed time since review", () => {
    const p = answer(newProgress(), true, T0);
    const rNow = recallProbability(p, T0);
    const rLater = recallProbability(p, T0 + 3 * DAY_MS);
    expect(rNow).toBeGreaterThan(rLater);
    expect(rLater).toBeLessThan(1);
  });

  it("becomes due once recall probability decays below the urgent threshold", () => {
    const p = answer(newProgress(), true, T0);
    expect(isDue(p, T0)).toBe(false); // just reviewed
    // far enough out that recall has decayed past the threshold
    let t = T0;
    while (recallProbability(p, t) >= URGENT_THRESHOLD) t += DAY_MS;
    expect(isDue(p, t)).toBe(true);
  });

  it("a correct answer grows stability; a wrong answer cuts it hard", () => {
    const p = answer(newProgress(), true, T0);
    expect(p.stability).toBeGreaterThan(INITIAL_STABILITY);
    const wrong = applyAnswer(p, false, T0 + DAY_MS).next;
    expect(wrong.stability).toBeLessThan(p.stability);
  });

  it("flags an effortful recall only when the item had decayed below ~50%", () => {
    const p = answer(newProgress(), true, T0); // stability ~1 day
    // answered again while still fresh — not effortful
    expect(applyAnswer(p, true, T0 + 60_000).effortfulRecall).toBe(false);
    // answered again after it decayed below 50% — effortful
    let t = T0;
    while (recallProbability(p, t) >= 0.5) t += DAY_MS / 4;
    expect(applyAnswer(p, true, t).effortfulRecall).toBe(true);
  });
});
