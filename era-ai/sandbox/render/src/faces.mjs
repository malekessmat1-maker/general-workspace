// Where the faces are in a cut, so text and graphics can keep off them (spec.avoidFaces, server flag "faces").
// The cut is looked at twice a second as a small grey copy by pico (src/engines/pico.mjs, MIT, the face detector
// Rushes 7.3 uses) with its frontal-face cascade (src/engines/facefinder.mjs). It runs on the CPU in plain
// JavaScript: no model download, no AI asked, nothing sent anywhere, and the same answer on every machine.
import { spawn } from "node:child_process";
import { FACEFINDER_B64 } from "./engines/facefinder.mjs";
import { clusterDetections, runCascade, unpackCascade } from "./engines/pico.mjs";

/** How the cut is looked at: a grey copy this wide, this many times a second, keeping the surest few faces. */
export const SCAN = { width: 256, fps: 2, keep: 3, q: 6, min: 0.11 };

let classify = null;
function cascade() {
  classify ??= unpackCascade(Uint8Array.from(Buffer.from(FACEFINDER_B64, "base64")));
  return classify;
}

/**
 * The faces in one grey image as [x0, y0, x1, y1] in fractions of the picture, surest first. The box is the
 * detector's window: about hairline to chin.
 */
export function detectFaces(grey, w, h, { min = SCAN.min, keep = SCAN.keep, q = SCAN.q } = {}) {
  const side = Math.min(w, h);
  const image = { pixels: grey, nrows: h, ncols: w, ldim: w };
  const hits = runCascade(image, cascade(), { minsize: Math.max(16, Math.round(side * min)), maxsize: side * 0.98, scalefactor: 1.1, shiftfactor: 0.1 });
  const c01 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  return clusterDetections(hits, 0.2).filter((d) => d[3] >= q).sort((a, b) => b[3] - a[3]).slice(0, keep)
    .map(([r, c, s]) => [c01((c - s / 2) / w), c01((r - s / 2) / h), c01((c + s / 2) / w), c01((r + s / 2) / h)]);
}

/**
 * The face track of a video file: { fps, boxes } where boxes[i] lists the faces seen at i / fps seconds. Resolves
 * null when the file can't be read (the render then places text as it always did).
 */
export function scanFaces(ffmpeg, file, { fps = SCAN.fps, width = SCAN.width } = {}) {
  return new Promise((resolve) => {
    const p = spawn(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "info", "-i", file, "-map", "0:v:0", "-an",
      "-vf", `fps=${fps},scale=${width}:-2,format=gray`, "-f", "rawvideo", "pipe:1"], { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    const chunks = [];
    p.stderr.on("data", (d) => { if (err.length < 20000) err += d; });
    p.stdout.on("data", (d) => chunks.push(d));
    p.on("error", () => resolve(null));
    p.on("close", (code) => {
      // The output stream's size, from ffmpeg's own report ("Stream #0:0: Video: rawvideo ... 256x456").
      const m = /Output #0[\s\S]*?Video: rawvideo[^\n]*?(\d{2,5})x(\d{2,5})/.exec(err);
      if (code !== 0 || !m) return resolve(null);
      const [w, h] = [Number(m[1]), Number(m[2])];
      const all = Buffer.concat(chunks);
      const n = Math.floor(all.length / (w * h));
      const boxes = [];
      for (let i = 0; i < n; i++) boxes.push(detectFaces(new Uint8Array(all.buffer, all.byteOffset + i * w * h, w * h), w, h));
      resolve({ fps, boxes });
    });
  });
}
