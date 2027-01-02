// Where the speaker is, and how to hold them in the frame.
//
// Footage is looked at a couple of times a second by a small face detector (pico.js) that runs on this computer:
// no AI is asked and nothing is sent anywhere. What it finds is kept per file as a track of boxes. From that
// track each shot gets a camera: where to aim the crop over the shot's time, so the face sits in the middle of
// the frame and on the upper third, and how far to zoom so it can. The camera holds still while the speaker
// stays within a small tolerance and makes one eased move when they shift, so it never jitters.
//
// Everything here is plain arithmetic on numbers: the same input gives the same camera on every machine.
//
// 5.1. Three things changed here, all to stop the frame moving when nobody asked it to:
//   - The camera of a shot HOLDS. It used to re-aim whenever the speaker moved six hundredths of the frame across
//     or four up and down, which for anyone who talks with their hands was every few seconds. Now a shot has one
//     framing for its whole length (where the speaker is for most of it), and moves only when they really go
//     somewhere else: further than a fifth of the frame, for longer than a couple of seconds.
//   - Shots of one recording are framed alike. Each shot used to be aimed at where the speaker was in that shot,
//     so at every jump cut the frame shifted by a few pixels. A shot whose speaker is about where they usually
//     are in the recording is now aimed at exactly the usual place, and all its shots share one zoom.
//   - The eyes are measured (vision/lploc.js), so a zoom can hold the eye-line still and a head turned away from
//     the camera can be told from one facing it. A track made by 5.1 carries them (v: 2); an older one still works.
import { unpackCascade, runCascade, clusterDetections } from './pico.js';
import { unpackLocalizer, landmarksOf } from './lploc.js';
import { upscaleCap } from '../edit/calm.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (x) => Math.round(x * 1000) / 1000;

/** How footage is looked at: a small grey copy, twice a second, keeping the surest few faces of each frame. */
export const SCAN = { width: 256, fps: 2, keep: 3, q: 6 };
/** Where a face goes in the frame: across the middle, on the upper third. */
export const FACE_AT = [0.5, 0.35];
/** How near that point the face has to be for the picture to be left exactly as it was filmed, in frame widths and heights. */
export const TOLERANCE = [0.06, 0.04];
/**
 * 5.1: how far the speaker may range within a shot, in frame widths and heights, and the shot still has ONE
 * framing. Only past this does the camera follow, and then in few, slow moves.
 */
export const HOLD = [0.2, 0.14];
/** 5.1: a shot whose speaker is this near their usual place in the recording is aimed at the usual place itself. */
export const ALIKE = [0.07, 0.06];
/** Where the eyes are in the detector's box when they were not measured: the middle across, a little above the middle down. */
export const EYES_AT = [0.5, 0.425];
/** How many numbers a face takes in a track: its box and score, then (v: 2) the two pupils and the tip of the nose. */
const FACE_W = { 1: 5, 2: 11 };

/**
 * A detector from the bytes of the cascade file.
 * detect(grey, w, h) resolves the faces in a grey image as [x0, y0, x1, y1, score] in fractions of the picture,
 * surest first. The box is the detector's window: about hairline to chin.
 */
export function createDetector(bytes, marks = null) {
  const classify = unpackCascade(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  // 5.1: with the localiser files too (`marks`: { pupil, nose } as bytes), each face also carries its two pupils
  // and the tip of its nose: [..., leftX, leftY, rightX, rightY, noseX, noseY] in fractions, zeros where not found.
  const u8 = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));
  const pupil = marks && marks.pupil ? unpackLocalizer(u8(marks.pupil)) : null;
  const nose = pupil && marks.nose ? unpackLocalizer(u8(marks.nose)) : null;
  return function detect(grey, w, h, { min = 0.11, keep = SCAN.keep, q = SCAN.q } = {}) {
    const side = Math.min(w, h);
    const image = { pixels: grey, nrows: h, ncols: w, ldim: w };
    const hits = runCascade(image, classify, { minsize: Math.max(16, Math.round(side * min)), maxsize: side * 0.98, scalefactor: 1.1, shiftfactor: 0.1 });
    return clusterDetections(hits, 0.2).filter((d) => d[3] >= q).sort((a, b) => b[3] - a[3]).slice(0, keep)
      .map(([r, c, s, score]) => {
        const box = [clamp((c - s / 2) / w, 0, 1), clamp((r - s / 2) / h, 0, 1), clamp((c + s / 2) / w, 0, 1), clamp((r + s / 2) / h, 0, 1), Math.round(score)];
        if (!pupil) return box;
        const lm = landmarksOf(pupil, nose, r, c, s, image);
        if (!lm) return [...box, 0, 0, 0, 0, 0, 0];
        const fx = (v) => clamp(v / w, 0.001, 1), fy = (v) => clamp(v / h, 0.001, 1);
        return [...box, fx(lm.left[1]), fy(lm.left[0]), fx(lm.right[1]), fy(lm.right[0]), lm.nose ? fx(lm.nose[1]) : 0, lm.nose ? fy(lm.nose[0]) : 0];
      });
  };
}

/** Grey pixels from RGBA (a canvas), for the detector. */
export function greyOf(rgba, w, h) {
  const out = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return out;
}

/**
 * The track of a file, small enough to keep: one entry per look, each a flat list of thousandths
 * [x0, y0, x1, y1, score, ...next face]. Entry i was seen at i / fps seconds.
 */
export function packTrack(frames, fps = SCAN.fps) {
  // (5.1: a track whose faces carry their eyes and nose is v: 2, eleven numbers a face; without them v: 1, five.)
  const marked = frames.some((list) => (list || []).some((b) => b.length >= 11));
  const th = (v) => Math.round((Number(v) || 0) * 1000);
  const boxes = frames.map((list) => (list || []).flatMap((b) => {
    const five = [th(b[0]), th(b[1]), th(b[2]), th(b[3]), Math.round(b[4])];
    return marked ? [...five, th(b[5]), th(b[6]), th(b[7]), th(b[8]), th(b[9]), th(b[10])] : five;
  }));
  return { v: marked ? 2 : 1, fps, n: boxes.length, found: boxes.filter((b) => b.length).length, boxes };
}

export const isTrack = (t) => !!t && (t.v === 1 || t.v === 2) && t.fps > 0 && Array.isArray(t.boxes);
/** True for a track that carries eyes and noses (made by 5.1 or later). */
export const hasMarks = (t) => isTrack(t) && t.v === 2;

/**
 * The faces seen in entry i: [[x0, y0, x1, y1, score]] in fractions; in a v: 2 track each is followed by its marks
 * [..., leftX, leftY, rightX, rightY, noseX, noseY] (zeros where they were not found).
 */
export function facesAt(track, i) {
  const b = track.boxes[i] || [];
  const w = FACE_W[track.v] || 5;
  const out = [];
  for (let k = 0; k + w - 1 < b.length; k += w) {
    const f = [b[k] / 1000, b[k + 1] / 1000, b[k + 2] / 1000, b[k + 3] / 1000, b[k + 4]];
    if (w > 5) for (let j = 5; j < w; j++) f.push(b[k + j] / 1000);
    out.push(f);
  }
  return out;
}

/** The marks of a face as facesAt gives it: { eyes: [x, y] (their middle), apart, nose: [x, y] | null }, or null when its eyes were not found. */
export function marksOf(f) {
  if (!f || f.length < 9 || !(f[5] > 0) || !(f[7] > 0)) return null;
  const eyes = [(f[5] + f[7]) / 2, (f[6] + f[8]) / 2];
  return { eyes, apart: Math.hypot(f[7] - f[5], f[8] - f[6]), nose: f[9] > 0 && f[10] > 0 ? [f[9], f[10]] : null };
}

/**
 * The eyes in a picture, from a face's box (fractions of the picture) and where in a box the eyes are (`eye`:
 * [across, down] as shares of the box; measured for a shot when its track has marks, else the usual place).
 */
export function eyePoint(box, eye = null) {
  if (!Array.isArray(box) || box.length < 4) return null;
  const e = Array.isArray(eye) && eye.length >= 2 ? eye : EYES_AT;
  return [clamp(box[0] + (box[2] - box[0]) * e[0], 0, 1), clamp(box[1] + (box[3] - box[1]) * e[1], 0, 1)];
}

/**
 * The people in a stretch of a file, each followed from look to look.
 * Resolves [{ at: [index...], box: [[x0, y0, x1, y1]...], q (score added up), size (typical height) }], the
 * most certain first. A wrong hit on a wall or a shirt shows up once or twice and is dropped; a face stays.
 */
export function peopleIn(track, t0, t1) {
  if (!isTrack(track)) return { people: [], looks: 0, i0: 0, i1: -1 };
  const i0 = clamp(Math.floor(t0 * track.fps), 0, Math.max(0, track.n - 1)), i1 = clamp(Math.ceil(t1 * track.fps), 0, track.n - 1);
  const open = [];
  for (let i = i0; i <= i1; i++) {
    const seen = facesAt(track, i);
    const used = new Set();
    for (const f of seen) {
      const cx = (f[0] + f[2]) / 2, cy = (f[1] + f[3]) / 2, size = f[3] - f[1];
      let best = null, bestD = Infinity;
      for (const p of open) {
        if (used.has(p) || i - p.at[p.at.length - 1] > Math.max(2, track.fps * 2.5)) continue;
        const l = p.box[p.box.length - 1];
        const d = Math.hypot((l[0] + l[2]) / 2 - cx, (l[1] + l[3]) / 2 - cy) / Math.max(0.02, (size + (l[3] - l[1])) / 2);
        const k = size / Math.max(0.01, l[3] - l[1]);
        if (d < 0.75 && k > 0.55 && k < 1.8 && d < bestD) { best = p; bestD = d; }
      }
      if (best) { best.at.push(i); best.box.push(f.slice(0, 4)); best.q += f[4]; best.sc.push(f[4]); best.mk.push(marksOf(f)); used.add(best); }
      else { const p = { at: [i], box: [f.slice(0, 4)], q: f[4], sc: [f[4]], mk: [marksOf(f)] }; open.push(p); used.add(p); }
    }
  }
  const looks = i1 - i0 + 1;
  const need = looks <= 2 ? 1 : Math.max(2, Math.ceil(looks * 0.2));
  const people = open
    .filter((p) => p.at.length >= need && p.q / p.at.length >= (p.at.length === 1 ? 30 : 12))
    .map((p) => ({ ...p, size: median(p.box.map((b) => b[3] - b[1])) }))
    .sort((a, b) => b.q * b.size - a.q * a.size);
  return { people, looks, i0, i1 };
}

function median(list) {
  if (!list.length) return 0;
  const s = list.slice().sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/** A person's box at every look from i0 to i1: measured where seen, on a straight line between, held at the ends. */
function fill(person, i0, i1) {
  const out = new Array(i1 - i0 + 1);
  let k = 0;
  for (let i = i0; i <= i1; i++) {
    while (k + 1 < person.at.length && person.at[k + 1] <= i) k++;
    const a = person.box[k], ia = person.at[k];
    if (i <= ia || k + 1 >= person.at.length) { out[i - i0] = a; continue; }
    const b = person.box[k + 1], ib = person.at[k + 1];
    const f = (i - ia) / (ib - ia);
    out[i - i0] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
  }
  return out;
}

/** One reading in three that jumps (a wrong hit that joined the track) is dropped: the middle of each three is kept. */
function calm(list) {
  if (list.length < 3) return list.slice();
  return list.map((v, i) => (i === 0 || i === list.length - 1 ? v : [list[i - 1], v, list[i + 1]].sort((a, b) => a - b)[1]));
}

/**
 * A camera for one axis. `xs` is where the subject is at each reading (`step` seconds apart) and `tol` how far
 * it may stray before the camera moves.
 *
 * The camera holds while the subject stays inside a band 2 * tol wide, and goes to where they settle next when
 * they leave it. It starts to move when they were last seen in the old place and arrives a moment after they
 * were first seen in the new one, so it follows and never leads. A short lean out and back is let be: the
 * camera stays where it was, and they stay within twice the tolerance. A steady drift is followed in one glide.
 *
 * Resolves knots [[t, v]]: a held stretch has a knot at each end with the same value, so the curve through
 * them (curveAt) is flat while holding and eases between holds.
 */
export function holds(xs, step, tol, { lag = 0.35, brief = 1.5, pass = 2.5 } = {}) {
  if (!xs.length) return [];
  let spans = [];
  let from = 0, lo = xs[0], hi = xs[0];
  for (let i = 1; i < xs.length; i++) {
    const nlo = Math.min(lo, xs[i]), nhi = Math.max(hi, xs[i]);
    if (nhi - nlo > 2 * tol) { spans.push({ from, to: i - 1, lo, hi }); from = i; lo = hi = xs[i]; } else { lo = nlo; hi = nhi; }
  }
  spans.push({ from, to: xs.length - 1, lo, hi });
  const mid = (s) => (s.lo + s.hi) / 2;
  const secs = (s) => (s.to - s.from + 1) * step;
  // 5.1: where the camera rests for a stretch is where they were for most of it (the median of the looks), not
  // half-way between the two ends of it: a stretch that begins while they are still arriving no longer leaves
  // them a little to one side for all the seconds that follow.
  const rest = (s) => { if (s.at != null) return s.at; const v = xs.slice(s.from, s.to + 1).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : mid(s); };
  // Out and back: a short stretch between two places that are nearly the same place.
  for (let again = true; again;) {
    again = false;
    for (let k = 1; k + 1 < spans.length; k++) {
      const a = spans[k - 1], b = spans[k], c = spans[k + 1];
      const home = (mid(a) * secs(a) + mid(c) * secs(c)) / (secs(a) + secs(c));
      if (secs(b) <= brief && Math.abs(mid(a) - mid(c)) <= tol * 0.75 && Math.max(Math.abs(b.lo - home), Math.abs(b.hi - home)) <= 2 * tol) {
        spans.splice(k - 1, 3, { from: a.from, to: c.to, lo: home - tol, hi: home + tol, at: home });
        again = true;
        break;
      }
    }
  }
  const knots = [];
  spans.forEach((s, k) => {
    const first = k === 0, last = k === spans.length - 1;
    const t0 = s.from * step, t1 = s.to * step;
    // On the way through: a short stretch between a place before and a place beyond is passed without stopping.
    const through = !first && !last && secs(s) < pass && (mid(spans[k - 1]) - mid(s)) * (mid(s) - mid(spans[k + 1])) > 0;
    const a = first ? t0 : t0 + lag, b = t1;
    if (through || b - a < 0.2) knots.push([first ? t0 : last ? Math.max(t0 + lag, t1) : (t0 + t1) / 2, through ? mid(s) : rest(s)]);
    else knots.push([a, rest(s)], [b, rest(s)]);
  });
  return knots;
}

/**
 * A smooth curve through knots [[t, v]] that never overshoots and is flat wherever two knots share a value
 * (a monotone cubic). Resolves the value at t; before the first knot and after the last it holds.
 */
export function curveAt(knots, t, col = 1) {
  const n = knots.length;
  if (!n) return 0.5;
  if (n === 1 || t <= knots[0][0]) return knots[0][col];
  if (t >= knots[n - 1][0]) return knots[n - 1][col];
  let i = 0;
  while (i < n - 2 && knots[i + 1][0] <= t) i++;
  const slope = (k) => {
    if (k < 0 || k > n - 2) return 0;
    const h = knots[k + 1][0] - knots[k][0];
    return h > 0 ? (knots[k + 1][col] - knots[k][col]) / h : 0;
  };
  // The tangent at a knot: zero at either end and wherever the curve turns or rests, else the harmonic mean of
  // the slopes either side (Fritsch and Carlson), which keeps the curve between its knots.
  const tangent = (k) => {
    if (k === 0 || k === n - 1) return 0;
    const a = slope(k - 1), b = slope(k);
    if (a * b <= 0) return 0;
    const h0 = knots[k][0] - knots[k - 1][0], h1 = knots[k + 1][0] - knots[k][0];
    const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
    return (w0 + w1) / (w0 / a + w1 / b);
  };
  const x0 = knots[i][0], x1 = knots[i + 1][0], h = x1 - x0;
  if (!(h > 0)) return knots[i + 1][col];
  const u = (t - x0) / h, y0 = knots[i][col], y1 = knots[i + 1][col], m0 = tangent(i) * h, m1 = tangent(i + 1) * h;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * m1;
}

// The curve is averaged over a fifth of a second either side, so a move also starts and stops gently
// (the curve alone is smooth in place and speed; this takes the edge off how quickly the speed builds).
const EASE = [[-0.2, 1], [-0.1, 2], [0, 3], [0.1, 2], [0.2, 1]];
const eased = (knots, t) => {
  if (knots.length < 3 && (knots.length < 2 || knots[0][1] === knots[1][1])) return knots.length ? knots[0][1] : 0.5;
  let sum = 0;
  for (const [dt, w] of EASE) sum += curveAt(knots, t + dt) * w;
  return sum / 9;
};

/** The camera's aim [x, y] at t seconds into the shot. `cam` is { x: knots, y: knots }. */
export const camAt = (cam, t) => [eased(cam.x, t), eased(cam.y, t)];

/** A box at t from key boxes [[t, x0, y0, x1, y1]], on straight lines between them. */
export function boxAt(keys, t) {
  if (!keys || !keys.length) return null;
  if (t <= keys[0][0] || keys.length === 1) return keys[0].slice(1, 5);
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last.slice(1, 5);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const a = keys[i], b = keys[i + 1], f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
  return [1, 2, 3, 4].map((k) => a[k] + (b[k] - a[k]) * f);
}

/**
 * How far the picture reaches past the frame at no zoom, across and down, for a cover fit:
 * sa is the picture's shape (width / height), fa the frame's (or box's).
 */
export const reach = (sa, fa) => (sa > fa ? [sa / fa, 1] : [1, fa / sa]);

/** The zoom needed so a point of the picture (0..1 along one axis) can sit at `to` in the frame, where the picture is `k` frames long at no zoom. */
const zoomFor = (p, to, k) => Math.max(to / Math.max(0.02, p), (1 - to) / Math.max(0.02, 1 - p)) / k;

/**
 * The most the picture is enlarged to place a face: less for small footage, which would go soft.
 * 5.1: and never so far that a zoom on top of it would take the picture past the upscale cap (edit/calm.js): a
 * file with no pixels to spare is enlarged by 8.5 % at most to place the face, which leaves a punch-in its room.
 */
export function zoomCap(mediaH, frameH, sa, fa) {
  // How many frame pixels one picture pixel already covers at no zoom.
  const base = sa > fa ? frameH / Math.max(1, mediaH) : (frameH * fa) / Math.max(1, mediaH * sa);
  return Math.round(Math.min(clamp(2.4 / Math.max(0.2, base), 1.12, 1.3), Math.max(1, upscaleCap(base) / 1.06)) * 1000) / 1000;
}
/** How many frame pixels one pixel of the file covers when the picture is fitted (cover): 1 for a file the size of the frame. */
export const fitScale = (mediaH, frameH, sa, fa) => (sa > fa ? frameH / Math.max(1, mediaH) : (frameH * fa) / Math.max(1, mediaH * sa));

/** The value a share `p` of the way through a list, smallest first (0.5 is the median). */
function part(list, p) {
  if (!list.length) return 0;
  const s = list.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
}

/**
 * 5.1: where a recording's speaker usually is, over the whole file: { x, y (the middle of their face, as shares of
 * the picture), size (its height), w (its width), share (the part of the looks they were found in), sure }.
 * null when nobody was found. Shots are aimed at this, so pieces of one recording are framed alike; and a shot the
 * detector found nobody in (they looked down, a hand was in the way) is framed as the rest are, not left unaimed.
 */
export function usualPlace(track) {
  if (!isTrack(track) || !track.n) return null;
  const { people, looks } = peopleIn(track, 0, track.n / track.fps);
  if (!people.length) return null;
  const p = people[0];
  const share = p.at.length / Math.max(1, looks);
  return {
    x: r3(median(p.box.map((b) => (b[0] + b[2]) / 2))), y: r3(median(p.box.map((b) => (b[1] + b[3]) / 2))),
    size: r3(median(p.box.map((b) => b[3] - b[1]))), w: r3(median(p.box.map((b) => b[2] - b[0]))),
    share: r3(share), sure: share >= 0.25 && p.at.length >= 4,
  };
}

/**
 * The camera for one shot.
 *   track: the file's face track.   shot: { in, len, speed } in seconds.   shape: { sa, fa, cap (most zoom), crop
 *   (true when the picture does not fit the frame and is cropped), center (true for the speaker's own shot: a
 *   picture that fits the frame is then enlarged to bring the face to its place), to (where the face goes,
 *   default FACE_AT) }.
 *   like: what the recording's shots share, so its pieces are framed alike: the zoom (a number, as before 5.1), or
 *         { z, x, y, size, w, sure } (usualZoom and usualPlace).
 * Resolves null when no one was found (and the recording has no usual place to fall back on), or
 *   { to: [x, y], z, cam: { x: knots, y: knots }, box: [[t, x0, y0, x1, y1]...], n (people), wide (they do not fit),
 *     held (the camera does not move in this shot), eye ([across, down]: where in the box the eyes were measured),
 *     assumed (nobody was found in this shot: it is framed as the recording usually is) }
 * with times in seconds from the start of the shot as it plays.
 */
export function reframe(track, shot, shape, like = 0) {
  if (!isTrack(track)) return null;
  const speed = shot.speed || 1;
  const t0 = shot.in || 0, t1 = t0 + Math.max(0.05, shot.len || 0) * speed;
  const usualAt = like && typeof like === 'object' ? like : null;
  const usualZ = usualAt ? Number(usualAt.z) || 0 : Number(like) || 0;
  const { sa, fa } = shape;
  const [kx, ky] = reach(sa, fa);
  const cap = shape.cap || 1.25;
  const { people, i0, i1 } = peopleIn(track, t0 - 0.5 / track.fps, t1 + 0.5 / track.fps);
  // Where the face goes and how far the picture is enlarged, from a face of a given size at a given height.
  const frameFor = (size, need, placed) => {
    const to = (shape.to || FACE_AT).slice();
    const usual = usualZ >= 1 && usualZ <= cap + 1e-6 ? usualZ : 0;
    let z = 1;
    // 5.1: one zoom for every shot of a recording (`usual`), so the speaker does not change size at a cut. Only a
    // recording with no usual zoom (nobody found in it as a whole) is zoomed by what this shot needs.
    if (shape.crop) z = usual || need;
    else if (shape.center) z = usual ? Math.max(1, usual) : placed ? 1 : need;
    if (z > 1 || shape.crop) {
      // (Rounded, and never past the cap by the rounding.)
      z = Math.min(Math.round(z * 100) / 100, Math.floor(cap * 1000) / 1000);
      // A face that fills much of the frame sits lower, so the top of the head stays in.
      to[1] = r3(clamp(Math.max(to[1], 0.03 + 0.6 * size * ky * z), to[1], 0.5));
    }
    return { to, z };
  };
  if (!people.length) {
    // Nobody found in this shot. A recording whose speaker is known is framed here as everywhere else in it.
    if (!usualAt || !usualAt.sure || !(usualAt.size > 0)) return null;
    const need = Math.min(cap, Math.max(1, zoomFor(usualAt.y, (shape.to || FACE_AT)[1], ky), zoomFor(usualAt.x, (shape.to || FACE_AT)[0], kx)));
    const { to, z } = frameFor(usualAt.size, need, true);
    const hw = (usualAt.w || usualAt.size * 0.75) / 2, hh = usualAt.size / 2;
    return { to, z, cam: { x: [[0, usualAt.x]], y: [[0, usualAt.y]] }, box: [[0, r3(usualAt.x - hw), r3(usualAt.y - hh), r3(usualAt.x + hw), r3(usualAt.y + hh)]], n: 1, wide: false, held: true, assumed: true };
  }
  // Who is in the shot: the surest person, and anyone else there for much of it at a comparable size.
  const main = people[0];
  const cast = people.filter((p) => p === main || (p.at.length >= main.at.length * 0.5 && p.size >= main.size * 0.5));
  const paths = cast.map((p) => fill(p, i0, i1));
  const n = i1 - i0 + 1;
  // At each look, the people in view then. Someone seen only earlier or only later in the shot is not beside
  // the others: they are the same seat at another time, and the camera is on whoever is there now.
  let together = 1;
  const all = Array.from({ length: n }, (_, i) => {
    const look = i0 + i;
    let now = cast.map((p, k) => k).filter((k) => look >= cast[k].at[0] && look <= cast[k].at[cast[k].at.length - 1]);
    if (!now.length) { const gap = (k) => Math.min(Math.abs(look - cast[k].at[0]), Math.abs(look - cast[k].at[cast[k].at.length - 1])); now = [cast.map((p, k) => k).sort((a, b) => gap(a) - gap(b))[0]]; }
    together = Math.max(together, now.length);
    const bs = now.map((k) => paths[k][i]);
    return [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3]))];
  });
  const widest = Math.max(...all.map((b) => b[2] - b[0]));
  // Two people too far apart for a crop of this shape: the caller shows the whole picture instead.
  const wide = together > 1 && widest * kx > 0.96;
  const step = 1 / track.fps / speed;       // seconds of the shot between looks
  const at = (i) => ((i0 + i) / track.fps - t0) / speed;
  const cx = calm(all.map((b) => (b[0] + b[2]) / 2)), cy = calm(all.map((b) => (b[1] + b[3]) / 2));
  // One person: the size the recording's speaker usually is, when this is them at about that size, so `to` (which
  // depends on it) is the same in every shot. Otherwise what was measured here.
  const sizeHere = median(all.map((b) => b[3] - b[1]));
  const alikeSize = together === 1 && usualAt && usualAt.size > 0 && Math.abs(sizeHere / usualAt.size - 1) < 0.25;
  const size = alikeSize ? usualAt.size : sizeHere;
  const mx = median(cx), my = median(cy);
  // Where they are for most of the shot (all but the outermost tenth of the looks each way).
  const lo = part(cx, 0.1), hi = part(cx, 0.9), loY = part(cy, 0.1), hiY = part(cy, 0.9);
  const to0 = shape.to || FACE_AT;
  const need = Math.min(cap, Math.max(1, zoomFor(my, to0[1], ky), zoomFor(lo, to0[0], kx), zoomFor(hi, to0[0], kx)));
  const placed = Math.abs(lo - to0[0]) <= TOLERANCE[0] && Math.abs(hi - to0[0]) <= TOLERANCE[0] && Math.abs(my - to0[1]) <= TOLERANCE[1];
  const { to, z } = frameFor(size, need, placed);
  const offset = at(0);
  // 5.1: the camera holds. One axis at a time: where the speaker stays within HOLD of the frame for most of the
  // shot, that axis has one value for the whole shot: the usual place of the recording when they are about there
  // (so a jump cut does not shift the frame), else the middle of where they were. Only an axis they really
  // travel along is followed, with a tolerance of half HOLD, slowly, and a short trip out and back is let be.
  const axis = (xs, a, b, m, k, usual, i) => {
    const span = (b - a) * k * z;
    if (span <= HOLD[i] + 1e-9) {
      const v = together === 1 && usual != null && Math.abs(m - usual) * k * z <= ALIKE[i] ? usual : m;
      return { knots: [[r3(offset), r3(clamp(v, 0, 1))]], held: true };
    }
    const tol = HOLD[i] / 2 / (k * z);
    return { knots: holds(xs, step, tol, { lag: 0.6, brief: 2.5, pass: 4.5 }).map(([t, v]) => [r3(t + offset), r3(clamp(v, 0, 1))]), held: false };
  };
  const ax = axis(cx, lo, hi, mx, kx, usualAt && usualAt.sure ? usualAt.x : null, 0);
  const ay = axis(cy, loY, hiY, my, ky, usualAt && usualAt.sure ? usualAt.y : null, 1);
  const cam = { x: ax.knots, y: ay.knots };
  // Where the face itself is, for the checks: a key box wherever it has moved, at most a dozen.
  const stepKeys = Math.max(1, Math.ceil(n / 12));
  const box = [];
  for (let i = 0; i < n; i += stepKeys) box.push([r3(at(i)), ...all[i].map(r3)]);
  if ((n - 1) % stepKeys) box.push([r3(at(n - 1)), ...all[n - 1].map(r3)]);
  const out = { to, z, cam, box, n: together, wide, held: ax.held && ay.held };
  // Where in the box the eyes are, when the track has them: the middle of what was measured over the shot.
  if (together === 1) {
    const rel = [];
    main.at.forEach((look, k) => {
      const mk = main.mk && main.mk[k], b = main.box[k];
      if (!mk || look < i0 || look > i1) return;
      const w = b[2] - b[0], h = b[3] - b[1];
      if (w > 0.01 && h > 0.01) rel.push([(mk.eyes[0] - b[0]) / w, (mk.eyes[1] - b[1]) / h]);
    });
    if (rel.length >= Math.max(2, Math.ceil(main.at.length * 0.3))) {
      const e = [median(rel.map((v) => v[0])), median(rel.map((v) => v[1]))];
      if (e[0] > 0.3 && e[0] < 0.7 && e[1] > 0.25 && e[1] < 0.6) out.eye = [r3(e[0]), r3(e[1])];
    }
  }
  return out;
}

/** The zoom a recording's shots share: what its speaker's usual place asks for. */
export function usualZoom(track, shape) {
  if (!isTrack(track) || !(shape.crop || shape.center)) return 0;
  const { people } = peopleIn(track, 0, track.n / track.fps);
  if (!people.length) return 0;
  const to = shape.to || FACE_AT;
  const my = median(people[0].box.map((b) => (b[1] + b[3]) / 2));
  const [kx, ky] = reach(shape.sa, shape.fa);
  // (Rounded to a hundredth, and never past the cap by the rounding.)
  const within = (z) => Math.min(Math.round(z * 100) / 100, Math.floor((shape.cap || 1.25) * 1000) / 1000);
  if (shape.crop) return within(Math.min(shape.cap || 1.25, Math.max(1, zoomFor(my, to[1], ky))));
  // A picture that fits the frame: how far to either side the speaker usually goes counts too (all but the
  // outermost tenth of the looks each way), so one zoom serves every shot of the recording and none of them
  // changes size at a cut. A speaker who is in place all through asks for no zoom at all.
  const xs = people[0].box.map((b) => (b[0] + b[2]) / 2).sort((a, b) => a - b);
  const part = (p) => xs[Math.min(xs.length - 1, Math.max(0, Math.round(p * (xs.length - 1))))];
  const x0 = part(0.1), x1 = part(0.9);
  if (Math.abs(x0 - to[0]) <= TOLERANCE[0] && Math.abs(x1 - to[0]) <= TOLERANCE[0] && Math.abs(my - to[1]) <= TOLERANCE[1]) return 1;
  return within(Math.min(shape.cap || 1.25, Math.max(1, zoomFor(my, to[1], ky), zoomFor(x0, to[0], kx), zoomFor(x1, to[0], kx))));
}
