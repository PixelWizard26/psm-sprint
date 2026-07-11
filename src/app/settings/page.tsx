"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CloudSyncPanel } from "@/components/CloudSyncPanel";
import { useAppStore } from "@/lib/store";

export default function SettingsPage() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const examDate = useAppStore((s) => s.examDate);
  const setExamDate = useAppStore((s) => s.setExamDate);
  const exportState = useAppStore((s) => s.exportState);
  const importState = useAppStore((s) => s.importState);
  const resetAll = useAppStore((s) => s.resetAll);
  const syncId = useAppStore((s) => s.syncId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!hydrated) return <p className="py-20 text-center text-sm text-ink-soft">One moment…</p>;

  const download = () => {
    const blob = new Blob([exportState()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sprint-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ kind: "ok", text: "Progress downloaded. Import it on your other device." });
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const result = importState(text);
    setMessage(
      result.ok
        ? { kind: "ok", text: "Progress imported. The board is up to date." }
        : { kind: "error", text: result.error ?? "Import failed." },
    );
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {syncId
            ? "Your progress lives in this browser and is backed up to the cloud under your private sync code."
            : "Your progress lives in this browser. Turn on cloud sync to carry it between devices."}
        </p>
      </header>

      <CloudSyncPanel />

      <section className="rounded-xl border border-line bg-card p-5 shadow-card">
        <h2 className="font-display font-semibold">Exam date</h2>
        <p className="mt-1 text-sm text-ink-soft">Powers the burndown chart on the board. Leave it empty to hide the chart.</p>
        <div className="mt-3 flex items-center gap-2">
          <label className="flex-1">
            <span className="sr-only">Exam date</span>
            <input
              type="date"
              value={examDate ?? ""}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setExamDate(e.target.value || null)}
              className="w-full rounded-lg border border-line bg-board px-3 py-2 text-sm"
            />
          </label>
          {examDate && (
            <button onClick={() => setExamDate(null)} className="rounded-lg border border-line bg-card px-3 py-2 text-sm">
              Clear
            </button>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-card p-5 shadow-card">
        <h2 className="font-display font-semibold">Manual backup</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Export downloads a JSON file of your progress; import reads one back. Handy for a keepsake backup or moving without cloud sync.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={download} className="rounded-lg bg-primary px-4 py-2.5 font-display font-semibold text-on-primary shadow-card">
            Export progress
          </button>
          <button onClick={() => fileRef.current?.click()} className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold shadow-card">
            Import progress
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Choose a progress file to import"
            onChange={(e) => onImport(e.target.files?.[0])}
          />
        </div>
        {message && (
          <p role="status" className={`mt-3 rounded-lg p-2.5 text-sm ${message.kind === "ok" ? "bg-confirm-pale" : "bg-flag-pale"}`}>
            {message.text}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-line bg-card p-5 shadow-card">
        <h2 className="font-display font-semibold">Official sources</h2>
        <p className="mt-1 text-sm text-ink-soft">
          This bank is a third-party dump. When a question and its badge disagree, these are the ground truth — and the Scrum Open is the
          best free gauge of exam readiness.
        </p>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <a href="https://scrumguides.org/scrum-guide.html" target="_blank" rel="noopener noreferrer" className="font-medium text-marker underline">
              The 2020 Scrum Guide →
            </a>
            <span className="text-ink-soft"> — the ~13-page source of truth the exam tests.</span>
          </li>
          <li>
            <a href="https://www.scrum.org/open-assessments/scrum-open" target="_blank" rel="noopener noreferrer" className="font-medium text-marker underline">
              Scrum Open assessment →
            </a>
            <span className="text-ink-soft"> — free, unlimited, official practice questions from Scrum.org.</span>
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-card p-5 shadow-card">
        <h2 className="font-display font-semibold">Start over</h2>
        <p className="mt-1 text-sm text-ink-soft">Wipes all progress, XP, streaks, and badges from this browser. Export first if in doubt.</p>
        {confirmReset ? (
          <div className="mt-3 rounded-lg border border-flag bg-flag-pale p-3 text-sm">
            <p>This deletes everything. There is no undo.</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  resetAll();
                  setConfirmReset(false);
                  setMessage({ kind: "ok", text: "Fresh board. Everything starts at zero." });
                }}
                className="rounded-lg bg-flag px-4 py-2 font-display font-semibold text-on-primary"
              >
                Delete it all
              </button>
              <button onClick={() => setConfirmReset(false)} className="rounded-lg border border-line bg-card px-4 py-2 font-display font-semibold">
                Keep my progress
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="mt-3 rounded-lg border border-flag px-4 py-2.5 font-display font-semibold text-flag">
            Reset everything
          </button>
        )}
      </section>

      <p className="text-xs text-ink-faint">
        Privacy: no accounts, no analytics, no cookies, no telemetry. Your progress lives in this browser. If you turn on cloud sync, only
        your study progress (boxes, XP, streak, badges, exam date) is stored under your private sync code — no name, no email, nothing that
        identifies you. <Link href="/" className="text-marker underline">Back to the board</Link>
      </p>
    </div>
  );
}
