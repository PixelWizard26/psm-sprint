# Project Brief: "Sprint" — a PSM-I exam mastery app

**Build this entire application in one autonomous run.** Do not stop to ask me for permission between steps. Do not ask me to confirm plans. Work through to a deployed app.

The only thing that may halt you is a **failed verification gate** (Section 8). Those are hard stops. Fix the failure, re-verify, continue.

---

## 0. Setup — do this first

You are running in the **Claude Code web sandbox** — an Anthropic-managed Linux VM working from a cloned GitHub repo. There is no Homebrew here, and no access to my personal computer.

The source PDF is **committed to this repo** at `data/source/Scrum_Certification_Questions.pdf`.

Do **not** read the PDF directly — it's 128 pages and you'll burn your context. Extract it to text first:

```bash
which pdftotext || (apt-get update && apt-get install -y poppler-utils)
pdftotext -layout data/source/Scrum_Certification_Questions.pdf /tmp/scrum.txt
```

If `apt-get` isn't available to you, fall back to Python: `pip install pdfplumber`.

Read `/tmp/scrum.txt` in slices, not all at once.

**How this ships:** you push your work to a branch and open a pull request. You cannot deploy to Vercel yourself and should not try. Vercel is already connected to this repo and deploys automatically when I merge your PR.

## 0.1 Who I am

I am a CPA and tax practitioner. I am a **beginner coder with essentially no coding skills.** I work on a Mac.

- Work autonomously, but **narrate as you go** in plain English — a running commentary I can read afterward to understand what you built.
- Before any command I'd have to run myself, tell me what it does.
- Never invent a library, API, or config option. If you're unsure it exists, check the docs or package registry.
- If something in this brief is a bad idea, say so in your commentary and do the right thing instead.

## 0.2 Guard against losing the plot

This is a long run. Maintain a `PROGRESS.md` at the repo root. After each numbered section below, append: what you finished, what verification you ran, what's left. If your context gets compacted mid-run, re-read `PROGRESS.md` and this brief before continuing. Never restart work already logged as done.

---

## 1. What we're building

A web app that helps me memorize and genuinely understand a 252-question Scrum PSM-I (Professional Scrum Master I) question bank, so I pass the real exam.

**The feel:** Duolingo's motivation loop + Quizlet/Knowt "Learn Mode" pedagogy. Modern, animated, gratifying, a little addictive. Short sessions I actually want to open. Not a boring quiz form.

**Deployment:** private GitHub repo → Vercel.

## 2. Source data — what's actually in the PDF

I inspected it already. These are facts, not estimates. **Your parser's output must match them.**

| Fact | Value |
|---|---|
| Total questions | **252** |
| Single-answer questions | **181** |
| Multi-answer questions | **71** |
| Option letters used | A through **H** (E appears 92×, F 14×, G 5×, H 1×) |
| Questions with an explanation block | Essentially all 252 |

**Structure of each question in the extracted text:**

```
Question: <n>
<question text, sometimes with "(Choose two.)" / "(Choose three.)" / "(Choose all that apply.)">
A. <option>
B. <option>
...
                                          Answer: B D
Explanation:
<one or more paragraphs>
```

### Parsing gotchas — handle every one explicitly

1. **Page footers.** Every page ends with a line like `Visit us at https://www.certschief.com/psm-i/` (127 pages) or `.../certkillers.net/...` (1 page). Strip all lines matching that pattern **before** parsing.
2. **Front matter.** Page 1 is a cover page. Page 2 begins with `Total Questions: 252` and `Latest Version: 14.0`. Strip both.
3. **Questions split across page breaks.** Answer options frequently continue *after* a footer onto the next page. **This is the single most likely way this build fails silently.** Strip footers first, then reflow, then parse.
4. **The `Answer:` line is right-aligned**, so in layout-preserving extraction it carries heavy leading whitespace. Do not anchor your regex to the start of the line.
5. **Multi-answer format** is space-separated letters: `Answer: B D`, `Answer: C D G`.
6. **Duplicate / near-duplicate questions.** Dumps repeat items with trivial rewording. Detect near-duplicates (normalized similarity ≥ 0.92) and list them in `PROGRESS.md`. Do not silently delete anything.

### Deliverable: `data/questions.json`

Write `scripts/parse_pdf.py` (Python, using the extracted text). Schema:

```json
{
  "id": "q-001",
  "number": 1,
  "text": "…",
  "options": [{ "letter": "A", "text": "…" }],
  "correct": ["B", "D"],
  "selectType": "multi",
  "explanation": "…",
  "topic": "Definition of Done",
  "guideAlignment": "current",
  "reviewFlag": null
}
```

## 3. The content-accuracy pass — do not skip

This PDF is a third-party braindump, not official Scrum.org material. Two known problems:

- **Obsolete vocabulary.** It uses "Development Team," "Sprint Burndown," "Story" — 2017 Scrum Guide language. The real PSM-I exam tests the **2020 Scrum Guide**, which uses *Developers*, *Product Goal*, *Sprint Goal*, and *Commitment*, and drops the Development-Team framing entirely.
- **Wrong answers.** Braindump answers are sometimes simply incorrect. Memorizing a wrong answer is worse than not studying.

For each question, set `guideAlignment` to `"current"`, `"outdated-terminology"`, or `"suspect-answer"`, and populate `reviewFlag` with a one-sentence reason when it isn't `"current"`. Judge against the **2020 Scrum Guide only**.

Also assign each question a `topic` from a fixed taxonomy derived from the 2020 Guide's own structure: Scrum Theory & Empiricism; Scrum Values; Scrum Team & Accountabilities; Sprint; Sprint Planning; Daily Scrum; Sprint Review; Sprint Retrospective; Product Backlog; Sprint Backlog; Increment; Definition of Done; Product Goal; Scaling & Misc.

In the app, any flagged question shows a small, calm badge with the correction — e.g. *"This dump says 'Development Team.' The 2020 Guide says 'Developers.'"* That badge is a feature: it converts the PDF's biggest liability into extra learning.

## 4. Tech stack (locked — do not substitute)

- **Next.js (App Router) + TypeScript + Tailwind CSS**
- **Framer Motion** for animation
- **Zustand** for state, persisted to **localStorage**
- **No backend. No database. No accounts. No analytics. No cookies. No telemetry.**

**Why no backend:** I collect zero personal data, so there is nothing to secure, nothing to leak, and no compliance surface. All progress lives in my browser. Add **Export progress / Import progress** buttons (download and read a JSON file) so I can move between laptop and phone without standing up a server.

Make it an installable **PWA** that works offline.

## 5. Learn Mode — the pedagogical core

This part must be right. Copy the *mechanics* of Quizlet Learn / Knowt, not the visuals.

### Mastery model

Every question has a state: `New → Learning → Familiar → Mastered`.

- **Leitner box system**, 5 boxes: box 1 = same session, box 2 = +1 day, box 3 = +3 days, box 4 = +7 days, box 5 = +21 days.
- Correct → promote one box. Wrong → demote to box 1. Always.
- "Mastered" = answered correctly in box 5, **twice, on separate days.** One lucky guess is not mastery.

### Escalating question formats

The format hardens as a question climbs:

1. **Box 1–2 — Recognition.** Multiple choice, only 4 options shown (correct + 3 distractors). Explanation revealed immediately, right or wrong.
2. **Box 3 — Full multiple choice.** All original options, no trimming.
3. **Box 4 — Reverse / concept match.** Show the correct answer, ask which scenario it applies to. Or hide the "(Choose two)" hint and require the right *count*.
4. **Box 5 — Recall.** Type-the-key-term, or "explain why the wrong answers are wrong," self-graded against the explanation text.

### Multi-select rules (71 questions depend on this)

- Display how many answers are required — **except** at box 4+, where hiding it is the challenge.
- **All-or-nothing scoring.** Partial credit teaches partial knowledge; the real exam is all-or-nothing.
- On a wrong answer: dim the correctly-chosen options, highlight the missed one in the accent color, pulse the incorrectly selected one.

### Session shape

A session is **10 questions** or **7 minutes**, whichever comes first — short enough to do in a parking lot.

Selection priority:
1. Questions due for review (box interval elapsed) — up to 6.
2. Questions from my weakest topic — up to 2.
3. New questions — the remainder.

End with a **Session Recap**: XP earned, mastery moved, one topic named as next session's focus, and the single wrong answer most worth re-reading, shown in full.

### Other modes

- **Flashcards** — swipeable; front = question, back = answer + explanation.
- **Mock Exam** — **80 questions, 60 minutes, 85% to pass** (the real PSM-I parameters). No feedback until the end. Flag-for-review. Pass/fail verdict plus per-topic breakdown.
- **Weak Spot Drill** — only topics below 70% accuracy.
- **Browse** — search and filter all 252 by topic, mastery state, and flag status.

## 6. Gamification

Motivating, not manipulative. Nothing that punishes me for taking a day off.

- **XP:** 10 per correct, +5 first-try bonus, +25 per box promotion, +100 per mastery. Wrong answers cost nothing — I'm here to learn, not to be fined.
- **Levels:** a curve, not linear. Named from Scrum's own vocabulary, not "Level 7": *Observer → Team Member → Facilitator → Coach → Scrum Master → Professional*. Level-up gets a real, orchestrated animation.
- **Daily streak**, framed as Sprints: 5 consecutive study days = one completed Sprint. Two **streak freezes** banked at all times, auto-consumed. Never show me a broken-heart guilt screen.
- **No hearts / no lives.** That mechanic punishes exploration. Skip it.
- **Badges** for real accomplishment, not grinding: *Empiricist* (100% on Scrum Theory), *Timeboxer* (finish a mock exam with >5 min to spare), *Retrospective* (master 10 questions you'd previously failed), *Definition of Done* (master every question in one topic), *Guide-Aligned* (correctly answer every outdated-terminology question).
- **Dashboard:** mastery donut, per-topic bar chart, and a Sprint-burndown-style line of questions remaining vs. days until my exam date (let me set an exam date; if unset, hide the burndown rather than faking it).

## 7. Design direction

Do a design pass *before* writing components. Write the token system into `PROGRESS.md` — palette (4–6 named hexes), a display face + body face + mono/utility face, layout concept, and one **signature element**. Then critique it against this brief, revise, and record what you changed and why. Only then build.

**Ground it in Scrum's own world:** cadence, timeboxes, cards crossing a board, burndown lines, sticky notes, the physical artifacts of a team room. That vernacular is where the good ideas live.

**Explicitly avoid these AI-design defaults:**
- Cream `#F4F1EA` background + high-contrast serif + terracotta `#D97757` accent.
- Near-black background with a single acid-green accent.
- The purple→blue gradient SaaS look.
- Generic `01 / 02 / 03` numbered section markers.
- A hero that's a big number with a small label and supporting stats.

Take **one real aesthetic risk** and justify it in one sentence in `PROGRESS.md`.

**Motion:** one orchestrated moment (the level-up, or the answer reveal) that lands hard, plus restrained micro-interactions elsewhere. Answer feedback should feel physical — a snap, not a fade. Scattered animation everywhere reads as AI-generated. Respect `prefers-reduced-motion` throughout.

**Quality floor, no announcement needed:** responsive to 375px, visible keyboard focus rings, full keyboard play (number keys 1–8 select, Enter submits, Space advances), semantic HTML, WCAG AA contrast, and never color alone for right/wrong — always pair it with an icon.

**Copy:** plain verbs, sentence case, active voice. Errors explain what broke and how to fix it. Empty states invite an action. No exclamation-mark cheerleading.

## 8. Verification gates — hard stops

You run continuously **except** at these gates. A gate that fails halts the build. Fix, re-run, proceed. Log every gate result to `PROGRESS.md`.

**Gate A — after parsing, before writing any application code.**
Run `scripts/verify_parse.py`, which must assert:
- Exactly **252** questions parsed.
- Exactly **181** with one correct answer; exactly **71** with more than one.
- Every question has ≥ 2 options and ≥ 1 correct answer.
- Every letter in `correct` exists in that question's `options`.
- `selectType == "multi"` if and only if `correct.length > 1`.
- Cross-check `selectType` against any "(Choose two/three/all)" instruction in the question text. **Any mismatch fails the gate** — a question saying "Choose two" with one answer is a parse error, not a quirk.
- No question text is under 20 characters or over 2,000 (catches truncation and run-on merges).
- No option text is empty.

Then print 5 randomly selected parsed questions in full to `PROGRESS.md` so I can spot-check them against the PDF afterward.

**Do not write a single React component until Gate A passes.** A silent parse failure produces a beautiful app that teaches me wrong answers.

**Gate B — after the Learn engine.** Vitest unit tests must pass for: the parser, Leitner promotion/demotion, multi-select all-or-nothing grading, XP math, and streak-freeze consumption. Those five are where the bugs will be.

**Gate C — before opening the PR.** `npm run build` completes with **zero TypeScript errors**. This gate is non-negotiable.

Also write one Playwright smoke test: start session → answer correctly → answer incorrectly → see recap → reload page → progress persisted. If Playwright's browser binaries can't install in this sandbox, commit the test anyway, note it in `PROGRESS.md`, and **do not let it block the PR** — the build passing is the gate, the e2e test is a bonus.

## 9. Repo, deployment, and safety

- This repo is **private** and must stay private. The question bank is someone else's copyrighted commercial product and this app is for my personal study only. Never make the repo public. Never suggest making it public.
- `.gitignore` covering `node_modules/`, `.next/`, `.env*`, `.DS_Store`. **The PDF at `data/source/` stays committed** — you need it, and the repo is private.
- Commit `data/questions.json`; the app reads it at build time.
- Work on a branch. Open a **pull request** with a plain-English description of what you built. Do not attempt to run `vercel` or deploy — I merge, Vercel deploys.
- In the PR description, remind me to turn on Vercel's **Deployment Protection** so the URL isn't publicly crawlable, and tell me where in the Vercel dashboard to find it.
- **No secrets, no API keys, no `.env` values** anywhere in this project. If you think you need one, stop and tell me why in the PR.
- Never `git push --force`. Never rewrite history. Never push to `main` directly.

## 10. Definition of done

1. All 252 questions load with correct options and answers; Gate A passed.
2. A Learn session runs on my phone in under 7 minutes and feels good.
3. Closing the browser and reopening tomorrow surfaces the right questions for review.
4. Mock exam gives a realistic 80Q/60min/85% verdict with a topic breakdown.
5. Every question with 2017-era vocabulary shows me the 2020 correction.
6. Nothing about me is stored anywhere except my own browser.
7. `README.md` explains, in plain English, how future-me runs this locally.

Finish by writing a summary in chat: what you built, what the design risk was, which questions you flagged as suspect, and anything you'd change.
