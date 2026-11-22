// The speaker cut out of a frame of their footage, as a sticker: a PNG with transparency and a white edge, for the
// pro short-form "cutout" scene (ProShort.tsx). Two passes on the CPU with ONNX Runtime (MIT):
//   1. U²-Net (the small "u2netp" model, Apache-2.0, github.com/xuebinqin/U-2-Net) finds the person in the whole frame.
//   2. MODNet (portrait matting, Apache-2.0, github.com/ZHKKKe/MODNet) mattes just the person's box, upscaled 2× when
//      the footage is under 720p, so the edge is drawn from far more pixels. Its matte stays inside the U²-Net mask
//      (no stray blobs), keeps only the largest connected part (things not touching the person go), gets the legs of a
//      full figure back from U²-Net's solid core (a portrait matte thins out below the waist), and is snapped to the
//      picture's own edges with a guided filter (He et al.) on its luma.
// Without MODNet the first pass alone makes the sticker, as before.
//
// Both are optional: setup.sh installs onnxruntime-node and downloads the model when it can. Without them (or on any
// failure) cutoutSticker returns null and the renderer draws the scene as word cards instead, so a render never fails
// because of a cut-out.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Where setup.sh puts the model (next to the renderer), or ERA_CUTOUT_MODEL. */
export const MODEL = process.env.ERA_CUTOUT_MODEL || path.join(HERE, "..", "models", "u2netp.onnx");
export const MATTE_MODEL = process.env.ERA_MATTE_MODEL || path.join(HERE, "..", "models", "modnet.onnx");
const S = 320; // the model's input size
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

let session = null;
async function model() {
  if (session) return session;
  if (!existsSync(MODEL)) return null;
  try {
    const ort = (await import("onnxruntime-node")).default;
    session = { ort, s: await ort.InferenceSession.create(MODEL, { intraOpNumThreads: 2 }) };
    return session;
  } catch {
    return null;
  }
}

let matteSession;
async function matteModel() {
  if (matteSession !== undefined) return matteSession;
  matteSession = null;
  const m = await model();
  if (!m || !existsSync(MATTE_MODEL)) return null;
  try {
    matteSession = { ort: m.ort, s: await m.ort.InferenceSession.create(MATTE_MODEL, { intraOpNumThreads: 2 }) };
  } catch {
    matteSession = null;
  }
  return matteSession;
}

function run(ffmpeg, args, input) {
  return new Promise((resolve) => {
    const p = spawn(ffmpeg, args, { stdio: [input ? "pipe" : "ignore", "pipe", "pipe"] });
    const out = [];
    p.stdout.on("data", (d) => out.push(d));
    p.stderr.on("data", () => undefined);
    p.on("error", () => resolve(null));
    p.on("close", (code) => resolve(code === 0 ? Buffer.concat(out) : null));
    if (input) p.stdin.end(input);
  });
}

/** The person's mask (S×S, 8-bit) for one RGB frame of S×S, or null. */
export async function personMask(rgb) {
  const m = await model();
  if (!m) return null;
  let hi = 1;
  for (const v of rgb) if (v > hi) hi = v;
  const x = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) x[c * S * S + i] = (rgb[i * 3 + c] / hi - MEAN[c]) / STD[c];
  const res = await m.s.run({ [m.s.inputNames[0]]: new m.ort.Tensor("float32", x, [1, 3, S, S]) });
  const d = res[m.s.outputNames[0]].data;
  let lo = Infinity, top = -Infinity;
  for (const v of d) { if (v < lo) lo = v; if (v > top) top = v; }
  const span = Math.max(top - lo, 1e-6);
  const out = Buffer.alloc(S * S);
  let fg = 0;
  for (let i = 0; i < S * S; i++) {
    const v = Math.round((255 * (d[i] - lo)) / span);
    out[i] = v;
    if (v > 128) fg++;
  }
  // Nothing (or everything) found is not a person to cut out.
  const share = fg / (S * S);
  return share < 0.03 || share > 0.85 ? null : out;
}

/** The person's bounding box in a W×H frame ("w:h:x:y" for ffmpeg's crop), with room for the white edge. */
export function box(mask, W, H, pad) {
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (mask[y * S + x] < 128) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return `${W}:${H}:0:0`;
  const sx = W / S, sy = H / S, p = pad * 3;
  const left = Math.max(0, Math.floor(x0 * sx - p)), top = Math.max(0, Math.floor(y0 * sy - p));
  const right = Math.min(W, Math.ceil((x1 + 1) * sx + p)), bottom = Math.min(H, Math.ceil((y1 + 1) * sy + p));
  const even = (v) => Math.max(2, v - (v % 2));
  return `${even(right - left)}:${even(bottom - top)}:${left}:${top}`;
}

/** Box mean of `x` (w×h floats) over a (2r+1)² window, edges clamped: two running-sum passes. */
export function boxMean(x, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let acc = 0;
    const row = y * w;
    for (let i = -r; i <= r; i++) acc += x[row + Math.min(w - 1, Math.max(0, i))];
    for (let xx = 0; xx < w; xx++) {
      tmp[row + xx] = acc / (2 * r + 1);
      acc += x[row + Math.min(w - 1, xx + r + 1)] - x[row + Math.max(0, xx - r)];
    }
  }
  for (let xx = 0; xx < w; xx++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += tmp[Math.min(h - 1, Math.max(0, i)) * w + xx];
    for (let y = 0; y < h; y++) {
      out[y * w + xx] = acc / (2 * r + 1);
      acc += tmp[Math.min(h - 1, y + r + 1) * w + xx] - tmp[Math.max(0, y - r) * w + xx];
    }
  }
  return out;
}

/** The guided filter (He et al.): `p` (the matte) snapped to the edges of `I` (luma), both w×h in 0-1. */
export function guidedFilter(I, p, w, h, r = 4, eps = 1e-3) {
  const n = w * h;
  const II = new Float32Array(n), Ip = new Float32Array(n);
  for (let i = 0; i < n; i++) { II[i] = I[i] * I[i]; Ip[i] = I[i] * p[i]; }
  const mI = boxMean(I, w, h, r), mp = boxMean(p, w, h, r), mII = boxMean(II, w, h, r), mIp = boxMean(Ip, w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = mII[i] - mI[i] * mI[i];
    a[i] = (mIp[i] - mI[i] * mp[i]) / (v + eps);
    b[i] = mp[i] - a[i] * mI[i];
  }
  const ma = boxMean(a, w, h, r), mb = boxMean(b, w, h, r);
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = Math.min(1, Math.max(0, ma[i] * I[i] + mb[i]));
  return q;
}

/** Keeps the largest 4-connected part of `m > 0.5` (and a few pixels around it); everything else goes to 0. */
export function largestPart(m, w, h) {
  const lab = new Int32Array(w * h).fill(-1);
  let best = -1, bestN = 0, id = 0;
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (m[i] <= 0.5 || lab[i] !== -1) continue;
    let count = 0;
    stack.push(i);
    lab[i] = id;
    while (stack.length) {
      const k = stack.pop();
      count++;
      const x = k % w, y = (k - x) / w;
      for (const nb of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) {
        if (nb >= 0 && lab[nb] === -1 && m[nb] > 0.5) { lab[nb] = id; stack.push(nb); }
      }
    }
    if (count > bestN) { bestN = count; best = id; }
    id++;
  }
  if (id <= 1) return m;
  const keep = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) keep[i] = lab[i] === best ? 1 : 0;
  const near = boxMean(keep, w, h, 2);
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = near[i] > 0.01 ? m[i] : 0;
  return out;
}

/** Bilinear resize of a w×h float map to W×H. */
function resize(src, w, h, W, H) {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), dy = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), dx = fx - x0;
      out[y * W + x] = (src[y0 * w + x0] * (1 - dx) + src[y0 * w + x1] * dx) * (1 - dy) + (src[y1 * w + x0] * (1 - dx) + src[y1 * w + x1] * dx) * dy;
    }
  }
  return out;
}

/**
 * The refined alpha (cw×ch, 8-bit) of the person in `rgb` (a cw×ch crop around them, RGB24), from MODNet and the
 * U²-Net mask `coarse` (cw×ch floats, 0-1). `full` when the crop is a whole figure (its legs come from U²-Net). Null
 * without the matting model.
 */
export async function refineMatte(rgb, cw, ch, coarse, full) {
  const m = await matteModel();
  if (!m) return null;
  // MODNet's input: shortest side 512, both sides a multiple of 32, RGB scaled to [-1, 1]
  const sc = 512 / Math.min(cw, ch);
  const iw = Math.max(32, Math.round((cw * sc) / 32) * 32), ih = Math.max(32, Math.round((ch * sc) / 32) * 32);
  const lum = new Float32Array(cw * ch);
  const chan = [new Float32Array(cw * ch), new Float32Array(cw * ch), new Float32Array(cw * ch)];
  for (let i = 0; i < cw * ch; i++) {
    for (let c = 0; c < 3; c++) chan[c][i] = rgb[i * 3 + c] / 255;
    lum[i] = 0.299 * chan[0][i] + 0.587 * chan[1][i] + 0.114 * chan[2][i];
  }
  const x = new Float32Array(3 * iw * ih);
  for (let c = 0; c < 3; c++) {
    const r = resize(chan[c], cw, ch, iw, ih);
    for (let i = 0; i < iw * ih; i++) x[c * iw * ih + i] = (r[i] - 0.5) / 0.5;
  }
  const res = await m.s.run({ [m.s.inputNames[0]]: new m.ort.Tensor("float32", x, [1, 3, ih, iw]) });
  let matte = resize(Float32Array.from(res[m.s.outputNames[0]].data), iw, ih, cw, ch);
  // inside the (grown) person mask; a full figure's legs from U²-Net's solid core
  const inside = boxMean(Float32Array.from(coarse, (v) => (v > 0.3 ? 1 : 0)), cw, ch, 8);
  const core = boxMean(Float32Array.from(coarse, (v) => (v > 0.8 ? 1 : 0)), cw, ch, 3);
  const legsFrom = full ? Math.floor(ch * 0.7) : ch;
  for (let i = 0; i < cw * ch; i++) {
    let v = inside[i] > 0.01 ? matte[i] : 0;
    if (Math.floor(i / cw) >= legsFrom && core[i] > 0.99) v = Math.max(v, 1);
    matte[i] = v;
  }
  matte = largestPart(guidedFilter(lum, matte, cw, ch, Math.max(2, Math.round(ch / 220)), 1e-3), cw, ch);
  const out = Buffer.alloc(cw * ch);
  let fg = 0;
  for (let i = 0; i < cw * ch; i++) {
    // faint matte (a quarter or less) is background the white edge would otherwise grow around; the rest keeps a
    // soft edge
    out[i] = Math.round(Math.min(1, Math.max(0, (matte[i] - 0.25) / 0.5)) * 255);
    if (out[i] > 128) fg++;
  }
  return fg / (cw * ch) < 0.05 ? null : out;
}

/**
 * The sticker for `at` seconds into `source` (a local file, or an https URL read with `headers`), written to `outPng`
 * at most `maxH` pixels tall. True when written.
 */
export async function cutoutSticker(ffmpeg, source, at, outPng, { headers = null, maxH = 1280 } = {}) {
  if (!(await model())) return false;
  const inArgs = [...(headers ? ["-headers", headers] : []), "-ss", Math.max(0, at).toFixed(3), "-i", source];
  const rgb = await run(ffmpeg, ["-nostdin", "-v", "error", ...inArgs, "-frames:v", "1", "-vf", `scale=${S}:${S}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  if (!rgb || rgb.length !== S * S * 3) return false;
  const mask = await personMask(rgb);
  if (!mask) return false;
  // The frame at full size, then its size from the PNG header (filters that size one input to another behave
  // differently across ffmpeg builds, so every size in the graph below is a number).
  const frameFile = `${outPng}.frame.png`;
  const maskFile = `${outPng}.mask.gray`;
  try {
    if ((await run(ffmpeg, ["-nostdin", "-v", "error", "-y", ...inArgs, "-frames:v", "1", "-vf", `scale=-2:'min(${maxH},ih)'`, "-update", "1", frameFile])) === null) return false;
    const head = await readFile(frameFile);
    const W = head.readUInt32BE(16), H = head.readUInt32BE(20);
    if (!(W > 0 && H > 0)) return false;
    const edge = Math.max(4, Math.round(H * 0.008));
    if (await refined(ffmpeg, frameFile, mask, W, H, edge, outPng)) return true;
    await writeFile(maskFile, mask);
    // The mask is firmed up (soft halo out), the person keeps their own pixels, and a white edge (the mask grown by
    // `edge` pixels) sits behind them like a die-cut sticker.
    const graph = [
      `[0:v]format=rgba[f]`,
      `[1:v]scale=${W}:${H},format=gray,lut=y='clip((val-100)*255/100,0,255)',gblur=sigma=1.2,split[ma][mb]`,
      `[f][ma]alphamerge[person]`,
      `[mb]${Array.from({ length: Math.ceil(edge / 2) }, () => "dilation").join(",")},gblur=sigma=0.8,lut=y='if(gt(val,40),255,0)',split[g1][g2]`,
      `[g1]format=rgba,lutrgb=r=255:g=255:b=255:a=255[w]`,
      `[w][g2]alphamerge[white]`,
      `[white][person]overlay=format=auto,crop=${box(mask, W, H, edge)}`,
    ].join(";");
    const png = await run(ffmpeg, [
      "-nostdin", "-v", "error", "-y", "-i", frameFile, "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${S}x${S}`, "-i", maskFile,
      "-filter_complex", graph, "-update", "1", "-frames:v", "1", outPng,
    ]);
    return png !== null && existsSync(outPng);
  } finally {
    await rm(frameFile, { force: true });
    await rm(maskFile, { force: true });
  }
}

/**
 * The second pass (see the top of this file): the person's box, upscaled 2× under 720p, matted by MODNet and refined;
 * the sticker is written to `outPng` with the white edge grown from the soft matte. False (nothing written) without
 * the matting model or on any failure: the caller falls back to the single pass.
 */
async function refined(ffmpeg, frameFile, mask, W, H, edge, outPng) {
  if (!(await matteModel())) return false;
  // the person's box with room around it (MODNet reads a portrait better with some headroom and context)
  const [w0, h0, x0, y0] = box(mask, W, H, edge).split(":").map(Number);
  const even = (v) => Math.max(2, v - (v % 2));
  const bx = Math.max(0, Math.floor(x0 - w0 * 0.15)), by = Math.max(0, Math.floor(y0 - h0 * 0.1));
  const bw = even(Math.min(W, Math.ceil(x0 + w0 * 1.15)) - bx), bh = even(Math.min(H, Math.ceil(y0 + h0 * 1.1)) - by);
  const up = H < 720 ? 2 : 1;
  const cw = bw * up, ch = bh * up;
  const crop = `crop=${bw}:${bh}:${bx}:${by},scale=${cw}:${ch}:flags=lanczos`;
  const rgb = await run(ffmpeg, ["-nostdin", "-v", "error", "-i", frameFile, "-vf", crop, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  if (!rgb || rgb.length !== cw * ch * 3) return false;
  // the U²-Net mask, on the same crop
  const coarse = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const sy = Math.min(S - 1, Math.floor(((by + (y + 0.5) / up) / H) * S));
    for (let x = 0; x < cw; x++) coarse[y * cw + x] = mask[sy * S + Math.min(S - 1, Math.floor(((bx + (x + 0.5) / up) / W) * S))] / 255;
  }
  const alpha = await refineMatte(rgb, cw, ch, coarse, h0 > 1.3 * w0).catch(() => null);
  if (!alpha) return false;
  const alphaFile = `${outPng}.alpha.gray`;
  const e = edge * up;
  try {
    await writeFile(alphaFile, alpha);
    const graph = [
      `[0:v]${crop},format=rgba[f]`,
      `[1:v]format=gray,split[ma][mb]`,
      `[f][ma]alphamerge[person]`,
      `[mb]${Array.from({ length: Math.ceil(e / 2) }, () => "dilation").join(",")},gblur=sigma=0.8,lut=y='if(gt(val,40),255,0)',split[g1][g2]`,
      `[g1]format=rgba,lutrgb=r=255:g=255:b=255:a=255[w]`,
      `[w][g2]alphamerge[white]`,
      `[white][person]overlay=format=auto,crop=${Math.min(cw, (w0 + 2 * e) * up)}:${Math.min(ch, (h0 + 2 * e) * up)}:${Math.max(0, (x0 - bx - e) * up)}:${Math.max(0, (y0 - by - e) * up)}`,
    ].join(";");
    const png = await run(ffmpeg, [
      "-nostdin", "-v", "error", "-y", "-i", frameFile, "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${cw}x${ch}`, "-i", alphaFile,
      "-filter_complex", graph, "-update", "1", "-frames:v", "1", outPng,
    ]);
    return png !== null && existsSync(outPng);
  } finally {
    await rm(alphaFile, { force: true });
  }
}
