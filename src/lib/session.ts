import { isDue, recallProbability } from "./recall";
import type { Question, QuestionProgress } from "./types";

export const SESSION_SIZE = 10;
export const SESSION_MINUTES = 7;
export const MAX_DUE = 6;
export const MAX_WEAK = 2;
export const WEAK_TOPIC_THRESHOLD = 0.7;

export type ProgressMap = Record<string, QuestionProgress | undefined>;

export interface TopicAccuracy {
  topic: string;
  attempts: number;
  correct: number;
  accuracy: number;
}

export function topicAccuracies(questions: Question[], progress: ProgressMap): TopicAccuracy[] {
  const byTopic = new Map<string, { attempts: number; correct: number }>();
  for (const q of questions) {
    const p = progress[q.id];
    if (!p || p.attempts === 0) continue;
    const t = byTopic.get(q.topic) ?? { attempts: 0, correct: 0 };
    t.attempts += p.attempts;
    t.correct += p.correct;
    byTopic.set(q.topic, t);
  }
  return [...byTopic.entries()]
    .map(([topic, t]) => ({ topic, ...t, accuracy: t.correct / t.attempts }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

export function weakTopics(questions: Question[], progress: ProgressMap): TopicAccuracy[] {
  return topicAccuracies(questions, progress).filter((t) => t.accuracy < WEAK_TOPIC_THRESHOLD);
}

/**
 * Build a Learn session, priority per the brief:
 *   1. due for review (box interval elapsed) — up to 6, most overdue first
 *   2. weakest topic — up to 2
 *   3. new questions — the remainder
 * Falls back to more due, then anything attempted, when a bucket runs dry.
 */
export function buildSession(questions: Question[], progress: ProgressMap, now: number, size = SESSION_SIZE): Question[] {
  const chosen = new Set<string>();
  const out: Question[] = [];
  const take = (qs: Question[], max: number) => {
    for (const q of qs) {
      if (out.length >= size || max <= 0) return;
      if (chosen.has(q.id)) continue;
      chosen.add(q.id);
      out.push(q);
      max--;
    }
  };

  // Lowest recall probability (most likely already forgotten) comes first.
  const byRecallAsc = (a: Question, b: Question) =>
    recallProbability(progress[a.id], now) - recallProbability(progress[b.id], now);

  const due = questions.filter((q) => isDue(progress[q.id], now)).sort(byRecallAsc);
  take(due, MAX_DUE);

  const weakest = topicAccuracies(questions, progress)[0];
  if (weakest && weakest.accuracy < WEAK_TOPIC_THRESHOLD) {
    const weak = questions
      .filter((q) => q.topic === weakest.topic && (progress[q.id]?.attempts ?? 0) > 0)
      .sort(byRecallAsc);
    take(weak, MAX_WEAK);
  }

  const fresh = questions.filter((q) => (progress[q.id]?.attempts ?? 0) === 0);
  take(fresh, size);

  // Bucket ran dry (e.g. everything already seen): fill with remaining due,
  // then whatever is most likely forgotten.
  take(due, size);
  const rest = questions.filter((q) => (progress[q.id]?.attempts ?? 0) > 0).sort(byRecallAsc);
  take(rest, size);

  return out;
}
