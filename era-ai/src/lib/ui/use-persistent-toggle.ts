"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

const EVENT = "era-pref-change";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** A boolean UI preference (a panel shown or hidden) kept in localStorage across visits. */
export function usePersistentToggle(key: string, initial: boolean): [boolean, (next?: boolean) => void] {
  const saved = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = saved === "1" ? true : saved === "0" ? false : initial;
  const set = useCallback(
    (next?: boolean) => {
      const cur = read(key);
      const curValue = cur === "1" ? true : cur === "0" ? false : initial;
      const v = typeof next === "boolean" ? next : !curValue;
      try {
        localStorage.setItem(key, v ? "1" : "0");
      } catch {}
      window.dispatchEvent(new Event(EVENT));
    },
    [key, initial],
  );
  return [value, set];
}

/** Ctrl/Cmd + key (e.g. "b"), as in most apps. */
export function useModKey(key: string, handler: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      e.preventDefault();
      handler();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, handler]);
}
