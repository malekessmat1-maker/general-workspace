// Where the eyes are, and the tip of the nose: the second small model of src/vision (5.1). The face detector
// (pico.js) says where a face is; this says where in it the pupils and the nose are, which gives three things the
// box alone cannot: the height of the eye-line (a zoom holds it still), which way the head is turned (a speaker who
// looks away from the camera for a while is offered for review) and a steadier centre for the crop.
//
// It is "pupil localisation with an ensemble of randomised trees" by Nenad Markus: a few hundred small trees that
// each compare two pixels and vote where the point is, run from a first guess a few times over, each time closer.
// The trees are in src/vision/puploc.bin (the pupils) and src/vision/lp93.bin (the nose); both ship with the app,
// run on grey pixels in plain JavaScript and need no network. Adapted from lploc.js of
// https://github.com/nenadmarkus/picojs and, for the mirrored side and the landmark's first guess, from
// https://github.com/esimov/pigo (pkg/puploc.go, pkg/flploc.go), whose cascade files these are. Both MIT.
//
// The MIT License
//
// Copyright (c) 2013 Nenad Markus (picojs, the localiser and its training)
// Copyright (c) 2018 Endre Simo (pigo, the cascade files and the landmark step)
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
// documentation files (the "Software"), to deal in the Software without restriction, including without limitation
// the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
// to permit persons to whom the Software is furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of
// the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
// THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
// CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
// IN THE SOFTWARE.

/**
 * Read a localiser file. Resolves locate(r, c, s, image, flip): from a first guess (row, column, size of the
 * region to look in) the place of the point as [row, column], in pixels of the image. `flip` mirrors the trees
 * left to right, for the same point on the other side of the face.
 */
export function unpackLocalizer(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 0;
  const stages = view.getInt32(p, true); p += 4;
  const scalemul = view.getFloat32(p, true); p += 4;
  const trees = view.getInt32(p, true); p += 4;
  const depth = view.getInt32(p, true); p += 4;
  const leaves = 1 << depth;
  const per = 4 * leaves - 4;
  if (!(stages > 0 && stages < 64 && trees > 0 && trees < 4096 && depth > 0 && depth < 16) || bytes.byteLength < 16 + stages * trees * (per + 8 * leaves)) throw new Error('That is not a localiser file.');
  const codes = new Int8Array(stages * trees * per);
  const preds = new Float32Array(stages * trees * leaves * 2);
  let ci = 0, pi = 0;
  for (let i = 0; i < stages; i++) {
    for (let j = 0; j < trees; j++) {
      for (let k = 0; k < per; k++) codes[ci++] = view.getInt8(p + k);
      p += per;
      for (let k = 0; k < leaves * 2; k++) { preds[pi++] = view.getFloat32(p, true); p += 4; }
    }
  }
  function once(r, c, s, pixels, nrows, ncols, ldim, flip) {
    let root = 0;
    const sign = flip ? -1 : 1;
    for (let i = 0; i < stages; i++) {
      let dr = 0, dc = 0;
      const si = Math.round(s);
      for (let j = 0; j < trees; j++) {
        let idx = 0;
        for (let k = 0; k < depth; k++) {
          const o = root + 4 * idx;
          const r1 = Math.min(nrows - 1, Math.max(0, (256 * (r | 0) + codes[o] * si) >> 8));
          const c1 = Math.min(ncols - 1, Math.max(0, (256 * (c | 0) + sign * codes[o + 1] * si) >> 8));
          const r2 = Math.min(nrows - 1, Math.max(0, (256 * (r | 0) + codes[o + 2] * si) >> 8));
          const c2 = Math.min(ncols - 1, Math.max(0, (256 * (c | 0) + sign * codes[o + 3] * si) >> 8));
          idx = 2 * idx + 1 + (pixels[r1 * ldim + c1] > pixels[r2 * ldim + c2] ? 1 : 0);
        }
        const lut = 2 * (trees * leaves * i + leaves * j + idx - (leaves - 1));
        dr += preds[lut];
        dc += sign * preds[lut + 1];
        root += per;
      }
      r += dr * s;
      c += dc * s;
      s *= scalemul;
    }
    return [r, c];
  }
  // The first guess is nudged a little, the same few ways every time (so the answer is the same on every
  // machine), and the middle of the answers is kept: one bad start does not move the point.
  const NUDGE = [[0, 0, 1], [-0.05, -0.05, 0.95], [0.05, 0.05, 1.05], [-0.05, 0.05, 1], [0.05, -0.05, 1], [0, -0.07, 1.04], [0, 0.07, 0.96], [-0.07, 0, 1.02], [0.07, 0, 0.98],
    [-0.03, 0.02, 1.06], [0.03, -0.02, 0.94], [0.02, 0.03, 0.99], [-0.02, -0.03, 1.01], [0.06, 0.02, 0.97], [-0.06, -0.02, 1.03]];
  const mid = (a) => { a.sort((x, y) => x - y); return a[(a.length - 1) >> 1]; };
  return function locate(r, c, s, image, flip = false) {
    const rows = [], cols = [];
    for (const [nr, nc, ns] of NUDGE) {
      const got = once(r + s * nr, c + s * nc, s * ns, image.pixels, image.nrows, image.ncols, image.ldim, flip);
      rows.push(got[0]); cols.push(got[1]);
    }
    return [mid(rows), mid(cols)];
  };
}

/**
 * The eyes and the nose of one face. `pupil` and `nose` are localisers (nose may be null); the face is where the
 * detector found it (row and column of its middle, and its size, in pixels of `image`).
 * Resolves { left: [row, col], right: [row, col], nose: [row, col] | null }: `left` is the eye on the left of the
 * picture. Where the two eyes come out at the same place or the wrong way round, null: nothing was found.
 */
export function landmarksOf(pupil, nose, r, c, s, image) {
  // Where the eyes of a face of this size usually are: a little above the middle, a sixth of the size either side.
  const left = pupil(r - 0.075 * s, c - 0.175 * s, 0.35 * s, image, false);
  const right = pupil(r - 0.075 * s, c + 0.175 * s, 0.35 * s, image, false);
  const d = Math.hypot(left[0] - right[0], left[1] - right[1]);
  if (!(d > s * 0.18 && d < s * 0.75) || right[1] <= left[1]) return null;
  let tip = null;
  if (nose) {
    // The landmark's first guess is set from the eyes: below their middle, in a region three times their distance.
    const mr = (left[0] + right[0]) / 2, mc = (left[1] + right[1]) / 2;
    const a = nose(mr + 0.25 * d, mc + 0.15 * d, 3 * d, image, false);
    const b = nose(mr + 0.25 * d, mc - 0.15 * d, 3 * d, image, true);
    tip = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!(tip[0] > mr && tip[0] < mr + d * 1.4)) tip = null;
  }
  return { left, right, nose: tip };
}
