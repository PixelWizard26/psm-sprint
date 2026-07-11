import { describe, expect, it } from "vitest";
import { applyAnswer, BOX_INTERVAL_DAYS, DAY_MS, isDue, masteryState, newProgress } from "@/lib/leitner";
import type { QuestionProgress } from "@/lib/types";

const T0 = Date.parse("2026-07-01T12:00:00Z");

function answerTimes(times: Array<{ correct: boolean; at: number }>): QuestionProgress {
  let p = newProgress();
  for (const { correct, at } of times) p = applyAnswer(p, correct, at).next;
  return p;
}

describe("Leitner promotion and demotion", () => {
  it("promotes one box on a correct answer", () => {
    const { next, promoted } = applyAnswer(newProgress(), true, T0);
    expect(next.box).toBe(2);
    expect(promoted).toBe(true);
  });

  it("demotes to box 1 from any box on a wrong answer — always", () => {
    let p = newProgress();
    for (let i = 0; i < 4; i++) p = applyAnswer(p, true, T0 + i * DAY_MS * 30).next;
    expect(p.box).toBe(5);
    const { next, promoted } = applyAnswer(p, false, T0 + 200 * DAY_MS);
    expect(next.box).toBe(1);
    expect(promoted).toBe(false);
    expect(next.everWrong).toBe(true);
  });

  it("caps at box 5 and schedules the box-5 interval", () => {
    let p = newProgress();
    for (let i = 0; i < 5; i++) p = applyAnswer(p, true, T0 + i * DAY_MS * 30).next;
    expect(p.box).toBe(5);
    expect(p.dueAt).toBe(T0 + 4 * DAY_MS * 30 + BOX_INTERVAL_DAYS[5] * DAY_MS);
  });

  it("uses the exam-tuned interval schedule 0/1/2/4/7 days", () => {
    expect(BOX_INTERVAL_DAYS).toEqual({ 1: 0, 2: 1, 3: 2, 4: 4, 5: 7 });
    const { next } = applyAnswer(newProgress(), true, T0);
    expect(next.dueAt).toBe(T0 + 1 * DAY_MS); // box 2 -> +1 day
  });

  it("box 1 is due again in the same session", () => {
    const { next } = applyAnswer(newProgress(), false, T0);
    expect(isDue(next, T0)).toBe(true);
  });

  it("mastery requires two box-5 corrects on separate days — one lucky day is not mastery", () => {
    // climb to box 5
    let p = newProgress();
    for (let i = 0; i < 4; i++) p = applyAnswer(p, true, T0 + i * DAY_MS).next;
    expect(p.box).toBe(5);

    // first correct in box 5
    const day5 = T0 + 30 * DAY_MS;
    let r = applyAnswer(p, true, day5);
    expect(r.newlyMastered).toBe(false);
    expect(masteryState(r.next)).toBe("familiar");

    // same-day second correct does NOT master
    r = applyAnswer(r.next, true, day5 + 60 * 1000);
    expect(r.newlyMastered).toBe(false);

    // correct on a different day masters it
    r = applyAnswer(r.next, true, day5 + 22 * DAY_MS);
    expect(r.newlyMastered).toBe(true);
    expect(masteryState(r.next)).toBe("mastered");
  });

  it("a wrong answer clears mastery and box-5 history", () => {
    let p = newProgress();
    for (let i = 0; i < 6; i++) p = applyAnswer(p, true, T0 + i * DAY_MS * 25).next;
    expect(p.masteredAt).not.toBeNull();
    const { next } = applyAnswer(p, false, T0 + 300 * DAY_MS);
    expect(next.masteredAt).toBeNull();
    expect(next.box5CorrectDates).toEqual([]);
    expect(masteryState(next)).toBe("learning");
  });

  it("records mastery-after-failure for the Retrospective badge", () => {
    const start = T0;
    let p = applyAnswer(newProgress(), false, start).next; // fail first
    for (let i = 1; i <= 6; i++) p = applyAnswer(p, true, start + i * DAY_MS * 25).next;
    expect(p.masteredAt).not.toBeNull();
    expect(p.masteredAfterFailure).toBe(true);
  });

  it("tracks first-try correctness permanently", () => {
    const wrongFirst = answerTimes([
      { correct: false, at: T0 },
      { correct: true, at: T0 + DAY_MS },
    ]);
    expect(wrongFirst.firstTryCorrect).toBe(false);
    const rightFirst = answerTimes([{ correct: true, at: T0 }]);
    expect(rightFirst.firstTryCorrect).toBe(true);
  });
});
