"use client";

import { useCallback, useEffect, useState } from "react";
import { BRIEF_STORAGE_KEY, type Brief, briefSchema } from "@/lib/brief";

/** Reads the saved style brief from localStorage (null if none or invalid). */
export function loadBrief(): Brief | null {
  try {
    const raw = localStorage.getItem(BRIEF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = briefSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveBrief(brief: Brief | null): void {
  try {
    if (brief) localStorage.setItem(BRIEF_STORAGE_KEY, JSON.stringify(brief));
    else localStorage.removeItem(BRIEF_STORAGE_KEY);
  } catch {
    /* storage unavailable — brief still lives in memory for this visit */
  }
}

/** Saved brief, available after mount. `ready` is false during SSR/first paint. */
export function useStoredBrief() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    setBrief(loadBrief());
    setReady(true);
  }, []);
  const update = useCallback((next: Brief | null) => {
    setBrief(next);
    saveBrief(next);
  }, []);
  return { brief, ready, update };
}
