// Where a picture lands in its box. One piece of arithmetic, used by the drawing code, by the checks
// (is a face inside the crop, do words sit on it) and by the editor's pass (where to aim a crop).
// A picture is only ever scaled by one number: its shape cannot change.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * sa: the picture's width / height.  box: { x, y, w, h }.  fit: 'cover' | 'contain'.
 * mv: { s (zoom), fx, fy (the point of the picture to keep in view, 0..1), ax, ay (where in the box that point
 *       goes, 0..1: the middle unless given), ox, oy (drift, in box widths),
 *       lock ({ x, y, k }: a point of the picture, the eyes, that stays where it is on screen while the picture
 *       is enlarged k times; `s` already includes k) }.
 * Resolves { x, y, w, h }: the rectangle the whole picture is drawn into (it may extend past the box).
 */
export function placePicture(sa, box, fit, mv = {}) {
  const bx = box.x, by = box.y, bw = box.w, bh = box.h;
  const ba = bw / bh;
  let dw, dh;
  // cover: the picture's short side meets the box, the rest is cropped. contain: its long side does, and bars remain.
  if ((fit !== 'contain') === (sa > ba)) { dh = bh; dw = bh * sa; } else { dw = bw; dh = bw / sa; }
  const s = mv.s || 1;
  const ox = (mv.ox || 0) * bw, oy = (mv.oy || 0) * bh;
  // 5.1, the eye-line lock: place the picture as it is before the zoom, see where the eyes are, and enlarge it
  // about that point. With s the zoom and y the eyes' height from the middle of the frame this is the move
  // (1 - s) * y that keeps the eye-line still; across, the same keeps the face from sliding sideways.
  const lock = fit !== 'contain' && mv.lock && mv.lock.k > 1 ? mv.lock : null;
  if (lock) {
    const k = lock.k;
    const b = placePicture(sa, box, fit, { ...mv, s: s / k, lock: null });
    const ex = b.x + lock.x * b.w, ey = b.y + lock.y * b.h;
    const w = b.w * k, h = b.h * k;
    let x = ex - lock.x * w, y = ey - lock.y * h;
    // (The box stays covered: a face at the very edge of the picture cannot be held where it was.)
    x = w >= bw ? Math.min(bx, Math.max(bx + bw - w, x)) : bx + (bw - w) / 2;
    y = h >= bh ? Math.min(by, Math.max(by + bh - h, y)) : by + (bh - h) / 2;
    return { x, y, w, h };
  }
  const w = dw * s, h = dh * s;
  let x, y;
  if (fit !== 'contain') {
    // The focus point goes to its place in the box (the middle, or the upper third for a face); then the picture
    // slides back just far enough that no part of the box is left uncovered. A subject off to one side is
    // centred as far as the picture allows, and a zoom closes in on the subject rather than on the middle.
    const fx = mv.fx == null ? 0.5 : mv.fx, fy = mv.fy == null ? 0.5 : mv.fy;
    const ax = mv.ax == null ? 0.5 : mv.ax, ay = mv.ay == null ? 0.5 : mv.ay;
    x = bx + bw * ax - fx * w + ox;
    y = by + bh * ay - fy * h + oy;
    x = w >= bw ? Math.min(bx, Math.max(bx + bw - w, x)) : bx + (bw - w) / 2;
    y = h >= bh ? Math.min(by, Math.max(by + bh - h, y)) : by + (bh - h) / 2;
  } else {
    x = bx + (bw - w) / 2 + ox;
    y = by + (bh - h) / 2 + oy;
  }
  return { x, y, w, h };
}

/**
 * The shape (width / height) of the box a layout gives a clip, for a frame of shape fa. The same boxes as the
 * compositor's boxFor: the editor's pass needs only their shape, to aim a crop.
 */
export function layoutAspect(layout, fa) {
  const portrait = fa < 1 / 1.2;
  switch (layout) {
    case 'split-top': case 'split-bottom': return fa * 2;
    case 'split-left': case 'split-right': return fa / 2;
    case 'pip': return portrait ? 0.8 : 16 / 9;
    case 'card': return portrait ? 1 / 0.72 : 16 / 9;
    case 'glass': return portrait ? 1 / 0.8 : 16 / 9;
    // 4.4
    case 'print': return portrait ? 1 / 0.86 : 1 / 0.75;
    case 'panel': return portrait ? 1 / 0.8 : 16 / 9;
    case 'screen': return portrait ? 1 / 0.64 : 16 / 9;
    default: return fa;
  }
}

/** A box given as fractions of the picture [x0, y0, x1, y1], in the coordinates of the frame. */
export const boxToFrame = (b, at) => [at.x + b[0] * at.w, at.y + b[1] * at.h, at.x + b[2] * at.w, at.y + b[3] * at.h];

export const boxJoin = (list) => (list.length ? [Math.min(...list.map((b) => b[0])), Math.min(...list.map((b) => b[1])), Math.max(...list.map((b) => b[2])), Math.max(...list.map((b) => b[3]))] : null);

/** A box from an AI or a file, made safe: four numbers from 0 to 1 with room inside, or null. */
export function cleanBox(v) {
  if (!Array.isArray(v) || v.length < 4) return null;
  const n = v.slice(0, 4).map((x) => Number(x));
  if (n.some((x) => !isFinite(x))) return null;
  // Some models answer in thousandths or percent.
  const k = Math.max(...n) > 100 ? 1000 : Math.max(...n) > 1.5 ? 100 : 1;
  let [x0, y0, x1, y1] = n.map((x) => clamp(x / k, 0, 1));
  if (x1 < x0) [x0, x1] = [x1, x0];
  if (y1 < y0) [y0, y1] = [y1, y0];
  if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return null;
  const r = (x) => Math.round(x * 1000) / 1000;
  return [r(x0), r(y0), r(x1), r(y1)];
}

/**
 * Where to aim a crop so the people (or the subject) are in it.
 * boxes: fractions of the picture. sa: picture shape, fa: frame shape.
 * Resolves { focus: [x, y], fits } where `fits` is false when they cannot all be kept in a crop of this shape.
 */
export function aimFor(boxes, sa, fa) {
  const all = boxJoin(boxes || []);
  if (!all) return null;
  const cx = (all[0] + all[2]) / 2, cy = (all[1] + all[3]) / 2;
  // How much of the picture a cover crop keeps, across and down.
  const keepW = sa > fa ? fa / sa : 1, keepH = sa > fa ? 1 : sa / fa;
  const fits = all[2] - all[0] <= keepW * 1.02 && all[3] - all[1] <= keepH * 1.02;
  const r = (x) => Math.round(x * 1000) / 1000;
  return { focus: [r(clamp(cx, 0, 1)), r(clamp(cy, 0, 1))], fits };
}
