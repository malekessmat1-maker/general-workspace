/**
 * The manual editor's state in one store (zustand, vanilla: no React here, so tests and any canvas can use it):
 * the spec with its history, the selection, and the playhead.
 *
 * The playhead is transient: playback writes `frame` many times a second, and nothing in React re-renders for it.
 * What draws the playhead (the timeline's line, the timecode, a Pixi or Three.js canvas) subscribes with
 * `subscribeFrame` and writes to its own DOM node or scene; actions read `getState().frame` when they run.
 * React state follows the playhead only when it stops (pause, seek), through `settle`.
 *
 * History: `commit` records a step (200 kept), `preview` shows a change while a drag is under way without recording
 * it (the drag's end commits once: one drag, one undo step), `batch` applies several changes as one step (Auto-Fix
 * All, an AI edit).
 */
import { createStore, type StoreApi } from "zustand/vanilla";
import type { RenderSpec } from "../../../sandbox/render/src/types.ts";

export const HISTORY_LIMIT = 200;

export type EditorSelection =
  | { kind: "segments" | "captions" | "scenes" | "sfx" | "transitions" | "zooms"; i: number }
  | { kind: "voiceover" | "music"; i: 0 }
  | null;

type Change = RenderSpec | ((cur: RenderSpec) => RenderSpec);

export type EditorState = {
  past: RenderSpec[];
  present: RenderSpec;
  future: RenderSpec[];
  /** A change being dragged, shown but not recorded. */
  live: RenderSpec | null;
  /** Counts recorded changes (autosave watches it). */
  version: number;
  selection: EditorSelection;
  /** The playhead, in frames. Transient: see subscribeFrame. */
  frame: number;
  playing: boolean;

  commit: (next: Change) => void;
  batch: (changes: ((cur: RenderSpec) => RenderSpec)[]) => void;
  preview: (next: RenderSpec | null) => void;
  undo: () => void;
  redo: () => void;
  reset: (spec: RenderSpec, keepUndo?: boolean) => void;
  select: (s: EditorSelection) => void;
  setFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
};

export type EditorStore = StoreApi<EditorState>;

export function createEditorStore(initial: RenderSpec): EditorStore {
  return createStore<EditorState>()((set) => ({
    past: [],
    present: initial,
    future: [],
    live: null,
    version: 0,
    selection: null,
    frame: 0,
    playing: false,

    commit: (next) =>
      set((s) => {
        const value = typeof next === "function" ? next(s.present) : next;
        if (value === s.present) return { live: null };
        return { past: [...s.past, s.present].slice(-HISTORY_LIMIT), present: value, future: [], live: null, version: s.version + 1 };
      }),
    batch: (changes) =>
      set((s) => {
        const value = changes.reduce((cur, f) => f(cur), s.present);
        if (value === s.present) return { live: null };
        return { past: [...s.past, s.present].slice(-HISTORY_LIMIT), present: value, future: [], live: null, version: s.version + 1 };
      }),
    preview: (next) => set({ live: next }),
    undo: () =>
      set((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future], live: null, version: s.version + 1 } : s)),
    redo: () =>
      set((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), live: null, version: s.version + 1 } : s)),
    reset: (spec, keepUndo = true) =>
      set((s) => ({ past: keepUndo ? [...s.past, s.present].slice(-HISTORY_LIMIT) : [], present: spec, future: [], live: null, version: s.version + 1 })),
    select: (selection) => set({ selection }),
    setFrame: (frame) => set((s) => (s.frame === frame ? s : { frame })),
    setPlaying: (playing) => set({ playing }),
  }));
}

/** The spec on screen: the one being dragged, else the recorded one. */
export const shownSpec = (s: EditorState) => s.live ?? s.present;

/**
 * Calls `fn` with the playhead (frames) whenever it moves, and once now. For drawing only: no React state. Answers
 * the unsubscribe.
 */
export function subscribeFrame(store: EditorStore, fn: (frame: number, s: EditorState) => void): () => void {
  fn(store.getState().frame, store.getState());
  return store.subscribe((s, prev) => {
    if (s.frame !== prev.frame || shownSpec(s).fps !== shownSpec(prev).fps) fn(s.frame, s);
  });
}
