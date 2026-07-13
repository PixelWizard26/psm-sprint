# Sprint — PSM-I exam mastery app

A private study app that teaches the 252-question PSM-I question bank until you actually know it: adaptive spaced repetition (a mastery-level streak + a forgetting-curve scheduler), escalating question formats, a realistic 80-question mock exam, and 2020-Scrum-Guide corrections pinned to every outdated question.

Everything is stored in your own browser. No accounts, no server, no analytics.

## Running it on your Mac

You only need this if you want to run the app locally instead of using the deployed Vercel site.

1. **Install Node.js** (one-time): download the LTS version from <https://nodejs.org> and run the installer.
2. **Get the code** (one-time): clone this repository, or download it as a ZIP from GitHub and unzip it.
3. **Install the app's libraries** (one-time, and again after pulling new code). In Terminal, `cd` into the project folder and run:
   ```bash
   npm install
   ```
4. **Start it:**
   ```bash
   npm run dev
   ```
   Then open <http://localhost:3000> in your browser. Press `Ctrl+C` in Terminal to stop it.

## How deployment works

Vercel is connected to this repository. Merging a pull request into `main` deploys automatically — there is no deploy command to run. Keep **Deployment Protection** on in Vercel so the URL isn't public (Project → Settings → Deployment Protection).

**This repo must stay private.** The question bank is someone else's copyrighted material; this app is for personal study only.

## Moving progress between devices

Two ways:

- **Cloud sync (seamless).** In **Settings → Cloud sync**, tap **Turn on cloud sync**. You get a private *sync code*. On your other device, open the same page, choose **Already have a sync code?**, and enter it. After that both devices stay in step automatically — study on your phone, open your laptop, pick up where you left off. There are no accounts: the sync code itself is the only key to your data, so keep it private (and save it somewhere, since it can't be recovered if lost).
- **Manual backup.** **Settings → Export progress** downloads a JSON file; **Import progress** reads one back. Good for a keepsake backup or moving without cloud sync.

### How cloud sync is wired

Progress is stored in a single locked-down table (`sprint_sync`) in a Supabase project. Row-Level Security denies all direct table access; the app can only call two `SECURITY DEFINER` functions (`sprint_pull` / `sprint_push`), each of which requires the exact secret sync code. Only your study progress is stored (mastery levels, XP, streak, badges, exam date) — no name, no email, nothing that identifies you.

The Supabase URL and **publishable** key are baked into the app as defaults. A publishable key is designed to be sent to browsers and is safe to expose; the real protection is your sync code plus RLS. To point the app at a different Supabase project, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as environment variables in Vercel (Project → Settings → Environment Variables) and redeploy.

## Project map

| Path | What it is |
|---|---|
| `data/source/…pdf` | the original question-bank PDF |
| `data/questions.json` | all 252 parsed questions — the app reads this at build time |
| `data/near_duplicates.json` | near-duplicate question pairs found during parsing |
| `scripts/parse_pdf.py` | rebuilds `questions.json` from the PDF text |
| `scripts/verify_parse.py` | checks the parse against known facts (252/181/71 etc.) |
| `scripts/review_overrides.json` | hand-review results: suspect answers, topic fixes |
| `src/lib/` | the learning engine: recall (level + forgetting curve), grading, XP, streaks, sessions |
| `src/app/` | the pages: board, learn, flashcards, exam, drill, browse, settings |
| `tests/` | unit tests (`npx vitest run`) |
| `e2e/` | browser smoke test (`npx playwright test`) |
| `PROGRESS.md` | the build log: design decisions, verification gates, flagged questions |

## Re-parsing the PDF (rarely needed)

```bash
# needs Python 3 and poppler (brew install poppler)
pdftotext -layout "data/source/Scrum Certification Questions.pdf" /tmp/scrum.txt
python3 scripts/parse_pdf.py /tmp/scrum.txt
python3 scripts/verify_parse.py   # must print "GATE A PASSED"
```

## Checks before merging changes

```bash
npx vitest run     # unit tests
npm run lint       # zero errors expected
npm run build      # must finish with zero TypeScript errors
```
