// Captions behind the speaker ("depth" captions, Rushes "Behind-Subject 3D Depth"): the person's matte for every
// frame a depth caption shows, so the caption can be masked by it (Captions.tsx) and the speaker stays in front.
// The matte is U²-Net's person mask (u2netp, Apache-2.0, the model the "cutout" scenes already use: src/cutout.mjs),
// at MATTE_FPS, written as public/depth/m-<k>.png: white and opaque where the caption may show, transparent on the
// person. No model (or any failure): no mattes, and the captions are drawn in front, as any other caption.
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { kineticKind } from "./kinetic.ts";
import { personMask } from "./cutout.mjs";

/** Mattes per second of video (a caption's mask changes this often; the person moves little in between). */
export const MATTE_FPS = 15;
const S = 320; // u2netp's input side (cutout.mjs)

/** The index spans [from, to] (k = seconds × fps) the depth captions of a spec need, merged. */
export function depthSpans(spec, fps = MATTE_FPS) {
  const spans = spec.captions.filter((c) => c.style === "depth" || (c.style === "kinetic" && kineticKind(c, spec) === "behind")).map((c) => [Math.floor(c.start * fps), Math.floor(c.end * fps)]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const s of spans) {
    const last = out.at(-1);
    if (last && s[0] <= last[1] + 1) last[1] = Math.max(last[1], s[1]);
    else out.push([...s]);
  }
  return out;
}

function frames(ffmpeg, file, from, count, fps) {
  return new Promise((resolve) => {
    const p = spawn(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-ss", String(from / fps), "-i", file, "-map", "0:v:0", "-an",
      "-vf", `fps=${fps},scale=${S}:${S},format=rgb24`, "-frames:v", String(count), "-f", "rawvideo", "pipe:1"], { stdio: ["ignore", "pipe", "ignore"] });
    const out = [];
    p.stdout.on("data", (d) => out.push(d));
    p.on("error", () => resolve(null));
    p.on("close", (code) => resolve(code === 0 ? Buffer.concat(out) : null));
  });
}

function writePngs(ffmpeg, masks, dir, start, fps) {
  return new Promise((resolve) => {
    // alpha = 255 - person: the caption shows everywhere but on the person.
    const p = spawn(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${S}x${S}`, "-r", String(fps), "-i", "pipe:0",
      "-filter_complex", `color=white:s=${S}x${S}:r=${fps},format=rgba[c];[0:v]negate[a];[c][a]alphamerge`, "-frames:v", String(masks.length),
      "-start_number", String(start), path.join(dir, "m-%d.png")], { stdio: ["pipe", "ignore", "ignore"] });
    p.on("error", () => resolve(false));
    p.on("close", (code) => resolve(code === 0));
    p.stdin.on("error", () => undefined);
    p.stdin.end(Buffer.concat(masks));
  });
}

/**
 * spec.depthMattes for the cut, written into `publicDir`/depth. Sets it to no spans when nothing could be made, so
 * it is never tried twice. Resolves the number of mattes made.
 */
export async function makeDepthMattes(spec, ffmpeg, cutFile, publicDir) {
  if (spec.depthMattes) return 0;
  const spans = depthSpans(spec);
  spec.depthMattes = { fps: MATTE_FPS, spans: [] };
  if (!spans.length) return 0;
  const dir = path.join(publicDir, "depth");
  await mkdir(dir, { recursive: true });
  let made = 0;
  const done = [];
  for (const [a, b] of spans) {
    const raw = await frames(ffmpeg, cutFile, a, b - a + 1, MATTE_FPS);
    if (!raw) continue;
    const n = Math.floor(raw.length / (S * S * 3));
    const masks = [];
    for (let i = 0; i < n; i++) {
      // No person found in a frame (or no model): a blank matte, the caption shows whole there.
      const m = await personMask(raw.subarray(i * S * S * 3, (i + 1) * S * S * 3));
      masks.push(m ?? Buffer.alloc(S * S));
    }
    if (!masks.length || !masks.some((m) => m.some((v) => v > 128))) continue; // nobody to stand in front
    if (await writePngs(ffmpeg, masks, dir, a, MATTE_FPS)) {
      done.push([a, a + masks.length - 1]);
      made += masks.length;
    }
  }
  spec.depthMattes.spans = done;
  return made;
}
