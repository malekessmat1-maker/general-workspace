"use client";

import { useState } from "react";
import { useStore } from "zustand";
import type { RenderSpec } from "../../../sandbox/render/src/types";
import { createEditorStore, shownSpec, type EditorStore } from "@/lib/editor/store";

/**
 * The timeline being edited, with undo and redo, on the editor store (lib/editor/store.ts). `commit` records a step;
 * `preview` shows a change while a drag is under way without recording it (the drag's end commits once, so one drag
 * is one undo step). The store itself is returned too: the playhead lives there, outside React.
 */
export function useEditorHistory(initial: RenderSpec) {
  const [store] = useState<EditorStore>(() => createEditorStore(initial));
  const spec = useStore(store, shownSpec);
  const present = useStore(store, (s) => s.present);
  const version = useStore(store, (s) => s.version);
  const canUndo = useStore(store, (s) => s.past.length > 0);
  const canRedo = useStore(store, (s) => s.future.length > 0);
  const { commit, batch, preview, undo, redo, reset } = store.getState();
  return { store, spec, present, version, canUndo, canRedo, commit, batch, preview, undo, redo, reset };
}
