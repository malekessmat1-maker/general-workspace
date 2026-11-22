// The speaker cut out of a frame of their footage, as a sticker: a PNG with transparency and a white edge, for the
// pro short-form "cutout" scene (ProShort.tsx). The person is found by U²-Net (the small "u2netp" model, Apache-2.0,
// github.com/xuebinqin/U-2-Net) run on the CPU with ONNX Runtime (MIT); ffmpeg does everything else.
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
    await writeFile(maskFile, mask);
    const edge = Math.max(4, Math.round(H * 0.008));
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
