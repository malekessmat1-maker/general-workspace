"use client";

import { useCallback, useState } from "react";
import type { RenderSpec } from "../../../sandbox/render/src/types";

const LIMIT = 200;

/**
 * The timeline being edited, with undo and redo. `commit` records a step; `preview` shows a change while a drag is
 * under way without recording it (the drag's end commits once, so one drag is one undo step).
 */
export function useEditorHistory(initial: RenderSpec) {
  const [state, setState] = useState<{ past: RenderSpec[]; present: RenderSpec; future: RenderSpec[]; live: RenderSpec | null; version: number }>(
    () => ({ past: [], present: initial, future: [], live: null, version: 0 }),
  );

  const commit = useCallback((next: RenderSpec | ((cur: RenderSpec) => RenderSpec)) => {
    setState((s) => {
      const value = typeof next === "function" ? next(s.present) : next;
      if (value === s.present) return { ...s, live: null };
      return { past: [...s.past, s.present].slice(-LIMIT), present: value, future: [], live: null, version: s.version + 1 };
    });
  }, []);

  const preview = useCallback((next: RenderSpec | null) => setState((s) => ({ ...s, live: next })), []);

  const undo = useCallback(() => {
    setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future], live: null, version: s.version + 1 } : s));
  }, []);

  const redo = useCallback(() => {
    setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), live: null, version: s.version + 1 } : s));
  }, []);

  /** Starts over from a spec (a new version from the AI, or a restored draft), keeping the old one undoable. */
  const reset = useCallback((spec: RenderSpec, keepUndo = true) => {
    setState((s) => ({ past: keepUndo ? [...s.past, s.present].slice(-LIMIT) : [], present: spec, future: [], live: null, version: s.version + 1 }));
  }, []);

  return {
    spec: state.live ?? state.present,
    present: state.present,
    version: state.version,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    commit,
    preview,
    undo,
    redo,
    reset,
  };
}
