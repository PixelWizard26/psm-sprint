import { describe, expect, it } from "vitest";
import { formatFor, stripChooseHint } from "@/lib/format";
import { questions } from "@/lib/questions";

const single = questions.find((q) => q.selectType === "single" && q.options.length >= 5)!;
const multi = questions.find((q) => q.selectType === "multi" && q.options.length >= 5)!;

describe("escalating question formats (tied to mastery state)", () => {
  it("new → recognition: trims a single-answer question to 4 options including the answer", () => {
    const f = formatFor(single, "new", questions, () => 0.5);
    expect(f.kind).toBe("recognition");
    expect(f.options).toHaveLength(4);
    expect(f.options.some((o) => single.correct.includes(o.letter))).toBe(true);
  });

  it("new → recognition keeps every correct option of a multi-answer question", () => {
    const f = formatFor(multi, "new", questions, () => 0.5);
    for (const c of multi.correct) {
      expect(f.options.some((o) => o.letter === c), `missing ${c}`).toBe(true);
    }
    expect(f.options.length).toBeGreaterThan(multi.correct.length); // at least one distractor
    expect(f.showCount).toBe(true);
  });

  it("learning → full: shows all original options", () => {
    const f = formatFor(single, "learning", questions);
    expect(f.kind).toBe("full");
    expect(f.options).toEqual(single.options);
  });

  it("familiar → hidden-count for multi-answer questions", () => {
    const f = formatFor(multi, "familiar", questions);
    expect(f.kind).toBe("hidden-count");
    expect(f.showCount).toBe(false);
    expect(f.options).toEqual(multi.options);
  });

  it("familiar → reverse concept-match for single-answer, real question among 4", () => {
    const f = formatFor(single, "familiar", questions, () => 0.3);
    expect(f.kind).toBe("reverse");
    expect(f.reverseChoices).toHaveLength(4);
    expect(f.reverseChoices!.filter((c) => c.id === single.id)).toHaveLength(1);
  });

  it("mastered → recall: no options offered", () => {
    const f = formatFor(single, "mastered", questions);
    expect(f.kind).toBe("recall");
  });

  it("strips '(Choose two.)' hints from display text", () => {
    expect(stripChooseHint("What should happen? (Choose two.)")).toBe("What should happen?");
    expect(stripChooseHint("Pick items. (choose the best two answers)")).toBe("Pick items.");
  });
});
