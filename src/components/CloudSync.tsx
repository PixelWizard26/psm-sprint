"use client";

import { useEffect, useRef } from "react";
import { useAppStore } from "@/lib/store";

/**
 * Keeps this device in step with the cloud when a sync code is set:
 *  - pulls once on load, adopting cloud data only if it's newer than local
 *  - pushes local changes up, debounced, after the user does something
 * Silent by design — failures never surface here (Settings has the manual
 * controls and error messages). Renders nothing.
 */
export function CloudSync() {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const syncId = useAppStore((s) => s.syncId);
  const localUpdatedAt = useAppStore((s) => s.localUpdatedAt);
  const pullCloud = useAppStore((s) => s.pullCloud);
  const pushCloud = useAppStore((s) => s.pushCloud);

  const pulledFor = useRef<string | null>(null);
  const pushBaseline = useRef<number | null>(null);

  // Pull once per (load × sync code).
  useEffect(() => {
    if (!hydrated || !syncId) return;
    if (pulledFor.current === syncId) return;
    pulledFor.current = syncId;
    void pullCloud();
  }, [hydrated, syncId, pullCloud]);

  // Push after changes, debounced. Skip the first observed value so simply
  // opening the app doesn't trigger an upload.
  useEffect(() => {
    if (!hydrated || !syncId) return;
    if (pushBaseline.current === null) {
      pushBaseline.current = localUpdatedAt;
      return;
    }
    if (localUpdatedAt === pushBaseline.current) return;
    const t = setTimeout(() => {
      pushBaseline.current = localUpdatedAt;
      void pushCloud();
    }, 2000);
    return () => clearTimeout(t);
  }, [localUpdatedAt, hydrated, syncId, pushCloud]);

  return null;
}
