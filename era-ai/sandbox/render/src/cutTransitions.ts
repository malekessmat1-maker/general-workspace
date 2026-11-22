import type { CutTransitionKind, RenderSpec } from "./types";

/**
 * Transitions over cuts (the manual editor's `spec.transitions`): drawn by the overlay for HALF frames either side
 * of the cut, so they work in the overlay-only render (nothing but what goes over the footage is drawn) and in the
 * browser preview alike. Shared by Transitions.tsx (drawing) and frameKeys.ts (frames inside one are always drawn).
 * Runs in Node (type stripping): erasable types only, no imports but types.
 */
export const TRANSITION_HALF = 6;

/** Frame windows [from, until) with the cut frame, one per transition inside the video. */
export function transitionWindows(spec: Pick<RenderSpec, "transitions" | "fps" | "durationInFrames">): { from: number; until: number; cut: number; kind: CutTransitionKind }[] {
  const out: { from: number; until: number; cut: number; kind: CutTransitionKind }[] = [];
  for (const t of spec.transitions ?? []) {
    if (!t || !Number.isFinite(t.at)) continue;
    const cut = Math.round(t.at * spec.fps);
    const from = Math.max(0, cut - TRANSITION_HALF);
    const until = Math.min(spec.durationInFrames, cut + TRANSITION_HALF);
    if (until > from) out.push({ from, until, cut, kind: t.kind });
  }
  return out;
}

/** 0 at the window's edges, 1 on the cut. */
export function transitionStrength(frame: number, cut: number): number {
  return Math.max(0, 1 - Math.abs(frame - cut) / TRANSITION_HALF);
}
