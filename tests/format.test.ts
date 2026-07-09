import { describe, expect, it } from "vitest";
import { formatFor, stripChooseHint } from "@/lib/format";
import { questions } from "@/lib/questions";

const single = questions.find((q) => q.selectType === "single" && q.options.length >= 5)!;
const multi = questions.find((q) => q.selectType === "multi" && q.options.length >= 5)!;

describe("escalating question formats", () => {
  it("box 1-2 recognition trims a single-answer question to 4 options including the answer", () => {
    const f = formatFor(single, 1, questions, () => 0.5);
    expect(f.kind).toBe("recognition");
    expect(f.options).toHaveLength(4);
    expect(f.options.some((o) => single.correct.includes(o.letter))).toBe(true);
  });

  it("box 1-2 recognition keeps every correct option of a multi-answer question", () => {
    const f = formatFor(multi, 2, questions, () => 0.5);
    for (const c of multi.correct) {
      expect(f.options.some((o) => o.letter === c), `missing ${c}`).toBe(true);
    }
    expect(f.options.length).toBeGreaterThan(multi.correct.length); // at least one distractor
    expect(f.showCount).toBe(true);
  });

  it("box 3 shows all original options", () => {
    const f = formatFor(single, 3, questions);
    expect(f.options).toEqual(single.options);
  });

  it("box 4 hides the required count for multi-answer questions", () => {
    const f = formatFor(multi, 4, questions);
    expect(f.kind).toBe("hidden-count");
    expect(f.showCount).toBe(false);
    expect(f.options).toEqual(multi.options);
  });

  it("box 4 single-answer becomes reverse concept-match with the real question among 4", () => {
    const f = formatFor(single, 4, questions, () => 0.3);
    expect(f.kind).toBe("reverse");
    expect(f.reverseChoices).toHaveLength(4);
    expect(f.reverseChoices!.filter((c) => c.id === single.id)).toHaveLength(1);
  });

  it("box 5 is recall — no options offered", () => {
    const f = formatFor(single, 5, questions);
    expect(f.kind).toBe("recall");
  });

  it("strips '(Choose two.)' hints from display text", () => {
    expect(stripChooseHint("What should happen? (Choose two.)")).toBe("What should happen?");
    expect(stripChooseHint("Pick items. (choose the best two answers)")).toBe("Pick items.");
  });
});
