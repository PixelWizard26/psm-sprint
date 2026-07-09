#!/usr/bin/env python3
"""Gate A: hard verification of data/questions.json against known PDF facts.

Exits non-zero on any failure. On success, prints 5 random questions in full
(seeded, so re-runs print the same 5) for human spot-checking.
"""
import json
import random
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
qs = json.loads((ROOT / "data" / "questions.json").read_text())

failures: list[str] = []


def check(cond: bool, msg: str) -> None:
    if not cond:
        failures.append(msg)


check(len(qs) == 252, f"expected 252 questions, got {len(qs)}")

singles = [q for q in qs if len(q["correct"]) == 1]
multis = [q for q in qs if len(q["correct"]) > 1]
check(len(singles) == 181, f"expected 181 single-answer, got {len(singles)}")
check(len(multis) == 71, f"expected 71 multi-answer, got {len(multis)}")

CHOOSE_RE = re.compile(r"choose\s+(?:the\s+best\s+)?(two|three|four|all)", re.IGNORECASE)
WORD_COUNTS = {"two": 2, "three": 3, "four": 4}

seen_numbers = set()
for q in qs:
    qid = q["id"]
    check(q["number"] not in seen_numbers, f"{qid}: duplicate number {q['number']}")
    seen_numbers.add(q["number"])
    check(len(q["options"]) >= 2, f"{qid}: fewer than 2 options")
    check(len(q["correct"]) >= 1, f"{qid}: no correct answer")
    letters = [o["letter"] for o in q["options"]]
    check(len(set(letters)) == len(letters), f"{qid}: duplicate option letters")
    for c in q["correct"]:
        check(c in letters, f"{qid}: correct letter {c} not among options {letters}")
    check(
        (q["selectType"] == "multi") == (len(q["correct"]) > 1),
        f"{qid}: selectType {q['selectType']} inconsistent with {len(q['correct'])} correct answers",
    )
    m = CHOOSE_RE.search(q["text"])
    if m:
        word = m.group(1).lower()
        if word == "all":
            check(len(q["correct"]) > 1, f"{qid}: says 'choose all that apply' but has {len(q['correct'])} answer(s)")
        else:
            expected = WORD_COUNTS[word]
            check(
                len(q["correct"]) == expected,
                f"{qid}: says 'choose {word}' ({expected}) but has {len(q['correct'])} answer(s)",
            )
    check(20 <= len(q["text"]) <= 2000, f"{qid}: question text length {len(q['text'])} outside [20, 2000]")
    for o in q["options"]:
        check(bool(o["text"].strip()), f"{qid}: option {o['letter']} is empty")
    check(q["topic"], f"{qid}: missing topic")
    check(q["guideAlignment"] in ("current", "outdated-terminology", "suspect-answer"), f"{qid}: bad guideAlignment")
    if q["guideAlignment"] != "current":
        check(bool(q["reviewFlag"]), f"{qid}: flagged but no reviewFlag reason")

if failures:
    print(f"GATE A FAILED — {len(failures)} problem(s):")
    for f in failures:
        print(f"  ✗ {f}")
    sys.exit(1)

print("GATE A PASSED")
print(f"  252 questions | {len(singles)} single | {len(multis)} multi")
no_expl = [q["id"] for q in qs if not q["explanation"].strip()]
print(f"  questions with empty explanation: {len(no_expl)} {no_expl}")

print("\n--- 5 random questions for spot-checking ---")
rng = random.Random(20)
for q in rng.sample(qs, 5):
    print(f"\n[{q['id']}] Question {q['number']}  (topic: {q['topic']}, alignment: {q['guideAlignment']})")
    print(q["text"])
    for o in q["options"]:
        print(f"  {o['letter']}. {o['text']}")
    print(f"  Correct: {' '.join(q['correct'])}  ({q['selectType']})")
    print(f"  Explanation: {q['explanation'][:300]}{'…' if len(q['explanation']) > 300 else ''}")
