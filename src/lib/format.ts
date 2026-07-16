import { nearDuplicateIds } from "./questions";
import type { MasteryState, Option, Question } from "./types";

/**
 * Escalating formats, tied to mastery state rather than a box number, so the
 * question hardens as recall climbs:
 *   new       recognition   — trimmed multiple choice (correct + 3 distractors)
 *   learning  full          — every original option, no trimming
 *   familiar  reverse       — single-answer: match the answer back to its question
 *             hidden-count  — multi-answer: full options, required count hidden
 *   mastered  recall        — no options; self-graded against the explanation
 */
export type FormatKind = "recognition" | "full" | "hidden-count" | "reverse" | "recall";

export interface ReverseChoice {
  id: string;
  text: string;
}

export interface QuestionFormat {
  kind: FormatKind;
  /** options to render (shuffled for recognition) */
  options: Option[];
  /** show "Pick N" chip for multi-select */
  showCount: boolean;
  /** for reverse mode: candidate question texts (one is the real one) */
  reverseChoices?: ReverseChoice[];
}

/** "(Choose two.)" etc. is stripped from display; the UI shows its own count chip. */
export function stripChooseHint(text: string): string {
  return text.replace(/\s*\((choose|select)[^)]*\)\s*[.:]?/gi, " ").replace(/\s{2,}/g, " ").trim();
}

function shuffled<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const RECOGNITION_TOTAL = 4;

export function formatFor(
  question: Question,
  state: MasteryState,
  allQuestions: Question[],
  rng: () => number = Math.random,
): QuestionFormat {
  if (state === "new") {
    const correct = question.options.filter((o) => question.correct.includes(o.letter));
    const distractors = shuffled(
      question.options.filter((o) => !question.correct.includes(o.letter)),
      rng,
    );
    const room = Math.max(RECOGNITION_TOTAL - correct.length, correct.length > 1 ? 1 : 3);
    const options = shuffled([...correct, ...distractors.slice(0, room)], rng);
    return { kind: "recognition", options, showCount: question.selectType === "multi" };
  }

  if (state === "learning") {
    return { kind: "full", options: question.options, showCount: question.selectType === "multi" };
  }

  if (state === "familiar") {
    if (question.selectType === "multi") {
      return { kind: "hidden-count", options: question.options, showCount: false };
    }
    // Decoys must be single-answer AND visibly different questions: exclude the
    // target's near-duplicates and dedupe by normalized text so no two choices
    // ever read the same (the bank has word-for-word repeats).
    const norm = (t: string) => stripChooseHint(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const dupIds = nearDuplicateIds.get(question.id) ?? new Set<string>();
    const seenText = new Set<string>([norm(question.text)]);
    const decoys: ReverseChoice[] = [];
    for (const q of shuffled(allQuestions, rng)) {
      if (decoys.length >= 3) break;
      if (q.id === question.id || q.selectType !== "single" || dupIds.has(q.id)) continue;
      const n = norm(q.text);
      if (seenText.has(n)) continue;
      seenText.add(n);
      decoys.push({ id: q.id, text: stripChooseHint(q.text) });
    }
    const reverseChoices = shuffled([{ id: question.id, text: stripChooseHint(question.text) }, ...decoys], rng);
    return { kind: "reverse", options: question.options, showCount: false, reverseChoices };
  }

  // mastered — review with the hardest format
  return { kind: "recall", options: question.options, showCount: false };
}
