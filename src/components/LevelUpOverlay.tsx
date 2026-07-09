"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

/**
 * The one orchestrated moment: on level-up, sticky notes burst off the board,
 * then the new level card slaps down. Everything else in the app stays calm.
 */
export function LevelUpOverlay({ levelName, onDone }: { levelName: string | null; onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const notes = [
    { x: -130, y: -150, r: -24, d: 0.05 },
    { x: 140, y: -120, r: 18, d: 0.1 },
    { x: -170, y: 40, r: -12, d: 0.15 },
    { x: 170, y: 70, r: 26, d: 0.2 },
    { x: -60, y: -190, r: 8, d: 0.25 },
    { x: 60, y: 150, r: -18, d: 0.3 },
    { x: -150, y: 140, r: 14, d: 0.35 },
    { x: 120, y: -40, r: -8, d: 0.4 },
  ];

  return (
    <AnimatePresence>
      {levelName && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/70 p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Level up: you are now ${levelName}`}
        >
          {!reduceMotion &&
            notes.map((n, i) => (
              <motion.div
                key={i}
                initial={{ x: 0, y: 0, rotate: 0, scale: 0.4, opacity: 0 }}
                animate={{ x: n.x, y: n.y, rotate: n.r, scale: 1, opacity: [0, 1, 1, 0] }}
                transition={{ duration: 1.1, delay: n.d, ease: "easeOut" }}
                className="absolute h-10 w-10 rounded-sm bg-sticky shadow-sticky"
                aria-hidden
              />
            ))}
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { scale: 1.6, rotate: -6, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { scale: 1, rotate: -1.5, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.15 }}
            className="w-full max-w-xs rounded-sm bg-sticky p-6 text-center text-on-accent shadow-sticky"
          >
            <p className="font-hand text-3xl leading-none">level up</p>
            <p className="mt-3 font-display text-3xl font-bold tracking-tight">{levelName}</p>
            <p className="mt-2 text-sm text-on-accent/80">The team room takes you more seriously now.</p>
            <button
              onClick={onDone}
              autoFocus
              className="mt-5 w-full rounded-lg bg-primary px-4 py-2.5 font-display font-semibold text-on-primary"
            >
              Keep going
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
