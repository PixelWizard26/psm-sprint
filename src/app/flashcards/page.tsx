"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StickyNote } from "@/components/StickyNote";
import { stripChooseHint } from "@/lib/format";
import { isDue } from "@/lib/leitner";
import { questions } from "@/lib/questions";
import { useAppStore } from "@/lib/store";
import type { Question } from "@/lib/types";

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const DECK_SIZE = 20;

export default function FlashcardsPage() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const reduceMotion = useReducedMotion();

  const deck = useMemo<Question[] | null>(() => {
    if (!hydrated) return null;
    const progress = useAppStore.getState().progress;
    // eslint-disable-next-line react-hooks/purity -- the deck is intentionally shuffled once per visit
    const now = Date.now();
    const due = questions.filter((q) => isDue(progress[q.id], now));
    const rest = shuffle(questions.filter((q) => !due.includes(q)));
    return [...shuffle(due), ...rest].slice(0, DECK_SIZE);
  }, [hydrated]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") {
        setIndex((i) => Math.min((deck?.length ?? 1) - 1, i + 1));
        setFlipped(false);
      } else if (e.key === "ArrowLeft") {
        setIndex((i) => Math.max(0, i - 1));
        setFlipped(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deck]);

  if (!hydrated || deck === null) {
    return <p className="py-20 text-center text-sm text-ink-soft">Shuffling the deck…</p>;
  }

  const card = deck[index];
  const atEnd = index === deck.length - 1;

  const next = () => {
    if (!atEnd) {
      setIndex(index + 1);
      setFlipped(false);
    }
  };
  const prev = () => {
    if (index > 0) {
      setIndex(index - 1);
      setFlipped(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between font-util text-xs text-ink-soft">
        <span>
          card {index + 1} / {deck.length}
        </span>
        <span>{card.topic}</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.button
          key={`${card.id}-${flipped}`}
          initial={reduceMotion ? false : { rotateY: flipped ? -90 : 90, opacity: 0.5 }}
          animate={{ rotateY: 0, opacity: 1 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          drag={reduceMotion ? false : "x"}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.6}
          onDragEnd={(_, info) => {
            if (info.offset.x < -80) next();
            else if (info.offset.x > 80) prev();
          }}
          onClick={() => setFlipped(!flipped)}
          className="block min-h-72 w-full cursor-pointer rounded-xl border border-line bg-card p-5 text-left shadow-card"
          aria-label={flipped ? "Card back: answer. Tap to see the question." : "Card front: question. Tap to reveal the answer."}
        >
          {!flipped ? (
            <>
              <p className="font-util text-xs uppercase tracking-wide text-ink-soft">Question</p>
              <p className="mt-3 font-display text-lg font-semibold leading-snug">{stripChooseHint(card.text)}</p>
              <ul className="mt-4 space-y-1.5 text-sm text-ink-soft">
                {card.options.map((o) => (
                  <li key={o.letter}>
                    {o.letter}. {o.text}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="font-util text-xs uppercase tracking-wide text-ink-soft">Answer</p>
              <ul className="mt-3 space-y-1.5">
                {card.options
                  .filter((o) => card.correct.includes(o.letter))
                  .map((o) => (
                    <li key={o.letter} className="rounded-md bg-confirm-pale px-2.5 py-1.5 text-[15px] font-medium">
                      ✓ {o.letter}. {o.text}
                    </li>
                  ))}
              </ul>
              {card.explanation && (
                <p className="mt-4 max-h-48 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-ink-soft">{card.explanation}</p>
              )}
              {card.reviewFlag && (
                <div className="mt-4">
                  <StickyNote alignment={card.guideAlignment} reason={card.reviewFlag} />
                </div>
              )}
            </>
          )}
        </motion.button>
      </AnimatePresence>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button onClick={prev} disabled={index === 0} className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold shadow-card disabled:opacity-40">
          ← Back
        </button>
        <button onClick={() => setFlipped(!flipped)} className="rounded-lg bg-primary px-4 py-2.5 font-display font-semibold text-on-primary shadow-card">
          Flip
        </button>
        {atEnd ? (
          <Link href="/" className="rounded-lg border border-line bg-card px-4 py-2.5 text-center font-display font-semibold shadow-card">
            Done
          </Link>
        ) : (
          <button onClick={next} className="rounded-lg border border-line bg-card px-4 py-2.5 font-display font-semibold shadow-card">
            Next →
          </button>
        )}
      </div>
      <p className="mt-3 hidden text-center font-util text-[11px] text-ink-faint sm:block">swipe or ← → to move · Space flips</p>
    </div>
  );
}
