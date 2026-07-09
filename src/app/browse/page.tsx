"use client";

import { useMemo, useState } from "react";
import { StickyNote } from "@/components/StickyNote";
import { masteryState } from "@/lib/leitner";
import { activeTopics, questions } from "@/lib/questions";
import { useAppStore } from "@/lib/store";
import type { MasteryState } from "@/lib/types";

const MASTERY_LABEL: Record<MasteryState, string> = {
  new: "Not started",
  learning: "Learning",
  familiar: "Familiar",
  mastered: "Mastered",
};

const MASTERY_CHIP: Record<MasteryState, string> = {
  new: "bg-board text-ink-soft border-line",
  learning: "bg-marker-pale text-ink border-marker-soft",
  familiar: "bg-marker text-on-primary border-marker",
  mastered: "bg-sticky text-on-accent border-sticky-deep",
};

export default function BrowsePage() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const progress = useAppStore((s) => s.progress);
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("all");
  const [mastery, setMastery] = useState("all");
  const [flag, setFlag] = useState("all");

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (topic !== "all" && q.topic !== topic) return false;
      if (mastery !== "all" && masteryState(progress[q.id]) !== mastery) return false;
      if (flag !== "all" && q.guideAlignment !== flag) return false;
      if (
        needle &&
        !q.text.toLowerCase().includes(needle) &&
        !q.options.some((o) => o.text.toLowerCase().includes(needle))
      )
        return false;
      return true;
    });
  }, [search, topic, mastery, flag, progress]);

  if (!hydrated) return <p className="py-20 text-center text-sm text-ink-soft">Opening the drawer…</p>;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">Browse</h1>
        <p className="mt-1 text-sm text-ink-soft">All 252 questions, with answers on tap. Searching is studying too.</p>
      </header>

      <div className="space-y-2 rounded-xl border border-line bg-card p-3 shadow-card">
        <label className="block">
          <span className="sr-only">Search question text</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search question or option text"
            className="w-full rounded-lg border border-line bg-board px-3 py-2 text-sm placeholder:text-ink-faint"
          />
        </label>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <label>
            <span className="sr-only">Filter by topic</span>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full rounded-lg border border-line bg-board px-2 py-2 text-xs">
              <option value="all">Every topic</option>
              {activeTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by mastery</span>
            <select value={mastery} onChange={(e) => setMastery(e.target.value)} className="w-full rounded-lg border border-line bg-board px-2 py-2 text-xs">
              <option value="all">Any mastery</option>
              <option value="new">Not started</option>
              <option value="learning">Learning</option>
              <option value="familiar">Familiar</option>
              <option value="mastered">Mastered</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by Guide flag</span>
            <select value={flag} onChange={(e) => setFlag(e.target.value)} className="w-full rounded-lg border border-line bg-board px-2 py-2 text-xs">
              <option value="all">Any flag</option>
              <option value="current">Guide-aligned</option>
              <option value="outdated-terminology">Outdated wording</option>
              <option value="suspect-answer">Suspect answer</option>
            </select>
          </label>
        </div>
      </div>

      <p className="font-util text-xs text-ink-soft">{filtered.length} of {questions.length}</p>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-center text-sm text-ink-soft shadow-card">
          Nothing matches those filters. Clear one and try again.
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((q) => {
            const state = masteryState(progress[q.id]);
            return (
              <li key={q.id}>
                <details className="group rounded-xl border border-line bg-card shadow-card">
                  <summary className="flex cursor-pointer items-start gap-3 p-4">
                    <span className={`mt-0.5 shrink-0 rounded border px-1.5 py-0.5 font-util text-[10px] ${MASTERY_CHIP[state]}`}>
                      {MASTERY_LABEL[state]}
                    </span>
                    <span className="text-sm font-medium leading-snug">
                      <span className="mr-1.5 font-util text-xs text-ink-faint">{q.number}.</span>
                      {q.text}
                      {q.guideAlignment !== "current" && (
                        <span className="ml-1.5 align-middle font-hand text-base text-sticky-deep" title={q.guideAlignment}>
                          ✎
                        </span>
                      )}
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-line p-4">
                    <ul className="space-y-1.5 text-sm">
                      {q.options.map((o) => (
                        <li
                          key={o.letter}
                          className={`rounded-md px-2.5 py-1.5 ${q.correct.includes(o.letter) ? "bg-confirm-pale font-medium" : "text-ink-soft"}`}
                        >
                          {q.correct.includes(o.letter) ? "✓ " : ""}
                          {o.letter}. {o.text}
                        </li>
                      ))}
                    </ul>
                    {q.explanation && <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">{q.explanation}</p>}
                    {q.reviewFlag && <StickyNote alignment={q.guideAlignment} reason={q.reviewFlag} />}
                    <p className="font-util text-xs text-ink-faint">{q.topic}</p>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
