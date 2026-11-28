/**
 * The scene strip's maths (Motion editor, components/motion/SceneStrip.tsx), ported from Era's engine's preview
 * module (web/preview/scenes.js): pixels per second, zooming around the pointer, tick steps, the scene at a time.
 * Pure, so it is tested in Node.
 */

export const ZOOM_MIN = 4; // pixels per second
export const ZOOM_MAX = 400;

export function clampZoom(pps: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pps));
}

/** Pixels per second that fit `seconds` into `width` pixels. */
export function fitZoom(seconds: number, width: number): number {
  return clampZoom(width / Math.max(0.5, seconds));
}

/** Zoom by `factor`, keeping the time under `anchorPx` (pixels from the strip's start edge) where it is. */
export function zoomAt(pps: number, scroll: number, factor: number, anchorPx: number): { pps: number; scroll: number } {
  const t = (scroll + anchorPx) / pps;
  const next = clampZoom(pps * factor);
  return { pps: next, scroll: Math.max(0, t * next - anchorPx) };
}

/** A tick step (seconds) that leaves at least `minPx` pixels between labels. */
export function tickStep(pps: number, minPx = 70): number {
  for (const s of [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]) if (s * pps >= minPx) return s;
  return 600;
}

export function tickLabel(t: number): string {
  return t >= 60 ? `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}` : `${+t.toFixed(2)}s`;
}

/** The scene playing at `t` seconds (the last one that has started), or null. */
export function sceneAt<S extends { start: number }>(scenes: readonly S[], t: number): S | null {
  let hit: S | null = null;
  for (const s of scenes) if (s.start <= t + 1e-6) hit = s;
  return hit;
}
