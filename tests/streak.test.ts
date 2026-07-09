import { describe, expect, it } from "vitest";
import { initialStreak, recordStudyDay } from "@/lib/streak";

describe("streak and freeze consumption", () => {
  it("starts at 1 on the first study day with 2 freezes banked", () => {
    const s = recordStudyDay(initialStreak(), "2026-07-01");
    expect(s).toMatchObject({ streak: 1, freezes: 2, lastStudyDay: "2026-07-01" });
  });

  it("increments on consecutive days and is idempotent within a day", () => {
    let s = recordStudyDay(initialStreak(), "2026-07-01");
    s = recordStudyDay(s, "2026-07-02");
    expect(s.streak).toBe(2);
    s = recordStudyDay(s, "2026-07-02");
    expect(s.streak).toBe(2); // same day counts once
  });

  it("auto-consumes one freeze for a single missed day", () => {
    let s = recordStudyDay(initialStreak(), "2026-07-01");
    s = recordStudyDay(s, "2026-07-03"); // missed the 2nd
    expect(s.streak).toBe(2);
    // one freeze spent, one earned back by studying today
    expect(s.freezes).toBe(2);
  });

  it("auto-consumes two freezes for two missed days", () => {
    let s = recordStudyDay(initialStreak(), "2026-07-01");
    s = recordStudyDay(s, "2026-07-04"); // missed 2nd and 3rd
    expect(s.streak).toBe(2);
    expect(s.freezes).toBe(1); // spent 2, earned 1 back
  });

  it("resets (without going negative or nagging) when the gap exceeds banked freezes", () => {
    let s = recordStudyDay(initialStreak(), "2026-07-01");
    s = recordStudyDay(s, "2026-07-09"); // a week off
    expect(s.streak).toBe(1);
    expect(s.freezes).toBeGreaterThanOrEqual(0);
  });

  it("never banks more than 2 freezes", () => {
    let s = initialStreak();
    for (let d = 1; d <= 9; d++) s = recordStudyDay(s, `2026-07-0${d}`);
    expect(s.freezes).toBe(2);
  });

  it("completes a Sprint every 5 consecutive study days", () => {
    let s = initialStreak();
    for (let d = 1; d <= 5; d++) s = recordStudyDay(s, `2026-07-0${d}`);
    expect(s.sprints).toBe(1);
    for (let d = 6; d <= 9; d++) s = recordStudyDay(s, `2026-07-0${d}`);
    expect(s.sprints).toBe(1);
    s = recordStudyDay(s, "2026-07-10");
    expect(s.sprints).toBe(2);
  });

  it("keeps the sprint count when a freeze bridges the streak", () => {
    let s = initialStreak();
    for (let d = 1; d <= 4; d++) s = recordStudyDay(s, `2026-07-0${d}`);
    s = recordStudyDay(s, "2026-07-06"); // day 5 of the streak, one day missed
    expect(s.streak).toBe(5);
    expect(s.sprints).toBe(1);
  });
});
