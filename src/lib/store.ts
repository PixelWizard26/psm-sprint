"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { earnedBadges } from "./badges";
import { applyAnswer, isoDate, newProgress } from "./leitner";
import { questions } from "./questions";
import { initialStreak, recordStudyDay } from "./streak";
import type { AnswerEvents, QuestionProgress, StreakState } from "./types";
import { answerXp, levelForXp } from "./xp";

export interface MockExamRecord {
  date: string;
  total: number;
  correct: number;
  passed: boolean;
  secondsLeft: number;
  perTopic: Record<string, { total: number; correct: number }>;
}

export interface AnswerOutcome extends AnswerEvents {
  /** name of the level just reached, or null */
  levelUp: string | null;
  newBadges: string[];
}

interface PersistedState {
  progress: Record<string, QuestionProgress>;
  xp: number;
  streak: StreakState;
  badges: Record<string, string>;
  examDate: string | null;
  mockExams: MockExamRecord[];
}

interface AppState extends PersistedState {
  hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
  recordAnswer: (questionId: string, wasCorrect: boolean, now?: number) => AnswerOutcome;
  recordMockExam: (record: MockExamRecord) => string[];
  setExamDate: (date: string | null) => void;
  exportState: () => string;
  importState: (json: string) => { ok: boolean; error?: string };
  resetAll: () => void;
}

const EXPORT_VERSION = 1;

function initialPersisted(): PersistedState {
  return { progress: {}, xp: 0, streak: initialStreak(), badges: {}, examDate: null, mockExams: [] };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialPersisted(),
      hasHydrated: false,
      setHasHydrated: (v) => set({ hasHydrated: v }),

      recordAnswer: (questionId, wasCorrect, now = Date.now()) => {
        const state = get();
        const prev = state.progress[questionId] ?? newProgress();
        const { next, promoted, newlyMastered } = applyAnswer(prev, wasCorrect, now);
        const firstTry = prev.attempts === 0 && wasCorrect;
        const xpGained = answerXp({ correct: wasCorrect, firstTry, promoted: wasCorrect && promoted, newlyMastered });

        const beforeLevel = levelForXp(state.xp);
        const xp = state.xp + xpGained;
        const afterLevel = levelForXp(xp);
        const levelUp = afterLevel.index > beforeLevel.index ? afterLevel.name : null;

        const progress = { ...state.progress, [questionId]: next };
        const streak = recordStudyDay(state.streak, isoDate(now));

        const nowEarned = earnedBadges({ questions, progress, lastExamSecondsLeft: null });
        const badges = { ...state.badges };
        const newBadges: string[] = [];
        for (const id of nowEarned) {
          if (!badges[id]) {
            badges[id] = new Date(now).toISOString();
            newBadges.push(id);
          }
        }

        set({ progress, xp, streak, badges });
        return { correct: wasCorrect, promoted: wasCorrect && promoted, newlyMastered, firstTry, xpGained, levelUp, newBadges };
      },

      recordMockExam: (record) => {
        const state = get();
        const mockExams = [...state.mockExams, record];
        const nowEarned = earnedBadges({
          questions,
          progress: state.progress,
          lastExamSecondsLeft: record.secondsLeft,
        });
        const badges = { ...state.badges };
        const newBadges: string[] = [];
        for (const id of nowEarned) {
          if (!badges[id]) {
            badges[id] = new Date().toISOString();
            newBadges.push(id);
          }
        }
        set({ mockExams, badges });
        return newBadges;
      },

      setExamDate: (examDate) => set({ examDate }),

      exportState: () => {
        const { progress, xp, streak, badges, examDate, mockExams } = get();
        return JSON.stringify({ version: EXPORT_VERSION, exportedAt: new Date().toISOString(), progress, xp, streak, badges, examDate, mockExams }, null, 2);
      },

      importState: (json) => {
        try {
          const data = JSON.parse(json);
          if (typeof data !== "object" || data === null) return { ok: false, error: "That file isn't a Sprint export." };
          if (data.version !== EXPORT_VERSION) return { ok: false, error: `Unsupported export version (${data.version}). Expected ${EXPORT_VERSION}.` };
          if (typeof data.xp !== "number" || typeof data.progress !== "object") {
            return { ok: false, error: "The file is missing progress data. Pick a file created by Export progress." };
          }
          set({
            progress: data.progress ?? {},
            xp: data.xp ?? 0,
            streak: data.streak ?? initialStreak(),
            badges: data.badges ?? {},
            examDate: data.examDate ?? null,
            mockExams: data.mockExams ?? [],
          });
          return { ok: true };
        } catch {
          return { ok: false, error: "Couldn't read that file as JSON. Pick a file created by Export progress." };
        }
      },

      resetAll: () => set(initialPersisted()),
    }),
    {
      name: "psm-sprint-v1",
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
