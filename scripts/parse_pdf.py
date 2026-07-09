#!/usr/bin/env python3
"""Parse the extracted PSM-I question dump text into data/questions.json.

Usage:
    pdftotext -layout "data/source/Scrum Certification Questions.pdf" /tmp/scrum.txt
    python3 scripts/parse_pdf.py /tmp/scrum.txt

The parser is deliberately strict: anything it can't classify raises rather
than being silently dropped. Verification lives in scripts/verify_parse.py.
"""
import json
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

FOOTER_RE = re.compile(r"^\s*Visit us at https?://\S+\s*$")
FRONT_MATTER_RE = re.compile(r"^\s*(Total Questions:\s*\d+|Latest Version:\s*[\d.]+)\s*$")
QUESTION_RE = re.compile(r"^\s*Question:\s*(\d+)\s*$")
# Right-aligned, so never anchor to column 0; require the line to contain
# nothing but "Answer:" plus space-separated letters (excludes prose like
# "Correct Answer: C and E" inside explanations).
ANSWER_RE = re.compile(r"^\s*Answer:\s*([A-H](?:\s+[A-H])*)\s*$")
OPTION_RE = re.compile(r"^([A-H])\.\s*(.*)$")
EXPLANATION_RE = re.compile(r"^\s*Explanation:\s*(.*)$")

CHOOSE_RE = re.compile(
    r"\(\s*choose\s+(?:the\s+best\s+)?(two|three|four|all(?:\s+that\s+apply)?|best\s+two|best\s+three|best\s+answer|\d+)",
    re.IGNORECASE,
)
CHOOSE_COUNTS = {"two": 2, "three": 3, "four": 4, "best two": 2, "best three": 3}


def clean_lines(raw: str) -> list[str]:
    lines = raw.split("\n")
    # Drop everything before the first question marker (cover page + front matter).
    first_q = next(i for i, l in enumerate(lines) if QUESTION_RE.match(l))
    lines = lines[first_q:]
    return [l for l in lines if not FOOTER_RE.match(l) and not FRONT_MATTER_RE.match(l)]


def split_blocks(lines: list[str]) -> list[tuple[int, list[str]]]:
    blocks: list[tuple[int, list[str]]] = []
    current_num: int | None = None
    current: list[str] = []
    for line in lines:
        m = QUESTION_RE.match(line)
        if m:
            if current_num is not None:
                blocks.append((current_num, current))
            current_num, current = int(m.group(1)), []
        else:
            current.append(line)
    if current_num is not None:
        blocks.append((current_num, current))
    return blocks


def parse_block(number: int, lines: list[str]) -> dict:
    text_lines: list[str] = []
    options: list[dict] = []
    correct: list[str] = []
    explanation_lines: list[str] = []
    state = "question"  # question -> options -> answered -> explanation

    for line in lines:
        stripped = line.strip()
        ans = ANSWER_RE.match(line)
        if ans and state in ("question", "options"):
            correct = ans.group(1).split()
            state = "answered"
            continue
        exp = EXPLANATION_RE.match(line)
        if exp and state == "answered":
            state = "explanation"
            if exp.group(1).strip():
                explanation_lines.append(exp.group(1).strip())
            continue
        opt = OPTION_RE.match(stripped)
        if opt and state in ("question", "options"):
            state = "options"
            options.append({"letter": opt.group(1), "text": opt.group(2).strip()})
            continue
        if not stripped:
            if state == "explanation":
                explanation_lines.append("")
            continue
        if state == "question":
            text_lines.append(stripped)
        elif state == "options":
            # Wrapped continuation of the previous option (incl. across page breaks).
            options[-1]["text"] += " " + stripped
        elif state == "explanation":
            explanation_lines.append(stripped)
        elif state == "answered":
            raise ValueError(f"Q{number}: unexpected text between Answer and Explanation: {stripped!r}")

    if state == "question":
        raise ValueError(f"Q{number}: no options or answer found")
    text = " ".join(text_lines)
    # Collapse blank-line runs in explanations into paragraph breaks.
    paragraphs, buf = [], []
    for l in explanation_lines:
        if l:
            buf.append(l)
        elif buf:
            paragraphs.append(" ".join(buf))
            buf = []
    if buf:
        paragraphs.append(" ".join(buf))
    explanation = "\n\n".join(paragraphs)

    return {
        "id": f"q-{number:03d}",
        "number": number,
        "text": text,
        "options": options,
        "correct": correct,
        "selectType": "multi" if len(correct) > 1 else "single",
        "explanation": explanation,
    }


# --- OCR / truncation repairs ------------------------------------------------
# The source PDF's pages ~30-60 (questions ~66-118) are OCR-degraded and
# several options are cut off mid-sentence in the PDF itself. Word fixes below
# are non-words that cannot appear legitimately; phrase fixes are exact strings
# reviewed against the source. Truncation completions come only from a
# near-duplicate question in the same bank, the question's own explanation, or
# a direct 2020 Scrum Guide quote — unknown endings get an ellipsis instead.
WORD_FIXES = [
    (re.compile(r"\btor\b"), "for"),
    (re.compile(r"\bot\b"), "of"),
    (re.compile(r"\bnas\b"), "has"),
    (re.compile(r"documentatiom"), "documentation"),
    (re.compile(r"conversatiom"), "conversation"),
    (re.compile(r"\bbegim\b"), "begin"),
    (re.compile(r"objecti ve"), "objective"),
]

PHRASE_FIXES = [
    ("passes ail acceptance", "passes all acceptance"),
    ("has gamed product sponsor", "has gained product sponsor"),
    ("Are mere any", "Are there any"),
    ("impediments Clocking progress", "impediments blocking progress"),
    ("How many hours Old I spend on the project yesterday", "How many hours did I spend on the project yesterday?"),
    ("win todays work negatively", "Will today's work negatively"),
    ("the sprint Goal for the Split following", "the Sprint Goal for the Sprint following"),
    ("Fulfills me same role", "fulfills the same role"),
    ("During the Sprint. Me Scrum Master's role", "During the Sprint, the Scrum Master's role"),
    ("Never am Developers on the Scrum Team share accountability", "Never. All Developers on the Scrum Team share accountability"),
    ("When Goes a Developer become accountable for the value 01 a Product BacKlog item selected for the Sprint'", "When does a Developer become accountable for the value of a Product Backlog item selected for the Sprint?"),
    ("At the Sprint Planning Evented", "At the Sprint Planning event."),
    ("accommodate more worn.", "accommodate more work."),
    ("What does n mean tor a scrum Team to be cross-function at?", "What does it mean for a Scrum Team to be cross-functional?"),
    ("all the skins necessary", "all the skills necessary"),
    ("business analysis architects", "business analysts, architects"),
    ("Sprint Is lo produce a valuable useful Inclement", "Sprint is to produce a valuable, useful Increment"),
    ("When lo release, based on this progress", "When to release, based on its progress"),
    ("the Dairy Scrum", "the Daily Scrum"),
    ("User Stones", "User Stories"),
    ("which ate a decomposition", "which are a decomposition"),
    ("Whenever ills done", "Whenever it is done"),
    ("Alter every Sprint. without exception", "After every Sprint, without exception"),
    ("After every Sprint, Without exception", "After every Sprint, without exception"),
    ("product s tree of detects", "product is free of defects"),
    ("Whenever the product is tree of defects", "Whenever the product is free of defects"),
    ("gas decided that a Sprint Retrospective", "has decided that a Sprint Retrospective"),
    ("with the order teams", "with the other teams"),
    ("It trucks the percent", "It tracks the percent"),
    ("guides the Development Team is creating a forecast", "guides the Development Team in creating a forecast"),
    ("best forecast of what is can do", "best forecast of what it can do"),
    ("Team is consultation with", "Team in consultation with"),
    ("right amount or expertise", "right amount of expertise"),
    ("The Scrum Manager is responsible, because he/she removes Impediments", "The Scrum Master is responsible, because he/she removes impediments"),
    ("During Spring Planning", "During Sprint Planning"),
    ("It is free from and designed to promote", "It is free form and designed to promote"),
    ("It is tree form and designed to promote", "It is free form and designed to promote"),
    ("Members must be stand up", "Members must stand up"),
    ("faster that new feature teams", "faster than new feature teams"),
    ("confirms to the principles", "conforms to the principles"),
    ("Opportunities to insect and adapt", "Opportunities to inspect and adapt"),
    ("set of products featured", "set of product features"),
]

# qid -> option letter -> (truncated ending, completion). "…" = ending unknown.
TRUNCATION_REPAIRS: dict[str, dict[str, tuple[str, str]]] = {
    # From this question's own explanation and its duplicate q-210.
    "q-041": {"D": ("Answer", "Answer questions from the Development Team about items in the current Sprint.")},
    "q-042": {"D": ("Answer", "Answer questions from the Development Team about items in the current Sprint.")},
    "q-045": {"B": ("and express the", "and express the …")},
    # From q-248 (same question, full text).
    "q-052": {"B": ("such as open", "such as open questions and active listening.")},
    "q-053": {"B": ("such as open", "such as open questions and active listening.")},
    # From q-034 (same question, full text).
    "q-058": {"A": ("reconciled during a", "reconciled during a hardening Sprint.")},
    "q-055": {
        "B": ("place in the Product", "place in the Product …"),
        "C": ("when things are", "when things are …"),
        "D": ("places it in the Sprint Backlog", "places it in the Sprint Backlog."),
    },
    "q-068": {"B": ("accountability for items in the", "accountability for items in the Sprint Backlog.")},
    # From q-013 (same question, full text).
    "q-091": {
        "C": ("on an on-demand basis for", "on an on-demand basis for the various Product Owners. Work order will be first in, first out."),
        "D": ("accumulate until after the last", "accumulate until after the last development Sprint. It will then be done by any available technical writers."),
    },
    "q-096": {"A": ("to meet the Sprint", "to meet the Sprint Goal.")},
    # From q-147 (same question, full text).
    "q-097": {"B": ("start the Sprint, and", "start the Sprint, and monitor progress.")},
    # From q-127 (same question, full text).
    "q-103": {
        "A": ("advanced Scrum training and then", "advanced Scrum training and then start a new Sprint."),
        "B": ("why this happened and what", "why this happened and what changes will make it less likely to recur."),
        "C": ("until an adequate number of", "until an adequate number of Product Backlog items are well enough understood."),
        "D": ("most likely to meet the Sprint Goal", "most likely to meet the Sprint Goal, create a Sprint Backlog, start the Sprint, and continue to analyze and decompose during the Sprint."),
        "E": ("analyze the Product Backlog", "analyze the Product Backlog first, and then reconvene another Sprint Planning."),
    },
    # From q-025 (same question, full text).
    "q-105": {
        "A": ("transparent for the", "transparent for the stakeholders."),
        "B": ("Developers from achieving", "Developers from achieving the Sprint Goal."),
        "C": ("what each individual has", "what each individual has done, will be doing, and what is impeding him/her."),
        "D": ("work to be undertaken next to", "work to be undertaken next to achieve the best possible progress toward the Sprint Goal."),
        "E": ("so the Scrum Master", "so the Scrum Master can plan the next day."),
    },
    # From q-086 (same question, full text).
    "q-107": {
        "B": ("have all the skills", "have all the skills necessary to create value each Sprint."),
        "C": ("business analysts, architects,", "business analysts, architects, developers, and testers who are not on the team."),
    },
    # 2020 Scrum Guide, "Definition of Done" (direct quote), plus q-034/q-058.
    "q-110": {
        "A": ("they must mutually", "they must mutually define and comply with the same Definition of Done."),
        "B": ("differences are discussed and", "differences are discussed and reconciled during a hardening Sprint."),
        "C": ("clear to all other", "clear to all other teams so the differences are known."),
    },
    "q-113": {"D": ("but it is not the", "but it is not the Developers' responsibility.")},
    # From q-032 (same question, full text).
    "q-116": {
        "C": ("before the actual feature", "before the actual feature development Sprints."),
        "D": ("addressed in early Sprints, while", "addressed in early Sprints, while always requiring at least some business functionality, no matter how small."),
    },
    "q-117": {
        "A": ("clear to all other", "clear to all other teams so the differences are known."),
        "C": ("they must mutually", "they must mutually define and comply with the same Definition of Done."),
        "D": ("differences are discussed and", "differences are discussed and reconciled during a hardening Sprint."),
    },
}


def repair_text(q: dict) -> None:
    def fix(s: str, phrases: bool) -> str:
        for rx, rep in WORD_FIXES:
            s = rx.sub(rep, s)
        if phrases:
            for find, rep in PHRASE_FIXES:
                s = s.replace(find, rep)
        return s

    q["text"] = fix(q["text"], phrases=True)
    for o in q["options"]:
        o["text"] = fix(o["text"], phrases=True)
    q["explanation"] = fix(q["explanation"], phrases=False)

    repairs = TRUNCATION_REPAIRS.get(q["id"], {})
    for letter, (ending, completion) in repairs.items():
        opt = next(o for o in q["options"] if o["letter"] == letter)
        if not opt["text"].endswith(ending):
            raise ValueError(f"{q['id']} option {letter}: expected truncated ending {ending!r}, got {opt['text']!r}")
        opt["text"] = opt["text"][: len(opt["text"]) - len(ending)] + completion


# --- Topic taxonomy (2020 Scrum Guide structure) -----------------------------
# Scored keyword rules; highest score wins. Order acts as tie-break priority.
TOPIC_RULES: list[tuple[str, list[tuple[str, int]]]] = [
    ("Definition of Done", [(r"definition of .?done.?", 6), (r"\bundone\b", 3), (r"\bdone.? increment", 3)]),
    ("Daily Scrum", [(r"daily scrum", 6), (r"stand.?up", 3), (r"15 minutes", 2)]),
    ("Sprint Planning", [(r"sprint planning", 6), (r"sprint goal is (crafted|created)", 2)]),
    ("Sprint Retrospective", [(r"retrospective", 6)]),
    ("Sprint Review", [(r"sprint review", 6), (r"\bstakeholder", 2)]),
    ("Sprint Backlog", [(r"sprint backlog", 6)]),
    ("Product Backlog", [(r"product backlog", 5), (r"backlog item", 2), (r"\brefine", 3), (r"\bgrooming\b", 3), (r"\bordering\b", 2)]),
    ("Product Goal", [(r"product goal", 6)]),
    ("Increment", [(r"\bincrement", 5), (r"\brelease", 2), (r"burn.?down", 3), (r"burn.?up", 3), (r"velocity", 2)]),
    ("Sprint", [(r"\bsprint length", 4), (r"cancel", 4), (r"time.?box", 3), (r"\bsprint\b", 1), (r"duration", 2), (r"abnormal", 3)]),
    ("Scrum Team & Accountabilities", [
        (r"product owner", 3), (r"scrum master", 3), (r"\bdevelopers\b", 2), (r"development team", 2),
        (r"self.?(manag|organiz)", 3), (r"cross.?functional", 3), (r"accountab", 3), (r"team size", 3),
        (r"servant", 3), (r"role", 2), (r"project manager", 2),
    ]),
    ("Scrum Values", [(r"scrum values", 6), (r"courage", 4), (r"commitment, focus", 5), (r"\bfocus\b.*\bopenness\b", 5), (r"\brespect\b", 3)]),
    ("Scrum Theory & Empiricism", [
        (r"empiric", 6), (r"transparen", 3), (r"inspect", 2), (r"adapt", 2), (r"\bpillars\b", 5),
        (r"lean thinking", 4), (r"framework", 2), (r"predictive|waterfall", 2), (r"complex (work|problems)", 3),
    ]),
    ("Scaling & Misc", [
        (r"multiple scrum teams", 6), (r"nexus", 6), (r"scal(e|ing)", 4), (r"several (scrum )?teams", 5),
        (r"one product", 2), (r"integrat", 2),
    ]),
]

# --- 2020-Guide terminology audit --------------------------------------------
# FLAG_TERMS decide *whether* a question is outdated (this set is hand-reviewed,
# so the current/outdated/suspect split stays stable). CORRECTIONS decide *which*
# note the badge shows, most-specific first — so the pervasive "Development Team"
# swap (last) no longer masks the rarer, more instructive gotchas. A few entries
# in CORRECTIONS are not in FLAG_TERMS (velocity, estimation, team size, the old
# "three questions"): they never flag a question on their own, they only add a
# sharper correction to a question already flagged for something else.
FLAG_TERMS: list[str] = [
    r"development team",
    r"\bstand.?up\b",
    r"\bgrooming\b",
    r"\buser stor(y|ies)\b|\bstory\b|\bstories\b",
    r"self.?organiz",
    r"servant.?leader",
    r"sprint burndown",
    r"release planning",
    r"\bsprint 0\b|sprint zero",
    r"hardening sprint",
    r"scrum of scrums",
    r"\bcommitted\b.*\bforecast|forecast\b.*\bcommit",
]

CORRECTIONS: list[tuple[str, str]] = [
    (r"hardening sprint", 'Mentions a "hardening Sprint"; the 2020 Guide has no such Sprint type — every Sprint yields a usable Increment.'),
    (r"\bsprint 0\b|sprint zero", 'Mentions "Sprint 0"; no such thing exists in Scrum — the first Sprint already produces a usable Increment.'),
    (r"release planning", 'Treats "Release Planning" as a Scrum element; it was dropped — releasing is continuous, not a Scrum event.'),
    (r"scrum of scrums", 'Uses "Scrum of Scrums"; a common scaling practice, but not part of the 2020 Scrum Guide.'),
    (r"sprint burndown", 'Names the "Sprint Burndown" as a required artifact; the 2020 Guide makes burndowns optional practices, not artifacts.'),
    (r"burn.?down chart|burn.?up chart", 'Leans on a burndown/up chart; the 2020 Guide prescribes no such chart — progress tracking is the team’s choice.'),
    (r"\bvelocity\b", 'Leans on "velocity"; it’s a popular metric but appears nowhere in the 2020 Scrum Guide.'),
    (r"story points|estimated in hours|estimate.{0,12}in hours|each task is estimated", 'Prescribes an estimation method (story points/hours); the 2020 Guide prescribes none — the Developers size work however they choose.'),
    (r"3 to 9|three to nine|seven plus or minus|plus or minus 3\b", 'Cites a 3-to-9 team size; the 2020 Guide says a Scrum Team is typically 10 or fewer people.'),
    (r"\bgrooming\b", 'Says "grooming"; the current term is Product Backlog "refinement".'),
    (r"\buser stor(y|ies)\b|\bstory\b|\bstories\b", 'Uses "Story/user stories"; the 2020 Guide only says Product Backlog items.'),
    (r"self.?organiz", 'Says "self-organizing"; the 2020 Guide switched to "self-managing".'),
    (r"servant.?leader", 'Says "servant-leader"; the 2020 Guide reframed the Scrum Master as a "true leader who serves".'),
    (r"three questions|what did (i|you) do yesterday", 'Frames the Daily Scrum around the old "three questions"; the 2020 Guide dropped that script — the Developers choose how to run it.'),
    (r"\bstand.?up\b", 'Calls the Daily Scrum a "stand-up"; the 2020 Guide never requires standing or that name.'),
    (r"\bcommitted\b.*\bforecast|forecast\b.*\bcommit", 'Blurs "commit" and "forecast"; the team forecasts the Sprint’s work, and 2020 reserves "commitment" for the Sprint Goal, Product Goal, and Definition of Done.'),
    (r"development team", 'Uses "Development Team"; the 2020 Guide replaced it with "Developers" — one Scrum Team, no sub-teams.'),
]


def classify(q: dict) -> None:
    hay = (q["text"] + " " + " ".join(o["text"] for o in q["options"])).lower()
    best_topic, best_score = "Scaling & Misc", 0
    for topic, rules in TOPIC_RULES:
        score = sum(w for pat, w in rules if re.search(pat, hay))
        if score > best_score:
            best_topic, best_score = topic, score
    q["topic"] = best_topic

    if any(re.search(pat, hay) for pat in FLAG_TERMS):
        q["guideAlignment"] = "outdated-terminology"
        for pat, reason in CORRECTIONS:
            if re.search(pat, hay):
                q["reviewFlag"] = reason
                return
        q["reviewFlag"] = "Uses 2020-outdated Scrum vocabulary."  # unreachable safety net
        return
    q["guideAlignment"] = "current"
    q["reviewFlag"] = None


def apply_overrides(questions: list[dict]) -> None:
    """Merge hand-review results (suspect answers, topic fixes) if present."""
    path = ROOT / "scripts" / "review_overrides.json"
    if not path.exists():
        return
    overrides = json.loads(path.read_text())
    by_id = {q["id"]: q for q in questions}
    for qid, patch in overrides.items():
        if qid not in by_id:
            raise KeyError(f"override for unknown question {qid}")
        by_id[qid].update(patch)


def find_near_duplicates(questions: list[dict]) -> list[tuple[str, str, float]]:
    def norm(s: str) -> str:
        return re.sub(r"[^a-z0-9 ]", "", s.lower())

    texts = [(q["id"], norm(q["text"])) for q in questions]
    dupes = []
    for i in range(len(texts)):
        for j in range(i + 1, len(texts)):
            a, b = texts[i][1], texts[j][1]
            # Cheap length pre-filter before the O(n^2) SequenceMatcher.
            if min(len(a), len(b)) / max(len(a), len(b), 1) < 0.7:
                continue
            ratio = SequenceMatcher(None, a, b).ratio()
            if ratio >= 0.92:
                dupes.append((texts[i][0], texts[j][0], round(ratio, 3)))
    return dupes


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/scrum.txt")
    lines = clean_lines(src.read_text())
    questions = [parse_block(n, block) for n, block in split_blocks(lines)]
    for q in questions:
        repair_text(q)
        classify(q)
    apply_overrides(questions)

    out = ROOT / "data" / "questions.json"
    out.write_text(json.dumps(questions, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {len(questions)} questions to {out}")

    dupes = find_near_duplicates(questions)
    dup_path = ROOT / "data" / "near_duplicates.json"
    dup_path.write_text(json.dumps([{"a": a, "b": b, "similarity": r} for a, b, r in dupes], indent=2) + "\n")
    print(f"near-duplicate pairs (similarity >= 0.92): {len(dupes)} -> {dup_path}")
    for a, b, r in dupes:
        print(f"  {a} ~ {b}  ({r})")


if __name__ == "__main__":
    main()
