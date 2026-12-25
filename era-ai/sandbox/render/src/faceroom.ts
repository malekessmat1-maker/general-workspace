import type { RenderSpec } from "./types";

/**
 * Keeping text and graphics off faces (Rushes arrange rule: "graphics never cover the speaker's face"). The renderer
 * fills spec.faces from the cut (src/faces.mjs) when the server asks for it (spec.avoidFaces, flag "faces"); with no
 * track every function here answers "where it always was". Pure arithmetic on fractions of the frame.
 */

/** Extra room kept around a face box (it runs hairline to chin): fractions of the frame. */
export const FACE_MARGIN = { x: 0.02, y: 0.03 };

/** A box in fractions of the frame: [x0, y0, x1, y1]. */
export type Box = [number, number, number, number];

/** Every face seen between `from` and `to` (output seconds), widened by the margin. */
export function facesIn(spec: Pick<RenderSpec, "faces">, from: number, to: number): Box[] {
  const t = spec.faces;
  if (!t || !(t.fps > 0) || !t.boxes?.length) return [];
  const a = Math.max(0, Math.floor(from * t.fps));
  const b = Math.min(t.boxes.length - 1, Math.ceil(to * t.fps));
  const out: Box[] = [];
  for (let i = a; i <= b; i++) {
    for (const f of t.boxes[i] ?? []) {
      out.push([Math.max(0, f[0] - FACE_MARGIN.x), Math.max(0, f[1] - FACE_MARGIN.y), Math.min(1, f[2] + FACE_MARGIN.x), Math.min(1, f[3] + FACE_MARGIN.y)]);
    }
  }
  return out;
}

const overlaps = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Whether a box (fractions) covers any face seen in the span. */
export function coversFace(faces: Box[], box: Box): boolean {
  return faces.some((f) => overlaps(f, box));
}

/**
 * Where a band of text `h` high (fractions), across [x0, x1], goes so it covers no face: its top, in fractions.
 * `want` is where it sits now; `lowest` the lowest top it may have (keeping clear of the captions); `highest` the
 * top of the safe area. The nearest free place to `want` wins; null when it is already clear, or nowhere is.
 */
export function freeTop(faces: Box[], want: number, h: number, x0: number, x1: number, highest: number, lowest: number): number | null {
  if (!faces.length || !coversFace(faces, [x0, want, x1, want + h])) return null;
  const gap = 0.015;
  // Candidate tops: just above and just below each face, plus the safe top and the lowest allowed.
  const tops = [highest, lowest, ...faces.flatMap((f) => [f[1] - gap - h, f[3] + gap])]
    .filter((t) => t >= highest - 1e-9 && t <= lowest + 1e-9)
    .filter((t) => !coversFace(faces, [x0, t, x1, t + h]))
    .sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
  return tops.length ? tops[0] : null;
}

/**
 * A text pop's place, given where it sits now (bottom-anchored `padBottom` px, `textH` px tall): null to leave it,
 * or the top in px to move it to.
 */
export function textPopTop(spec: Pick<RenderSpec, "faces" | "safe">, from: number, to: number, width: number, height: number, padBottom: number, textH: number, lowestPadBottom: number): number | null {
  const faces = facesIn(spec, from, to);
  if (!faces.length) return null;
  const h = textH / height;
  const want = 1 - (padBottom + textH) / height;
  // It may go no lower than the captions allow (lowestPadBottom), and no higher than the safe top.
  const lowest = 1 - (lowestPadBottom + textH) / height;
  const top = freeTop(faces, want, h, spec.safe.left, 1 - spec.safe.right, spec.safe.top, Math.max(spec.safe.top, lowest));
  return top === null ? null : top * height;
}

/**
 * A card's place (top-left by default, `cardW` x `cardH` px): null to leave it, or { left, top } in px. Tries the
 * other side first (the card keeps its height), then moving it down clear of the face.
 */
export function cardPlace(spec: Pick<RenderSpec, "faces" | "safe">, from: number, to: number, width: number, height: number, cardW: number, cardH: number, lowestTop: number): { left: number; top: number } | null {
  const faces = facesIn(spec, from, to);
  if (!faces.length) return null;
  const w = cardW / width, h = cardH / height;
  const left = spec.safe.left, top = spec.safe.top;
  if (!coversFace(faces, [left, top, left + w, top + h])) return null;
  const right = 1 - spec.safe.right - w;
  if (right > left && !coversFace(faces, [right, top, right + w, top + h])) return { left: right * width, top: top * height };
  const t = freeTop(faces, top, h, left, left + w, spec.safe.top, Math.max(spec.safe.top, lowestTop / height));
  return t === null ? null : { left: left * width, top: t * height };
}
