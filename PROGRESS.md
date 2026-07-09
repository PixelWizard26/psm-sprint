# PROGRESS — Sprint (PSM-I mastery app)

Running log per BRIEF.md §0.2. Newest entries at the bottom of each section.

---

## §0 Setup — DONE

- Sandbox check: Node 22.22.2, npm 10.9.7, Python 3.11.15. Installed `poppler-utils` via apt.
- The PDF is at `data/source/Scrum Certification Questions.pdf` (spaces in the filename, not underscores as the brief said — same file).
- Extracted with `pdftotext -layout` to `/tmp/scrum.txt` (6,044 lines, 252 `Question:` markers — matches the brief).

## §2 Parsing — DONE

Wrote `scripts/parse_pdf.py`. How each documented gotcha was handled:

1. **Page footers** — stripped every line matching `Visit us at https://…` before anything else (128 footer lines: 127 certschief + 1 certkillers).
2. **Front matter** — everything before the first `Question: 1` line is dropped, plus `Total Questions:` / `Latest Version:` lines.
3. **Page-break splits** — after footer stripping, any non-blank line that isn't a new option/answer/explanation marker is treated as a continuation of the previous option or paragraph, so options reflow across page breaks.
4. **Right-aligned `Answer:` lines** — matched with a whitespace-tolerant regex that also requires the line to contain *only* `Answer:` plus letters. That mattered: explanations contain prose like "Correct Answer: C and E" (q-090) and "Explanation of Correct Answer: …" (q-129) which would otherwise double-match.
5. **Multi-answer format** — space-separated letters parsed into a list.
6. **Near-duplicates** — see list below. Nothing was deleted.

### Source-quality repairs (beyond the brief's list)

- Questions ~66–118 are OCR-degraded in the PDF itself ("tor"→"for", "Dairy Scrum", "Inclement"). The parser applies a curated, reviewed fix list (`WORD_FIXES` / `PHRASE_FIXES` in `parse_pdf.py`). Some milder OCR noise remains in explanations I didn't hand-review.
- Several options are **truncated mid-sentence in the PDF** (e.g. q-041's option D is literally just "Answer"). Where a near-duplicate question in the same bank, the question's own explanation, or a direct 2020-Guide quote supplies the full text, the parser completes it (`TRUNCATION_REPAIRS`); where the ending is unknowable (q-045 B, q-055 B/C), it appends "…" instead of inventing words.
- 9 questions have an empty/near-empty explanation *in the source PDF*: q-044, q-045, q-046, q-047, q-094, q-128, q-130, q-131, q-226 (its explanation is one truncated sentence). The brief said "essentially all 252" have explanations — this is that "essentially".

### Near-duplicate pairs (similarity ≥ 0.92) — kept, not deleted

q-015~q-090, q-025~q-105, q-034~q-058, q-040~q-137, q-041~q-042~q-210, q-052~q-053,
q-058~q-110, q-058~q-117, q-060~q-186, q-069~q-082, q-086~q-107, q-108~q-118, q-110~q-117.
Full list with scores: `data/near_duplicates.json`.

## §3 Content-accuracy pass — DONE

- Every question got a `topic` from the 14-topic taxonomy. First pass was keyword scoring in the parser; I then read all 252 questions and corrected ~70 misfiled topics via `scripts/review_overrides.json` (merged by the parser, so the pipeline stays reproducible).
- **Terminology audit:** 122 questions flagged `outdated-terminology` (Development Team, Sprint Burndown-as-artifact, Story, self-organizing, grooming, stand-up, Sprint 0, hardening Sprint, Release Planning, servant-leader…), each with a one-sentence 2020-Guide correction in `reviewFlag`.
- **Suspect answers (5)** — flagged, keys left as the dump printed them; the app shows the correction badge:
  - **q-009** — keys "All of the above" for Sprint Review topics; the Review inspects the Sprint's outcome (option C). Its own near-duplicate q-047 keys exactly that.
  - **q-062** — keys "each Developer works on the component where they feel they can contribute"; Scrum favors delivering functionality end-to-end (option B), which this same bank keys in q-250.
  - **q-084** — keys "at the Sprint Planning event"; per the 2020 Guide the entire Scrum Team is accountable for creating value every Sprint — "never" an individual moment (option A).
  - **q-129** — keys Sprint Retrospective AND Release planning as "required by Scrum"; Release planning is not part of Scrum.
  - **q-132** — keys "the Scrum Team" must attend the Daily Scrum; the 2020 Guide makes it an event *for the Developers*.
- Alignment distribution: **125 current / 122 outdated-terminology / 5 suspect-answer**.
- Topic distribution: Scrum Team & Accountabilities 91, Definition of Done 21, Increment 20, Sprint 18, Daily Scrum 18, Scaling & Misc 17, Sprint Planning 16, Product Backlog 13, Sprint Backlog 11, Sprint Review 10, Sprint Retrospective 8, Theory & Empiricism 6, Scrum Values 3, Product Goal 0 (the dump predates the 2020 Product Goal — the taxonomy keeps the slot, the UI hides empty topics).

## §8 Gate A — PASSED

`python3 scripts/verify_parse.py` asserts every condition in the brief (counts 252/181/71, option/letter integrity, selectType↔correct-count, "(Choose N)" cross-check, text-length bounds, non-empty options). Output:

```
GATE A PASSED
  252 questions | 181 single | 71 multi
```

### 5 random parsed questions for spot-checking (seeded sample, full text)

```
[q-232] Question 232  (topic: Definition of Done, alignment: outdated-terminology)
Why does the Product Owner want the Development Team to adhere to its definition of "Done"?
  A. To have complete transparency into what has been done at the end of each Sprint.
  B. To be able to reprimand the team when they don't meet their velocity goal for the Sprint.
  C. To know what the team will deliver over the next three Sprints.
  D. To predict the team's productivity over time.
  Correct: A  (single)

[q-186] Question 186  (topic: Scrum Team & Accountabilities, alignment: outdated-terminology)
A Product Owner wants advice from the Scrum Master about estimating work in Scrum. Which of
these is the guideline that a Scrum Master should give?
  A. Product Backlog items must be estimated in story points.
  B. Estimates are made by the Development Team.
  C. Estimates must be in relative units.
  D. Scrum forbids estimating.
  E. Estimates are made by the Product Owner, but are best checked with the Development Team.
  Correct: B  (single)

[q-176] Question 176  (topic: Sprint, alignment: current)
The length of a Sprint should be:
  A. Short enough to keep the business risk acceptable to the Product Owner.
  B. Short enough to be able to synchronize the development work with other business events.
  C. No more than one calendar month.
  D. All of these answers are correct.
  Correct: D  (single)

[q-202] Question 202  (topic: Scrum Theory & Empiricism, alignment: outdated-terminology)
Which three of the following are feedback loops in Scrum? (Choose three.)
  A. Sprint Review.
  B. Release Planning.
  C. Sprint Retrospective.
  D. Refinement Meeting.
  E. Daily Scrum.
  Correct: A C E  (multi)

[q-197] Question 197  (topic: Scrum Team & Accountabilities, alignment: outdated-terminology)
Which statement best describes a Product Owner's responsibility?
  A. Optimizing the value of the work the Development Team does.
  B. Managing the project and ensuring that the work meets the commitments to the stakeholders.
  C. Directing the Development Team.
  D. Keep stakeholders from distracting the Development Team.
  Correct: A  (single)
```

(Re-run `python3 scripts/verify_parse.py` to reprint the same 5 — the sample is seeded.)

---

## §7 Design pass (done BEFORE components, per the brief)

### Concept: "The team room"

Everything renders on a whiteboard: a cool near-white surface with a faint dot grid. Content lives on **sticky notes and index cards** — the physical artifacts of a Scrum team room. Progress reads like a task board: questions are cards that move across Learning → Familiar → Mastered.

### Tokens

| Token | Hex | Use |
|---|---|---|
| `ink` | `#22303C` | text, borders, icons — dark slate ink, never pure black |
| `board` | `#F6F7F5` | page background (cool whiteboard, deliberately not cream) |
| `card` | `#FFFFFF` | index cards / surfaces |
| `sticky` | `#FFC933` | signature sticky-note yellow — accents, highlights, the mastery color |
| `marker` | `#2B59C3` | interactive elements, links, focus rings — marker blue |
| `confirm` | `#1E8A5B` | correct (always paired with a ✓ icon) |
| `flag` | `#D2453B` | wrong (always paired with a ✗ icon) |

Type: **Space Grotesk** (display — headings, numbers), **Public Sans** (body), **IBM Plex Mono** (utility — timers, counts, keyboard hints), **Caveat** (handwritten — sticky-note annotations only). All self-hosted via `next/font/local`, committed to the repo, so builds never fetch fonts.

Layout: single centered column, mobile-first (375px), max-width ~640px for study surfaces, wider only on the dashboard. Top bar = Sprint streak + XP, nothing else.

**Signature element:** the **sticky note** — 2020-Guide correction badges are small yellow stickies with a slight rotation and handwritten face, like a coach annotated the card. The answer reveal "stamps" the result onto the card (scale-snap, not fade).

**The aesthetic risk:** sticky-note yellow as the *primary* accent — yellow is the color every design system avoids because it can't carry text, but it is the single most honest artifact of a real Scrum room, so it stays. (Handled by using yellow only as material — note surfaces and highlights holding `ink` text — never as text itself.)

### Critique against the brief → revisions

1. First draft used yellow wash backgrounds for whole sections — failed WCAG contrast and read like caution tape. **Revised:** yellow only as bounded material (stickies, chips, progress fills) with ink text on top.
2. First draft used Caveat for all feedback copy — cute for one line, illegible for explanation paragraphs. **Revised:** Caveat only for ≤ 6-word annotations; explanations are Public Sans.
3. Dark-mode board felt like "near-black + acid accent" (an explicitly banned default). **Revised:** committed to the light whiteboard as the one theme; `color-scheme: light` declared so form controls match.
4. Checked the banned list: no cream/terracotta, no gradient SaaS, no `01/02/03` markers, no big-number hero — dashboard leads with the board metaphor, not a stat block.

---

## Still to do

- §4–6: Next.js scaffold, Learn engine (Leitner + formats + session), other modes, gamification, PWA.
- §8 Gate B (Vitest), Gate C (build + zero TS errors), Playwright smoke test.
- §9: PR.
