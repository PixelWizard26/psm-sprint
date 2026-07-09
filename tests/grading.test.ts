import { describe, expect, it } from "vitest";
import { gradeAnswer, optionVerdict } from "@/lib/grading";

describe("multi-select all-or-nothing grading", () => {
  it("passes only an exact match", () => {
    expect(gradeAnswer(["B", "D"], ["B", "D"])).toBe(true);
    expect(gradeAnswer(["B", "D"], ["D", "B"])).toBe(true); // order-free
  });

  it("gives no partial credit for a subset", () => {
    expect(gradeAnswer(["B", "D"], ["B"])).toBe(false);
  });

  it("fails a superset — extra picks are wrong picks", () => {
    expect(gradeAnswer(["B", "D"], ["B", "D", "A"])).toBe(false);
  });

  it("fails a right-count-wrong-letters selection", () => {
    expect(gradeAnswer(["B", "D"], ["B", "C"])).toBe(false);
  });

  it("fails an empty selection", () => {
    expect(gradeAnswer(["B", "D"], [])).toBe(false);
  });

  it("grades single-answer questions the same way", () => {
    expect(gradeAnswer(["C"], ["C"])).toBe(true);
    expect(gradeAnswer(["C"], ["A"])).toBe(false);
  });

  it("handles three-answer questions", () => {
    expect(gradeAnswer(["C", "D", "G"], ["C", "D", "G"])).toBe(true);
    expect(gradeAnswer(["C", "D", "G"], ["C", "D"])).toBe(false);
  });
});

describe("per-option verdicts for the reveal", () => {
  it("classifies each option for feedback styling", () => {
    const correct = ["B", "D"];
    const selected = ["B", "C"];
    expect(optionVerdict("B", correct, selected)).toBe("correct-chosen"); // dim
    expect(optionVerdict("D", correct, selected)).toBe("missed"); // accent highlight
    expect(optionVerdict("C", correct, selected)).toBe("wrong-chosen"); // pulse
    expect(optionVerdict("A", correct, selected)).toBe("neutral");
  });
});
