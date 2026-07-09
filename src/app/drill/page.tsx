"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { QuestionPlayer, type PlayerResult } from "@/components/QuestionPlayer";
import { questions } from "@/lib/questions";
import { weakTopics } from "@/lib/session";
import { useAppStore } from "@/lib/store";

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function DrillPage() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const [generation, setGeneration] = useState(0);
  const [done, setDone] = useState<PlayerResult[] | null>(null);

  const drill = useMemo(() => {
    if (!hydrated) return null;
    const weak = weakTopics(questions, useAppStore.getState().progress);
    const names = weak.map((t) => t.topic);
    const queue = shuffle(questions.filter((q) => names.includes(q.topic))).slice(0, 10);
    return { topics: names, queue };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, generation]);

  if (!hydrated || drill === null) {
    return <p className="py-20 text-center text-sm text-ink-soft">Finding the sore spots…</p>;
  }

  if (drill.topics.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-display text-2xl font-bold">No weak spots</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
          Every topic you’ve practiced is at 70% or better. Run a <Link href="/learn" className="text-marker underline">Learn session</Link> to
          keep covering new ground — weak topics show up here on their own.
        </p>
      </div>
    );
  }

  if (done) {
    const correct = done.filter((r) => r.correct).length;
    return (
      <div className="py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Drill done</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {correct}/{done.length} on your weakest topics. Repetition is the cure — come back tomorrow.
        </p>
        <div className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-2">
          <button
            onClick={() => {
              setDone(null);
              setGeneration((g) => g + 1);
            }}
            className="rounded-lg bg-primary px-4 py-3 font-display font-semibold text-on-primary shadow-card"
          >
            Drill again
          </button>
          <Link href="/" className="rounded-lg border border-line bg-card px-4 py-3 font-display font-semibold shadow-card">
            The board
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-3 text-sm text-ink-soft">
        Drilling: <span className="font-semibold text-ink">{drill.topics.join(", ")}</span>
      </p>
      <QuestionPlayer queue={drill.queue} onComplete={(r) => setDone(r)} />
    </div>
  );
}
