/**
 * All-or-nothing grading, like the real PSM-I: the selection must exactly
 * equal the correct set. Partial credit is never awarded.
 */
export function gradeAnswer(correct: string[], selected: string[]): boolean {
  if (correct.length !== selected.length) return false;
  const want = new Set(correct);
  return selected.every((letter) => want.has(letter));
}

export type OptionVerdict = "correct-chosen" | "missed" | "wrong-chosen" | "neutral";

/** Per-option feedback for the reveal: dim the right picks, highlight misses, pulse wrong picks. */
export function optionVerdict(letter: string, correct: string[], selected: string[]): OptionVerdict {
  const isCorrect = correct.includes(letter);
  const isSelected = selected.includes(letter);
  if (isCorrect && isSelected) return "correct-chosen";
  if (isCorrect) return "missed";
  if (isSelected) return "wrong-chosen";
  return "neutral";
}
