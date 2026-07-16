"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { earnedBadges } from "./badges";
import { applyAnswer, INITIAL_STABILITY, isoDate, newProgress } from "./recall";
import { questions } from "./questions";
import { initialStreak, recordStudyDay } from "./streak";
import { canonicalCode, cloudPull, cloudPush, generateSyncCode } from "./sync";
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

interface SyncableData {
  progress: Record<string, QuestionProgress>;
  xp: number;
  streak: StreakState;
  badges: Record<string, string>;
  examDate: string | null;
  mockExams: MockExamRecord[];
}

interface PersistedState extends SyncableData {
  /** secret code identifying this progress in the cloud; null = sync off */
  syncId: string | null;
  /** epoch ms of the last local change — used to resolve which side is newer */
  localUpdatedAt: number;
  /** server timestamp of the last successful push/pull, for display */
  cloudSyncedAt: string | null;
}

export type CloudResult = { ok: boolean; error?: string; applied?: boolean; found?: boolean };

interface AppState extends PersistedState {
  hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
  recordAnswer: (questionId: string, wasCorrect: boolean, now?: number) => AnswerOutcome;
  /** "I was right — count it": re-apply as a correct answer from the pre-answer snapshot. */
  overrideAnswer: (questionId: string, prevSnapshot?: QuestionProgress) => AnswerOutcome;
  recordMockExam: (record: MockExamRecord) => string[];
  setExamDate: (date: string | null) => void;
  exportState: () => string;
  importState: (json: string) => { ok: boolean; error?: string };
  resetAll: () => void;
  // cloud sync
  enableCloudSync: () => string;
  connectCloudSync: (code: string) => Promise<CloudResult>;
  pushCloud: () => Promise<CloudResult>;
  pullCloud: () => Promise<CloudResult>;
  disconnectCloudSync: () => void;
}

// v2 introduced the recall engine (level/stability) in place of Leitner boxes.
const EXPORT_VERSION = 2;

function initialSyncable(): SyncableData {
  return { progress: {}, xp: 0, streak: initialStreak(), badges: {}, examDate: null, mockExams: [] };
}

/** Convert a possibly-old (Leitner-box) progress entry to the recall shape. */
function migrateProgressEntry(old: Record<string, unknown>, now: number): QuestionProgress {
  if (typeof old.level === "number") return old as unknown as QuestionProgress; // already v2
  const box = typeof old.box === "number" ? old.box : 1;
  const hadMastered = typeof old.masteredAt === "string" && old.masteredAt !== null;
  const level = hadMastered || box >= 5 ? 2 : box >= 3 ? 1 : 0;
  return {
    level,
    stability: INITIAL_STABILITY * (level + 1),
    lastReviewedAt: now,
    attempts: (old.attempts as number) ?? 0,
    correct: (old.correct as number) ?? 0,
    masteredAt: level >= 2 ? ((old.masteredAt as string) ?? null) : null,
    everWrong: (old.everWrong as boolean) ?? false,
    firstTryCorrect: (old.firstTryCorrect as boolean | null) ?? null,
    masteredAfterFailure: (old.masteredAfterFailure as boolean) ?? false,
  };
}

function migrateProgressMap(
  m: Record<string, unknown> | undefined,
  now: number,
): Record<string, QuestionProgress> {
  const out: Record<string, QuestionProgress> = {};
  for (const [id, entry] of Object.entries(m ?? {})) {
    if (entry && typeof entry === "object") out[id] = migrateProgressEntry(entry as Record<string, unknown>, now);
  }
  return out;
}

interface CloudPayload extends SyncableData {
  version: number;
  localUpdatedAt: number;
}

function cloudPayloadOf(s: PersistedState): CloudPayload {
  return {
    version: EXPORT_VERSION,
    progress: s.progress,
    xp: s.xp,
    streak: s.streak,
    badges: s.badges,
    examDate: s.examDate,
    mockExams: s.mockExams,
    localUpdatedAt: s.localUpdatedAt,
  };
}

function syncableFromPayload(p: CloudPayload): SyncableData {
  return {
    // Accepts a v1 (Leitner) payload too and migrates its progress on the way in.
    progress: migrateProgressMap(p.progress as Record<string, unknown> | undefined, Date.now()),
    xp: p.xp ?? 0,
    streak: p.streak ?? initialStreak(),
    badges: p.badges ?? {},
    examDate: p.examDate ?? null,
    mockExams: p.mockExams ?? [],
  };
}

function isCloudPayload(p: unknown): p is CloudPayload {
  const v = (p as CloudPayload | null)?.version;
  return (
    typeof p === "object" &&
    p !== null &&
    (v === 1 || v === EXPORT_VERSION) &&
    typeof (p as CloudPayload).xp === "number" &&
    typeof (p as CloudPayload).progress === "object"
  );
}

const OFFLINE = "Couldn't reach the sync server. Check your connection and try again.";

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialSyncable(),
      syncId: null,
      localUpdatedAt: 0,
      cloudSyncedAt: null,
      hasHydrated: false,
      setHasHydrated: (v) => set({ hasHydrated: v }),

      recordAnswer: (questionId, wasCorrect, now = Date.now()) => {
        const state = get();
        const prev = state.progress[questionId] ?? newProgress();
        const { next, newlyMastered, effortfulRecall } = applyAnswer(prev, wasCorrect, now);
        const firstTry = prev.attempts === 0 && wasCorrect;
        const xpGained = answerXp({ correct: wasCorrect, firstTry, effortfulRecall, newlyMastered });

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

        set({ progress, xp, streak, badges, localUpdatedAt: Date.now() });
        return { correct: wasCorrect, effortfulRecall, newlyMastered, firstTry, xpGained, levelUp, newBadges };
      },

      overrideAnswer: (questionId, prevSnapshot) => {
        const state = get();
        const now = Date.now();
        // Apply a correct answer to the state *before* the miss, so the wrong
        // answer's level/stability hit is undone rather than layered on.
        const base = prevSnapshot ?? newProgress();
        const { next, newlyMastered, effortfulRecall } = applyAnswer(base, true, now);
        const firstTry = base.attempts === 0;
        const xpGained = answerXp({ correct: true, firstTry, effortfulRecall, newlyMastered });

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

        set({ progress, xp, streak, badges, localUpdatedAt: now });
        return { correct: true, effortfulRecall, newlyMastered, firstTry, xpGained, levelUp, newBadges };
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
        set({ mockExams, badges, localUpdatedAt: Date.now() });
        return newBadges;
      },

      setExamDate: (examDate) => set({ examDate, localUpdatedAt: Date.now() }),

      exportState: () => {
        const { progress, xp, streak, badges, examDate, mockExams } = get();
        return JSON.stringify({ version: EXPORT_VERSION, exportedAt: new Date().toISOString(), progress, xp, streak, badges, examDate, mockExams }, null, 2);
      },

      importState: (json) => {
        try {
          const data = JSON.parse(json);
          if (typeof data !== "object" || data === null) return { ok: false, error: "That file isn't a Sprint export." };
          if (data.version !== 1 && data.version !== EXPORT_VERSION) {
            return { ok: false, error: `Unsupported export version (${data.version}). Expected ${EXPORT_VERSION}.` };
          }
          if (typeof data.xp !== "number" || typeof data.progress !== "object") {
            return { ok: false, error: "The file is missing progress data. Pick a file created by Export progress." };
          }
          set({ ...syncableFromPayload(data as CloudPayload), localUpdatedAt: Date.now() });
          return { ok: true };
        } catch {
          return { ok: false, error: "Couldn't read that file as JSON. Pick a file created by Export progress." };
        }
      },

      // Wipe local data but stay connected, so the reset propagates to the cloud.
      resetAll: () => set({ ...initialSyncable(), localUpdatedAt: Date.now() }),

      enableCloudSync: () => {
        const code = generateSyncCode();
        set({ syncId: code, localUpdatedAt: Date.now() });
        return code;
      },

      connectCloudSync: async (rawCode) => {
        const syncId = canonicalCode(rawCode);
        try {
          const snap = await cloudPull(syncId);
          if (snap === null) {
            // No cloud data for this code yet: adopt it and upload what we have.
            set({ syncId });
            return get().pushCloud().then((r) => ({ ...r, found: false }));
          }
          if (!isCloudPayload(snap.payload)) {
            return { ok: false, error: "That code has data in a format this app doesn't recognize." };
          }
          set({
            ...syncableFromPayload(snap.payload),
            syncId,
            localUpdatedAt: snap.payload.localUpdatedAt ?? Date.now(),
            cloudSyncedAt: snap.updatedAt,
          });
          return { ok: true, found: true, applied: true };
        } catch {
          return { ok: false, error: OFFLINE };
        }
      },

      pushCloud: async () => {
        const { syncId } = get();
        if (!syncId) return { ok: false, error: "Cloud sync is off." };
        try {
          const ts = await cloudPush(syncId, cloudPayloadOf(get()));
          set({ cloudSyncedAt: ts });
          return { ok: true };
        } catch {
          return { ok: false, error: "Couldn't save to the cloud. Your progress is still safe on this device." };
        }
      },

      pullCloud: async () => {
        const { syncId, localUpdatedAt } = get();
        if (!syncId) return { ok: false, error: "Cloud sync is off." };
        try {
          const snap = await cloudPull(syncId);
          if (snap === null) return { ok: true, applied: false };
          if (!isCloudPayload(snap.payload)) return { ok: false, error: "Cloud data format mismatch." };
          if ((snap.payload.localUpdatedAt ?? 0) > localUpdatedAt) {
            set({
              ...syncableFromPayload(snap.payload),
              localUpdatedAt: snap.payload.localUpdatedAt ?? Date.now(),
              cloudSyncedAt: snap.updatedAt,
            });
            return { ok: true, applied: true };
          }
          set({ cloudSyncedAt: snap.updatedAt });
          return { ok: true, applied: false };
        } catch {
          return { ok: false, error: OFFLINE };
        }
      },

      disconnectCloudSync: () => set({ syncId: null, cloudSyncedAt: null }),
    }),
    {
      name: "psm-sprint-v1",
      version: EXPORT_VERSION,
      // Convert progress saved under the old Leitner-box engine (v1) into the
      // recall engine's level/stability shape, so existing progress survives.
      migrate: (persisted, version) => {
        const p = persisted as Partial<PersistedState> | undefined;
        if (p && version < 2 && p.progress) {
          p.progress = migrateProgressMap(p.progress as Record<string, unknown>, Date.now());
        }
        return p as PersistedState;
      },
      partialize: (s) => ({
        progress: s.progress,
        xp: s.xp,
        streak: s.streak,
        badges: s.badges,
        examDate: s.examDate,
        mockExams: s.mockExams,
        syncId: s.syncId,
        localUpdatedAt: s.localUpdatedAt,
        cloudSyncedAt: s.cloudSyncedAt,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
