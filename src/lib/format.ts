import type { Box, Option, Question } from "./types";

/**
 * Escalating formats as a question climbs the boxes:
 *   box 1-2  recognition   — trimmed multiple choice (correct + 3 distractors)
 *   box 3    full          — every original option
 *   box 4    reverse       — single-answer: match the answer back to its question
 *            hidden-count  — multi-answer: full options, required count hidden
 *   box 5    recall        — no options; self-graded against the explanation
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

export function formatFor(question: Question, box: Box, allQuestions: Question[], rng: () => number = Math.random): QuestionFormat {
  if (box <= 2) {
    const correct = question.options.filter((o) => question.correct.includes(o.letter));
    const distractors = shuffled(
      question.options.filter((o) => !question.correct.includes(o.letter)),
      rng,
    );
    const room = Math.max(RECOGNITION_TOTAL - correct.length, correct.length > 1 ? 1 : 3);
    const options = shuffled([...correct, ...distractors.slice(0, room)], rng);
    return { kind: "recognition", options, showCount: question.selectType === "multi" };
  }

  if (box === 3) {
    return { kind: "full", options: question.options, showCount: question.selectType === "multi" };
  }

  if (box === 4) {
    if (question.selectType === "multi") {
      return { kind: "hidden-count", options: question.options, showCount: false };
    }
    const decoys = shuffled(
      allQuestions.filter((q) => q.id !== question.id && q.selectType === "single"),
      rng,
    )
      .slice(0, 3)
      .map((q) => ({ id: q.id, text: stripChooseHint(q.text) }));
    const reverseChoices = shuffled([{ id: question.id, text: stripChooseHint(question.text) }, ...decoys], rng);
    return { kind: "reverse", options: question.options, showCount: false, reverseChoices };
  }

  return { kind: "recall", options: question.options, showCount: false };
}
