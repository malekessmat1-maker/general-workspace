// A small face detector: pico (pixel intensity comparison-based object detection) by Nenad Markus, with the
// frontal-face cascade from the same project (src/vision/facefinder.bin). It runs on grey pixels in plain
// JavaScript, the same in the app's main process, in a page and in a worker, and gives the same answer everywhere.
//
// Adapted from https://github.com/nenadmarkus/picojs (pico.js) for use as a module: typed arrays, no globals.
//
// The MIT License
//
// Copyright (c) 2013 Nenad Markus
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
 * Read a cascade file. Resolves a function (row, column, size, pixels, stride) that answers -1 for "not a face"
 * or a score above 0, the higher the surer.
 */
export function unpackCascade(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The first 8 bytes are a version number and data used while the cascade was trained.
  let p = 8;
  const depth = view.getInt32(p, true); p += 4;
  const trees = view.getInt32(p, true); p += 4;
  const leaves = 1 << depth;
  const codes = new Int8Array(trees * 4 * leaves);
  const preds = new Float32Array(trees * leaves);
  const thresh = new Float32Array(trees);
  for (let t = 0; t < trees; t++) {
    // The binary tests in the inner nodes of the tree (the first node is unused).
    const n = 4 * leaves - 4;
    for (let i = 0; i < n; i++) codes[t * 4 * leaves + 4 + i] = view.getInt8(p + i);
    p += n;
    for (let i = 0; i < leaves; i++) { preds[t * leaves + i] = view.getFloat32(p, true); p += 4; }
    thresh[t] = view.getFloat32(p, true); p += 4;
  }
  return function classify(r, c, s, pixels, ldim) {
    r = 256 * r; c = 256 * c;
    let root = 0, o = 0;
    for (let i = 0; i < trees; i++) {
      let idx = 1;
      for (let j = 0; j < depth; j++) {
        const k = root + 4 * idx;
        // ">> 8" is a whole-number division, which matters for speed here.
        idx = 2 * idx + (pixels[((r + codes[k] * s) >> 8) * ldim + ((c + codes[k + 1] * s) >> 8)] <= pixels[((r + codes[k + 2] * s) >> 8) * ldim + ((c + codes[k + 3] * s) >> 8)] ? 1 : 0);
      }
      o += preds[leaves * i + idx - leaves];
      if (o <= thresh[i]) return -1;
      root += 4 * leaves;
    }
    return o - thresh[trees - 1];
  };
}

/**
 * Slide the cascade over a grey image at every size from minsize to maxsize.
 * image: { pixels (Uint8Array), nrows, ncols, ldim }.  Resolves raw hits [row, column, size, score].
 */
export function runCascade(image, classify, { shiftfactor = 0.1, minsize = 20, maxsize = 1000, scalefactor = 1.1 } = {}) {
  const { pixels, nrows, ncols, ldim } = image;
  const out = [];
  let scale = minsize;
  while (scale <= maxsize) {
    const step = Math.max(shiftfactor * scale, 1) | 0;
    const offset = (scale / 2 + 1) | 0;
    const size = scale | 0;
    for (let r = offset; r <= nrows - offset; r += step) {
      for (let c = offset; c <= ncols - offset; c += step) {
        const q = classify(r, c, size, pixels, ldim);
        if (q > 0) out.push([r, c, scale, q]);
      }
    }
    scale *= scalefactor;
  }
  return out;
}

/** Hits that overlap are one face: each group becomes its average place and size, with the scores added up. */
export function clusterDetections(dets, iou = 0.2) {
  dets = dets.slice().sort((a, b) => b[3] - a[3]);
  const over = (a, b) => {
    const r = Math.max(0, Math.min(a[0] + a[2] / 2, b[0] + b[2] / 2) - Math.max(a[0] - a[2] / 2, b[0] - b[2] / 2));
    const c = Math.max(0, Math.min(a[1] + a[2] / 2, b[1] + b[2] / 2) - Math.max(a[1] - a[2] / 2, b[1] - b[2] / 2));
    return (r * c) / (a[2] * a[2] + b[2] * b[2] - r * c);
  };
  const taken = new Uint8Array(dets.length);
  const out = [];
  for (let i = 0; i < dets.length; i++) {
    if (taken[i]) continue;
    let r = 0, c = 0, s = 0, q = 0, n = 0;
    for (let j = i; j < dets.length; j++) {
      if (!taken[j] && over(dets[i], dets[j]) > iou) { taken[j] = 1; r += dets[j][0]; c += dets[j][1]; s += dets[j][2]; q += dets[j][3]; n++; }
    }
    out.push([r / n, c / n, s / n, q, n]);
  }
  return out;
}
