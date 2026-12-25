import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import * as fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The cut and the overlay's join, run for real on small files: every piece keeps its frames and its place in time, and
// its sound stays with its picture. render.mjs starts a render when it is loaded, so its functions are read from its
// text here. The renderer's own FFmpeg (ffmpeg-static 6.0) is used where it is installed: newer ones hide some faults.

const SOURCE = readFileSync(new URL("../sandbox/render/render.mjs", import.meta.url), "utf8");
const OWN = fileURLToPath(new URL("../sandbox/render/node_modules/ffmpeg-static/ffmpeg", import.meta.url));
const FFMPEG = process.env.ERA_TEST_FFMPEG || (existsSync(OWN) ? OWN : "ffmpeg");
const skip = spawnSync(FFMPEG, ["-version"]).status !== 0 && "ffmpeg not installed";
const FPS = 30;

type Segment = { srcIn: number; frames: number; zoom: number; speed?: number; pic?: { srcIn: number; frames: number; src?: number }[] };
type Spec = { fps: number; width: number; height: number; segments: Segment[]; grade: null };
type Renderer = {
  cut: (srcs: string, spec: Spec) => Promise<string>;
  layOverlay: (out: string, spec: Spec, video: string, range: [number, number], dir: string, o: { whole: boolean }) => Promise<void>;
  frameCount: (file: string) => Promise<number>;
};

function renderer(work: string): Renderer {
  const lines = SOURCE.split("\n");
  const block = (start: RegExp, end: string) => {
    const i = lines.findIndex((l) => start.test(l));
    assert.ok(i >= 0, `render.mjs has no ${start}`);
    return lines.slice(i, lines.indexOf(end, i) + 1).join("\n");
  };
  const line = (name: string) => lines.find((l) => l.startsWith(`const ${name} `)) ?? assert.fail(`render.mjs has no ${name}`);
  const code = [
    ...["even", "CUT_PRESET", "GRADE", "speedOf", "segFile", "joinEntry", "onClock", "ENCODE", "durations"].map(line),
    block(/^const LOOKS /, "};"),
    ...["run", "atempo", "pictureRuns", "segmentArgs", "cut", "probeClips", "cutPiece", "composite", "layOverlay", "frameCount", "duration"].map((f) => block(new RegExp(`^(async )?function ${f}\\(`), "}")),
    "return { cut, layOverlay, frameCount };",
  ].join("\n");
  const files = Object.fromEntries(Object.entries(fsp).filter(([k]) => k !== "default"));
  const names = { spawn, path, os, ...files, existsSync, env: {}, WORK: work, PREP: path.join(work, "prep"), VCPUS: 4, ffmpegPath: async () => FFMPEG, lookFilter: () => null, mark: () => undefined, progress: async () => undefined, JobError: Error };
  return new Function(...Object.keys(names), code)(...Object.values(names)) as Renderer;
}

const ff = (...args: string[]) => {
  const r = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args], { maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};

/** Where each beep starts in a file's sound (s), read as a player or a mix without timestamps does: samples in a row. */
function beeps(file: string): number[] {
  const raw = ff("-i", file, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "-");
  const s = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~1)));
  const at: number[] = [];
  for (let i = 0, quiet = 1e9; i < s.length; i++) {
    if (Math.abs(s[i]) > 2500) {
      if (quiet > 800) at.push(i / 8000);
      quiet = 0;
    } else quiet++;
  }
  return at;
}

const seconds = (file: string) => ff("-i", file, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "-").length / 2 / 8000;

async function inFolder(run: (dir: string) => Promise<void>) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "era-cut-"));
  try {
    await fsp.mkdir(path.join(dir, "prep", "public"), { recursive: true });
    await run(dir);
  } finally {
    await fsp.rm(dir, { recursive: true, force: true });
  }
}

const PICTURE = ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p"];
/** A beep of 0.1 s at each of `at` seconds, `length` long. */
const beeping = (at: number[], length: number) => `aevalsrc='0.6*sin(2*PI*880*t)*(${at.map((t) => `between(t,${t},${t + 0.1})`).join("+")})':s=48000:d=${length}`;
const spec = (segments: Segment[]): Spec => ({ fps: FPS, width: 90, height: 160, segments, grade: null });
const near = (got: number[], want: number[], by: number, what: string) => {
  assert.equal(got.length, want.length, `${what}: beeps at ${got.map((x) => x.toFixed(3))}, expected ${want.map((x) => x.toFixed(3))}`);
  got.forEach((x, i) => assert.ok(Math.abs(x - want[i]) <= by, `${what}: beep ${i + 1} at ${x.toFixed(3)} s, expected ${want[i].toFixed(3)}`));
};

/** Two recordings of 2 s with 1 s of nothing between them, as a phone's paused recording or joined clips come: the
 * sound's timestamps jump over the hole. Beeps at 0.5, 1.5, 3.5 and 4.5 s. */
async function holedClip(dir: string): Promise<string> {
  const out = path.join(dir, "holed.mkv");
  ff("-f", "lavfi", "-i", `testsrc2=s=90x160:r=${FPS}:d=5`, "-f", "lavfi", "-i", beeping([0.5, 1.5, 3.5, 4.5], 5),
    "-af", "asetnsamples=480,aselect='lt(t,2)+gte(t,3)'", ...PICTURE, "-c:a", "pcm_s16le", out);
  assert.ok(Math.abs(seconds(out) - 4) < 0.05, `the clip's sound has a hole in it (${seconds(out)} s)`);
  return out;
}

test("a hole in the footage's sound stays a silence: what follows it isn't heard early", { skip }, () => inFolder(async (dir) => {
  const src = await holedClip(dir);
  const { cut, frameCount } = renderer(dir);
  // One piece across the hole, one after it: beeps at 0.5, 1.5, 3.5 s of the first, then 4.5 s of the footage at 4.0 + 0.5.
  const out = await cut(src, spec([{ srcIn: 0, frames: 120, zoom: 1 }, { srcIn: 4, frames: 30, zoom: 1 }]));
  assert.equal(await frameCount(out), 150);
  near(beeps(out), [0.5, 1.5, 3.5, 4.5], 0.03, "cut");
}));

test("every piece keeps all of its sound: twenty cuts don't pull it ahead of the picture", { skip }, () => inFolder(async (dir) => {
  const src = path.join(dir, "src.mp4"); // AAC, as phones record: up to 20 ms went missing at each cut
  const at = Array.from({ length: 20 }, (_, i) => i * 0.5 + 0.2);
  ff("-f", "lavfi", "-i", `testsrc2=s=90x160:r=${FPS}:d=10`, "-f", "lavfi", "-i", beeping(at, 10), ...PICTURE, "-c:a", "aac", src);
  const { cut, frameCount } = renderer(dir);
  const out = await cut(src, spec(at.map((_, i) => ({ srcIn: i * 0.5, frames: 13, zoom: i % 2 ? 1.08 : 1 }))));
  assert.equal(await frameCount(out), 260);
  near(beeps(out), at.map((_, i) => (i * 13) / FPS + 0.2), 0.02, "cut");
}));

test("speed changes, picture runs and a clip that ends early still give each piece its exact frames", { skip }, () => inFolder(async (dir) => {
  const src = path.join(dir, "src.mkv");
  ff("-f", "lavfi", "-i", `testsrc2=s=90x160:r=${FPS}:d=4`, "-f", "lavfi", "-i", beeping([1], 4), ...PICTURE, "-c:a", "pcm_s16le", src);
  const { cut, frameCount } = renderer(dir);
  const segments: Segment[] = [
    { srcIn: 0, frames: 20, zoom: 1, speed: 2 },
    { srcIn: 0.5, frames: 41, zoom: 1, speed: 0.5 },
    { srcIn: 1, frames: 37, zoom: 1, pic: [{ srcIn: 0, frames: 17 }, { srcIn: 2, frames: 20 }] },
    { srcIn: 3.5, frames: 33, zoom: 1 },
  ];
  const out = await cut(src, spec(segments));
  assert.equal(await frameCount(out), 131);
  assert.ok(Math.abs(seconds(out) - 131 / FPS) < 0.05, `sound ${seconds(out)} s`);
}));

/** When the picture is white (s): its flashes, frame by frame. */
function flashes(file: string): number[] {
  const px = ff("-i", file, "-an", "-vf", "scale=1:1:flags=area,format=gray", "-f", "rawvideo", "-");
  return [...px].flatMap((v, i) => (v > 128 && !(px[i - 1] > 128) ? [i / FPS] : []));
}
/** A clip whose picture flashes white with every beep, with a picture only where `shown` says. */
async function flashing(out: string, at: number[], length: number, ...extra: string[]) {
  const on = at.map((t) => `between(t,${t},${t + 0.1})`).join("+");
  ff("-f", "lavfi", "-i", `color=black:s=90x160:r=${FPS}:d=${length},drawbox=c=white:t=fill:enable='${on}'`, "-f", "lavfi", "-i", beeping(at, length), ...PICTURE, "-g", "60", ...extra, out);
  return out;
}

test("a picture that starts late, or stands still for a while, stays with its sound", { skip }, () => inFolder(async (dir) => {
  const at = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5];
  const whole = await flashing(path.join(dir, "whole.mp4"), at, 9, "-c:a", "aac");
  const trimmed = path.join(dir, "trimmed.mp4"); // cut without re-encoding: its sound starts 1 s before its first picture
  ff("-i", whole, "-ss", "1", "-c", "copy", trimmed);
  const still = await flashing(path.join(dir, "still.mkv"), at, 9, "-vf", "select='lt(t,3)+gte(t,6)'", "-fps_mode", "passthrough", "-c:a", "pcm_s16le"); // a screen recording that stood still
  const { cut, frameCount } = renderer(dir);
  for (const [src, srcIn] of [[whole, 0], [trimmed, 0], [trimmed, 1.2], [still, 0], [still, 4]] as [string, number][]) {
    const what = `${path.basename(src)} from ${srcIn} s`;
    const out = await cut(src, spec([{ srcIn, frames: 120, zoom: 1 }]));
    assert.equal(await frameCount(out), 120, what);
    const heard = beeps(out);
    const seen = flashes(out);
    assert.ok(seen.length >= 2 && heard.length >= 3, `${what}: ${seen.length} flashes, ${heard.length} beeps`);
    for (const f of seen) assert.ok(heard.some((b) => Math.abs(b - f) < 0.06), `${what}: flash at ${f.toFixed(2)} s, beeps at ${heard.map((b) => b.toFixed(2))}`);
  }
}));

test("where the sound outlasts the picture, a piece still says its own words, at its full length", { skip }, () => inFolder(async (dir) => {
  const src = path.join(dir, "short-picture.mkv");
  ff("-f", "lavfi", "-i", `testsrc2=s=90x160:r=${FPS}:d=4`, "-f", "lavfi", "-i", beeping([0.2, 7.5], 10), ...PICTURE, "-c:a", "pcm_s16le", src);
  const { cut, frameCount } = renderer(dir);
  const out = await cut(src, spec([{ srcIn: 3, frames: 120, zoom: 1 }, { srcIn: 7, frames: 60, zoom: 1 }]));
  assert.equal(await frameCount(out), 180);
  near(beeps(out), [4.5], 0.03, "cut");
}));

test("laying the overlay over the cut keeps every picture, whatever the sound's length", { skip }, () => inFolder(async (dir) => {
  // The pieces of an edit whose last picture went missing ("overlay made 521 frames, expected 522").
  const frames = [88, 3, 100, 106, 79, 27, 115, 4];
  const n = frames.reduce((a, b) => a + b, 0);
  const src = path.join(dir, "src.mkv");
  ff("-f", "lavfi", "-i", `testsrc2=s=90x160:r=${FPS}:d=20`, "-f", "lavfi", "-i", beeping([1], 20), ...PICTURE, "-c:a", "pcm_s16le", src);
  const { cut, layOverlay, frameCount } = renderer(dir);
  let from = 0;
  const plan = spec(frames.map((f) => ({ srcIn: (from += f) / FPS - f / FPS, frames: f, zoom: 1 })));
  const whole = await cut(src, plan);
  assert.equal(await frameCount(whole), n);
  // The cut's own sound, and one that ends 40 ms before the picture: the pictures stay.
  for (const [name, sound] of [["own", []], ["short", ["-c:v", "copy", "-af", `atrim=0:${(n / FPS - 0.04).toFixed(3)}`, "-c:a", "aac"]]] as [string, string[]][]) {
    const video = path.join(dir, "prep", "public", `${name}.mp4`);
    if (sound.length) ff("-i", whole, ...sound, video);
    else await fsp.copyFile(whole, video);
    const out = path.join(dir, `${name}-out.mp4`);
    const seq = path.join(dir, `${name}.frames`, "seq");
    await fsp.mkdir(seq, { recursive: true });
    const png = path.join(dir, `${name}.png`);
    ff("-f", "lavfi", "-i", "color=c=red@0.3:s=90x160,format=rgba", "-frames:v", "1", png);
    for (let i = 0; i < n; i++) await fsp.link(png, path.join(seq, `${String(i).padStart(6, "0")}.png`));
    await layOverlay(out, plan, `${name}.mp4`, [0, n - 1], path.dirname(seq), { whole: true });
    assert.equal(await frameCount(out), n, name);
  }
}));
