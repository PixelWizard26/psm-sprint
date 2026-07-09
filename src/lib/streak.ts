import type { StreakState } from "./types";

export const MAX_FREEZES = 2;

export function initialStreak(): StreakState {
  return { lastStudyDay: null, streak: 0, freezes: MAX_FREEZES, sprints: 0 };
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

/**
 * Record a study day (any answered question counts). Missed days are bridged
 * by banked freezes, consumed automatically — never a guilt screen. Each study
 * day tops the bank back up to 2. Every 5 consecutive study days completes a
 * Sprint.
 */
export function recordStudyDay(state: StreakState, today: string): StreakState {
  if (state.lastStudyDay === today) return state;

  let streak: number;
  let freezes = state.freezes;

  if (state.lastStudyDay === null) {
    streak = 1;
  } else {
    const gap = daysBetween(state.lastStudyDay, today);
    if (gap <= 0) return state; // clock weirdness: never punish
    const missed = gap - 1;
    if (missed === 0) {
      streak = state.streak + 1;
    } else if (missed <= freezes) {
      freezes -= missed;
      streak = state.streak + 1;
    } else {
      streak = 1;
    }
  }

  const sprints = state.sprints + (streak > 0 && streak % 5 === 0 ? 1 : 0);
  return { lastStudyDay: today, streak, freezes: Math.min(MAX_FREEZES, freezes + 1), sprints };
}
