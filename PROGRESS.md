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
- **Terminology audit:** 122 questions flagged `outdated-terminology`, each with a one-sentence 2020-Guide correction in `reviewFlag`. Flagging (`FLAG_TERMS`) is separate from which note shows (`CORRECTIONS`, most-specific-first): the pervasive "Development Team" swap is the *last* correction so it can't mask rarer, more instructive gotchas. Result: 12 distinct badges (Development Team 85, velocity 7, self-organizing 7, hardening Sprint 6, Sprint 0 4, Sprint Burndown 3, estimation method 3, Story 2, three-questions 2, burndown chart 1, Release Planning 1, team size 3-9 1). The ~85 that still say "Development Team" genuinely have no other 2020 discrepancy — that's the dump, not a bug.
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

## §4–6 The app — DONE

- **Stack as locked:** Next.js 16 (App Router) + TypeScript + Tailwind CSS v4, Framer Motion, Zustand persisted to localStorage. No backend, no database, no accounts, no analytics, no cookies, no telemetry. Fonts are committed to the repo (`src/fonts/`) so builds never fetch anything.
- **Engine (`src/lib/`):** Leitner 5-box system (0/1/3/7/21 days), correct=+1 box / wrong=box 1 always, mastery = two box-5 corrects on separate days; all-or-nothing multi-select grading; XP (10/+5/+25/+100, wrong costs nothing); levels Observer→Professional on a rising curve (300/900/2000/4000/7500); streak with 2 auto-consumed freezes (each study day banks one back, max 2) and a Sprint every 5 consecutive days; session builder (≤6 due, ≤2 weakest topic, rest new; 10 questions / 7 minutes).
- **Escalating formats:** box 1–2 recognition (4 options), box 3 full options, box 4 hidden-count for multi / reverse concept-match for single, box 5 self-graded recall. "(Choose two)" hints are stripped from display; the UI shows its own "Pick N" chip so hiding it at box 4+ actually works.
- **Modes:** Learn (with recap: XP, mastery moved, next focus topic, the wrong answer most worth re-reading in full), Flashcards (drag-to-swipe, flip), Mock exam (80Q/60min/85%, flag-for-review, palette navigation, per-topic verdict, doesn't touch Leitner state), Weak Spot Drill (<70% topics), Browse (search + topic/mastery/flag filters).
- **Gamification:** XP/levels/streaks per the brief, 5 badges (Empiricist, Timeboxer, Retrospective, Definition of Done, Guide-Aligned), level-up is the one orchestrated animation (sticky-note burst + card slap). No hearts, no guilt screens.
- **PWA:** manifest + icons (generated by `scripts/make_icons.py`, no image libraries) + service worker (`public/sw.js`, cache-first for static assets, network-first pages). Installs to home screen; works offline after first visit.
- **Accessibility floor:** 375px layouts verified by screenshot; keyboard play (1–8 select, Enter checks, Space advances; arrows in flashcards); visible focus rings; right/wrong always paired with ✓/✗/→ icons, never color alone; `prefers-reduced-motion` respected globally; aria labels on charts, timers, and the exam palette.
- **Charts** (dataviz pass): donut palette validated with the palette validator — the "new" slot is the empty-track neutral; learning/familiar/mastered = `#7D9CDF/#2B59C3/#E5A400` (CVD ΔE 21+, contrast relief via legend counts + 2px gaps). Burndown: solid ink actual line, dashed needed-pace line, direct labels. Caught a real bug by rendering: the burndown was drawn upside-down; fixed and re-verified by screenshot.

## §8 Gate B — PASSED

`npx vitest run`: **53 tests, 7 files, all passing** — parser-data invariants (re-asserts Gate A facts in CI), Leitner promotion/demotion/mastery/first-try, multi-select all-or-nothing grading + per-option verdicts, XP math + level curve, streak-freeze consumption + Sprint counting, session builder priorities, escalating formats.

## §8 Gate C — PASSED

- `npm run build`: compiles clean, **zero TypeScript errors**, all 8 routes prerender static.
- `npm run lint`: zero errors, zero warnings.
- Playwright smoke test (`e2e/smoke.spec.ts`): start session → answer correctly (asserts "✓ Correct" + XP) → answer incorrectly (asserts "✗ Not quite") → reach recap → reload → localStorage progress + XP persisted. **Passed in the sandbox** using the pre-installed Chromium (`PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test`; locally run `npx playwright install chromium` first and omit the env var).
- Manual verification: screenshotted mobile (375px) board, question, wrong-answer reveal with sticky-note correction, seeded dashboard with donut/topic bars/burndown, desktop exam + flashcards. All flows work against the production build.

## §9 Shipped

Branch `claude/brief-end-to-end-ey7o90`, PR opened against `main`. Merging deploys via Vercel. Reminder recorded in the PR: enable Deployment Protection (Vercel → Project → Settings → Deployment Protection). No secrets anywhere in the project.

---

## Follow-up: cloud sync (added after the initial merge)

The initial build stored everything in localStorage only. Follow-up request: sync progress across phone and computer via Supabase (explicitly **not** in the "anchorpoint" project).

**Where it lives.** The user's Supabase org was at its 2-project free limit, so (per the user's choice) sync lives in the existing **sua-twi** project — in its own namespaced table `sprint_sync`, isolated from the pre-existing `progress` / `ascent_progress` tables and from anchorpoint entirely.

**Design — no accounts, capability-based.**
- One table `sprint_sync(sync_id text pk, payload jsonb, updated_at, created_at)`.
- RLS enabled with **no policies** → the anon key has zero direct table access.
- Two `SECURITY DEFINER` functions are the only entry points: `sprint_pull(code)` returns that code's row; `sprint_push(code, payload)` upserts it (guards: code length 16–128, payload ≤ 1 MB). `execute` granted to `anon` only.
- The **sync code** is a 24-char, ~118-bit random string (unambiguous alphabet, grouped `XXXXXX-XXXXXX-XXXXXX-XXXXXX`). It's both the identifier and the secret — knowing it is the only way to read/write that row; it can't be enumerated.
- Client talks to the two RPCs with plain `fetch` (no new dependency). The **publishable** Supabase key is embedded (public-safe by design; RLS + the code are the real protection) and overridable via `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Conflict resolution:** last-write-wins by an embedded `localUpdatedAt`. Auto-pull on load (adopt cloud only if newer than local), debounced auto-push (2s) on change. Matches single-user phone↔laptop use.

**Verification.**
- DB path verified through the Supabase management channel by simulating the `anon` role: push succeeds, pull returns the row, an **unknown code returns nothing** (no leak), and **direct table `SELECT` as anon is denied** by RLS. Test rows deleted (0 remaining).
- 5 new unit tests for the sync-code helpers (canonicalization, uniqueness, unambiguous alphabet, min length) — total **58 tests green**.
- `npm run build` clean (zero TS errors), `npm run lint` clean. Both Settings states screenshotted at 375px.
- **Could not** run the live browser round-trip here: this sandbox's egress policy blocks all non-allowlisted hosts (incl. `*.supabase.co` and even google.com — confirmed via the proxy status endpoint). This is a sandbox-only restriction; the deployed app runs in the user's own browser, which is not behind this proxy, so production sync is unaffected.

## Note on the Vercel 404

The `404: NOT_FOUND` the user saw at `psm-sprint.vercel.app` is a Vercel deploy/config issue, not a code problem — PR #1 is merged into `main`, and `main` builds cleanly (`npm run build` passes here). Most likely the production deployment failed or didn't trigger on the first-ever code merge, or needs a redeploy. Resolution is in the Vercel dashboard (Deployments tab → check the latest build's status/logs; Redeploy if needed), which I can't access from here.

---

## Follow-up: content correctness + exam-tuned mastery

**Corrected 4 wrong answer keys.** The suspect-answer questions with an *unambiguous* 2020 answer now key the correct option (via `review_overrides.json`, so the pipeline stays reproducible): q-009→C, q-062→B, q-084→A, q-132→B. The app now grades and rewards the right answer, with a badge that explains the dump's error ("Answer corrected. The braindump keyed X…"). q-129 is a structurally broken "choose all" question, so its key is left as-is with a note that only the Sprint Retrospective is actually required. Gate A still passes (181 single / 71 multi unchanged — all four corrections are single→single). Deliberately did **not** re-key questions where the correct answer is genuinely debatable — a confidently-wrong "correction" is worse for prep than a disclaimed original.

**Retuned Leitner intervals for exam prep.** The original 0/1/3/7/21-day boxes meant mastering one question took **~53 days** of perfect answers — so "nothing is ever Mastered" during a real study run (this is what the user noticed; the engine was correct, the pacing was for a years-out horizon). Changed to **0/1/2/4/7**, which brings mastery to ~21 days while keeping genuine spacing and the "two box-5 corrects on separate days" anti-luck rule. Learning→Familiar still move immediately; Mastered is the multi-week payoff. Updated the Leitner unit tests accordingly.

**Added official sources** in Settings: links to the 2020 Scrum Guide and the free Scrum.org "Scrum Open" assessment — ground truth for any question/badge disagreement and the best readiness gauge.

---

## Follow-up: replaced the mastery engine (study-app-builder skill)

Swapped the Leitner-box engine for the two-signal recall engine described in the study-app-builder skill:

- **Mastery level** — a discrete 0/1/2 streak. Correct +1 (cap 2), wrong −1 (floor 0). **Mastered = level 2 (two correct in a row), same session allowed.** A miss drops one step and clears mastery (re-earn with a fresh streak) rather than obliterating progress. Drives the donut, the "mastered" badge, and the redemption badge. `masteryState`: new (0 attempts) / learning (level 0) / familiar (level 1) / mastered (level 2) — so a single correct answer immediately shows as *Familiar* (the movement the user wasn't seeing before).
- **Stability** — a continuous forgetting-curve estimate (`recallProbability = e^(−daysElapsed/stability)`), used *only* to schedule when an item resurfaces (`isDue` when recall < 0.7). Independent of mastery: a mastered item can still come back for review.
- **XP**: the box-promotion bonus became an **effortful-recall** bonus (+20 for recalling something whose recall probability had decayed below 50% — the retrieval that actually builds memory).
- **Formats** now key off `masteryState` (new→recognition, learning→full, familiar→reverse/hidden-count, mastered→recall) instead of a box number.
- **Migration**: persisted progress and cloud/export payloads bumped to **v2**; a migrator converts old Leitner entries (box → level, seeds stability/lastReviewedAt) so existing progress and mastery survive. Verified in-browser: an old box-5 mastered item migrates to level 2 with `masteredAt` intact; a single correct answer moves a fresh item to level 1.
- Files: new `src/lib/recall.ts` (replaces `leitner.ts`); updated `types.ts`, `xp.ts`, `session.ts`, `format.ts`, `store.ts`, `QuestionPlayer.tsx`, the learn recap, and all consumers. Tests: `recall.test.ts` replaces `leitner.test.ts`; `xp`/`session`/`format` tests updated. **60 unit tests pass**, build + lint clean, smoke test green.

This also resolves the earlier "nothing reaches Mastered" problem at its root — mastery is now two good answers away, not a ~3-week box climb.
