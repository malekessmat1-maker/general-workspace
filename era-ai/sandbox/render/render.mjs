/**
 * Renders one VIVI plan inside a Vercel Sandbox. Nothing leaves the sandbox except progress reports,
 * the finished MP4 (uploaded straight to Era's private Blob store with a token scoped to one path)
 * and the result, which goes back to Era's callback for this render.
 *
 *   1. download the footage from Era (MEDIA_URL, authorised with this render's one-time token); an edit of several
 *      main clips (spec.sources) downloads each one (MEDIA_URL?clip=<n>), and every piece is cut from its own clip
 *   2. cut it with ffmpeg: every piece of the cut list at the output size and its punch-in zoom, lightly graded,
 *      whole frames, exact-length audio with 12 ms fades (no clicks), then joined into one file
 *   3. download the stock footage, photos and logos Era found for the cutaways (public URLs in the spec;
 *      AI images Era generated arrive with the spec as files); one that fails falls back to the scene's
 *      icons and text
 *   4. draw captions, motion scenes, cutaways and text pops over it with Remotion (Chrome Headless Shell),
 *      then mix in the sound design (whooshes, hits, pops; synthesised) and level the audio to -14 LUFS
 *      (the loudness YouTube, TikTok and Instagram play at)
 *   5. upload the MP4 to BLOB_PATHNAME with BLOB_TOKEN (a client token valid for that path only), or, in Era Box on
 *      Docker, PUT it to UPLOAD_URL (a presigned R2/S3 URL for the one key UPLOAD_KEY, content type locked)
 *   6. POST {"ok": true, ...} (or {"ok": false, "error": "..."}) to CALLBACK_URL
 *
 * Environment: SPEC_PATH, MEDIA_URL (absent without footage), CALLBACK_URL, PROGRESS_URL, JOB_TOKEN,
 * BLOB_TOKEN, BLOB_PATHNAME (or UPLOAD_URL, UPLOAD_KEY, UPLOAD_CONTENT_TYPE), VCPUS, and BUNDLE_COPY=1 when APP is
 * read-only (the Era Box image: the prebuilt bundle is copied into WORK_DIR, since rendering writes into it).
 * REPORT_UNTIL_MS (Era Box on Docker only): until when to keep trying to upload and report while Era can't be reached (the
 * footage's download waits a few minutes for it too); a finished render that never got through exits 4.
 *   node render.mjs                         the whole job in one process (steps 1-6)
 *   node render.mjs --prepare               steps 1-3 into WORK_DIR/prep (reports only a failure), then one of:
 *   node render.mjs --single                  steps 4-6, the video drawn whole
 *   node render.mjs --chunk FROM TO OUT       frames FROM..TO, picture only (Era Box draws chunks on several containers)
 *   node render.mjs --assemble COUNT [OUT]    joins WORK_DIR/chunks/chunk-000..: the pictures as they are, the cut's
 *                                             sound laid under them once; then steps 4 (sound) to 6, or just OUT
 *   node render.mjs --overlays              each motion graphic and text pop of SPEC_PATH as its own ProRes 4444 .mov
 *                                         with alpha, in one tar uploaded like a video (Era's editable project export);
 *                                         also what the plain run does when SPEC_PATH's folder holds overlays.json
 *   node render.mjs --local-overlays SPEC OUT.tar   the same, locally
 *   node render.mjs --bundle-only           bundle the composition (setup / snapshot)
 *   node render.mjs --local SPEC IN OUT     render a file locally (network only for fonts and the scenes' media)
 *   node render.mjs --local-prepare SPEC IN prepare a local file for --chunk / --assemble (ERA_LOCAL=1 for local fonts)
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { copyFile, cp, link, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { launchSoundtrack, launchVoiceover } from "./launch-audio.mjs";
import { logoInfo, MAX_LOGO_BYTES } from "./src/brandLogo.mjs";
import { cutoutSticker } from "./src/cutout.mjs";
import { makeDepthMattes } from "./src/depth.mjs";
import { scanFaces } from "./src/faces.mjs";
import { busOfCue, masterSixBus, sixBusInputs } from "./src/master.mjs";
import { lookFilter } from "./src/lut.mjs";
import { checkExport } from "./src/qa.mjs";

const APP = path.dirname(fileURLToPath(import.meta.url));
const WORK = process.env.WORK_DIR || path.join(os.tmpdir(), "era-render");
const env = process.env;
const VCPUS = Math.max(1, Number(env.VCPUS) || os.cpus().length || 2);
/** Overall progress from each stage (the same weights as STAGE_WEIGHTS in src/lib/render/status.ts). */
const STAGES = { download: [0, 0.1], cut: [0.1, 0.25], render: [0.25, 0.95], upload: [0.95, 1] };

class JobError extends Error {}

// ── Reporting ───────────────────────────────────────────────────────────────

let lastSent = { at: 0, value: -1 };
async function progress(stage, fraction) {
  if (!env.PROGRESS_URL) return;
  const [a, b] = STAGES[stage];
  const value = Math.round((a + (b - a) * Math.max(0, Math.min(1, fraction))) * 1000) / 1000;
  const now = Date.now();
  // Stages overlap (a whole render draws while its footage downloads): progress only ever moves forward.
  if (value < lastSent.value) return;
  if (value - lastSent.value < 0.02 && now - lastSent.at < 5000) return;
  lastSent = { at: now, value };
  await fetch(env.PROGRESS_URL, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.JOB_TOKEN}` },
    body: JSON.stringify({ progress: value }), signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

/** When to stop trying to get the result to Era (ms since 1970), where the box says so; 0 anywhere else. */
const REPORT_UNTIL = Number(env.REPORT_UNTIL_MS) || 0;
const NOT_DELIVERED = 4; // the exit code for it (box/runner/jobs.mjs)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** A try's time limit. With REPORT_UNTIL it ends soon after that: half a minute later the box stops the job. */
const within = (ms) => AbortSignal.timeout(REPORT_UNTIL ? Math.max(5000, Math.min(ms, REPORT_UNTIL + 10_000 - Date.now())) : ms);

/** Pauses after failed try `i` (2 s, doubling to 64). False when that was the last: number `tries`, or one after REPORT_UNTIL. */
async function again(i, tries) {
  const pause = Math.min(64_000, 2000 * 2 ** i);
  const left = REPORT_UNTIL - Date.now();
  if (REPORT_UNTIL && left <= 0) return false;
  await sleep(REPORT_UNTIL ? Math.min(pause, left) : pause);
  return REPORT_UNTIL > 0 || i + 1 < tries;
}

/** Posts the result to Era: six tries (about two minutes), or until REPORT_UNTIL. True once Era has answered. */
async function report(body) {
  if (!env.CALLBACK_URL) {
    console.log(JSON.stringify(body));
    return true;
  }
  let i = 0;
  do {
    try {
      const res = await fetch(env.CALLBACK_URL, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.JOB_TOKEN}` },
        body: JSON.stringify(body), signal: within(60_000),
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) return true;
    } catch {
      // retry
    }
  } while (await again(i++, 6));
  return false;
}

/** Reports a finished job. If Era never answered, the exit code tells the box, which then reports that. */
async function reportDone(body) {
  if (!(await report(body)) && REPORT_UNTIL) process.exitCode = NOT_DELIVERED;
}

// ── ffmpeg ──────────────────────────────────────────────────────────────────

async function ffmpegPath() {
  try {
    const mod = await import("ffmpeg-static");
    if (mod.default && existsSync(mod.default)) return mod.default;
  } catch {
    // fall through
  }
  return "ffmpeg";
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => {
      err = (err + d).slice(-4000);
    });
    p.on("error", reject);
    p.on("close", (code) => resolve({ code, stderr: err }));
  });
}

const even = (n) => Math.ceil(n / 2) * 2;
/** x264 preset of the cut's pieces (an intermediate, re-encoded once the overlay is laid over it). */
const CUT_PRESET = env.ERA_CUT_PRESET || "veryfast";

/** A light grade for the creator's footage: a touch more contrast and colour and a little crispness, the look of a finished edit. */
const GRADE = "eq=contrast=1.05:saturation=1.1:gamma=0.98,unsharp=5:5:0.35:5:5:0";

/** Colour looks from the manual editor (a piece's `look`); the default is GRADE. */
const LOOKS = {
  natural: "eq=contrast=1.0:saturation=1.0",
  vivid: "eq=contrast=1.1:saturation=1.35:gamma=0.97,unsharp=5:5:0.4:5:5:0",
  warm: "eq=contrast=1.05:saturation=1.1,colorbalance=rs=0.08:gs=0.02:bs=-0.08:rm=0.06:bm=-0.05",
  cool: "eq=contrast=1.05:saturation=1.05,colorbalance=rs=-0.06:bs=0.09:rm=-0.04:bm=0.07",
  mono: "hue=s=0,eq=contrast=1.12",
  film: "eq=contrast=1.08:saturation=0.85:gamma=1.02,colorbalance=rs=0.04:bs=-0.03,noise=alls=6:allf=t",
  fade: "eq=contrast=0.88:saturation=0.8:brightness=0.03",
};
/** A piece's playback speed, kept to what ffmpeg handles well. */
const speedOf = (seg) => (Number.isFinite(seg.speed) && seg.speed > 0 ? Math.min(4, Math.max(0.25, seg.speed)) : 1);
/** atempo takes 0.5–2 per stage: a chain of stages for any speed in range. */
function atempo(speed) {
  const parts = [];
  let s = speed;
  while (s > 2) { parts.push("atempo=2"); s /= 2; }
  while (s < 0.5) { parts.push("atempo=0.5"); s /= 0.5; }
  parts.push(`atempo=${s.toFixed(6)}`);
  return parts.join(",");
}

/** One piece of the cut: exact frame count, output size, punch-in by scaling past the frame and cropping the centre. */
/** `kind`: "av" (the cut's piece) or "a" (its sound only). */
const segFile = (i, kind = "av") => path.join(WORK, `seg${kind === "av" ? "" : kind}_${String(i).padStart(4, "0")}.${kind === "a" ? "mka" : "mkv"}`);

/** A piece's line in a join's list, with its exact length (see segmentArgs). */
const joinEntry = (spec, i, file) => `file '${file}'\nduration ${(spec.segments[i].frames / spec.fps).toFixed(6)}`;

/** The picture of a piece with picture runs (`seg.pic`: J/L cuts, speaker switching): each run read from its own clip
 * (`partFiles[j]`), cropped, filled to the frame like any piece and cut to its frames, the runs joined in order. */
function pictureRuns(seg, spec, partFiles, w, h, grade, firstInput) {
  const chains = [];
  const labels = [];
  seg.pic.forEach((part, j) => {
    const [l, t, r, b] = part.crop ?? [0, 0, 0, 0];
    const crop = part.crop ? `crop=trunc(iw*${(1 - l - r).toFixed(5)}/2)*2:trunc(ih*${(1 - t - b).toFixed(5)}/2)*2:trunc(iw*${l.toFixed(5)}):trunc(ih*${t.toFixed(5)}),` : "";
    chains.push(`[${firstInput + j}:v]setpts=PTS-STARTPTS,fps=${spec.fps},${crop}scale=w=${w}:h=${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${spec.width}:${spec.height},${grade},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=1,trim=end_frame=${part.frames},setpts=PTS-STARTPTS[p${j}]`);
    labels.push(`[p${j}]`);
  });
  chains.push(`${labels.join("")}concat=n=${labels.length}:v=1:a=0,tpad=stop_mode=clone:stop_duration=2[v]`);
  const inputs = seg.pic.flatMap((part, j) => ["-ss", part.srcIn.toFixed(6), "-i", partFiles[j]]);
  return { chains, inputs };
}

function segmentArgs(src, seg, i, spec, hasAudio, threads, kind = "av", partFiles = null) {
  const len = seg.frames / spec.fps;
  const speed = speedOf(seg);
  const w = even(spec.width * seg.zoom);
  const h = even(spec.height * seg.zoom);
  const audioIn = hasAudio ? "[0:a:0]" : "[1:a]";
  const fade = Math.min(0.012, len / 4);
  // A piece's own look wins; then the spec's colour look (Rushes 6.0 LUT, skin guardrail); then the light grade.
  const grade = (seg.look && LOOKS[seg.look]) || lookFilter(spec.grade?.look, WORK) || GRADE;
  const vol = Number.isFinite(seg.volume) ? Math.min(2, Math.max(0, seg.volume)) : 1;
  const retime = speed !== 1 ? `setpts=PTS/${speed.toFixed(6)},` : "";
  // Each piece's picture and sound start at exactly 0 (setpts), and the join gives each its exact length (joinEntry):
  // the pieces then sit at their planned frames. Before, a piece began wherever the seek left its first frame and
  // the join placed it by its file's own timing: about a frame late per cut (a held frame at the cut, the footage
  // and its sound drifting behind the captions by up to a frame per cut, the last frames cut off).
  const video = `[0:v]setpts=PTS-STARTPTS,${retime}fps=${spec.fps},scale=w=${w}:h=${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${spec.width}:${spec.height},${grade},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=2[v]`;
  const audio = `${audioIn}asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,${speed !== 1 ? `${atempo(speed)},` : ""}${vol !== 1 ? `volume=${vol.toFixed(3)},` : ""}apad,atrim=0:${len.toFixed(6)},afade=t=in:d=${fade},afade=t=out:st=${(len - fade).toFixed(6)}:d=${fade}[a]`;
  const v = kind !== "a";
  const a = true;
  // Picture runs (J/L cuts, speaker switching) replace the piece's own picture; its sound is unchanged.
  const runs = v && seg.pic?.length && partFiles ? pictureRuns(seg, spec, partFiles, w, h, grade, hasAudio ? 1 : 2) : null;
  return [
    "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
    "-ss", seg.srcIn.toFixed(6), "-i", src,
    ...(hasAudio || !a ? [] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]),
    ...(runs ? runs.inputs : []),
    "-filter_complex", [...(v ? (runs ? runs.chains : [video]) : []), ...(a ? [audio] : [])].join(";"), ...(v ? ["-map", "[v]"] : []), ...(a ? ["-map", "[a]"] : []),
    ...(v ? ["-frames:v", String(seg.frames)] : []), "-t", len.toFixed(6),
    ...(v ? ["-c:v", "libx264", "-preset", CUT_PRESET, "-crf", "16", "-g", String(spec.fps * 2), "-threads", String(threads)] : []),
    ...(a ? ["-c:a", "pcm_s16le"] : []),
    segFile(i, kind),
  ];
}

/**
 * `srcs`: the footage, or the main clips in order (a piece's `src` picks its clip); each a path or a promise of one
 * (a clip still downloading: its pieces are cut as soon as it arrives, while the others download). `after`: a promise
 * the cutting waits for (prepareWhole: Chrome drawing the overlay, which would otherwise fight it for the cores).
 */
async function cut(srcs, spec, { after = null } = {}) {
  const list0 = Array.isArray(srcs) ? srcs : [srcs];
  const ffmpeg = await ffmpegPath();
  const clips = probeClips(list0, ffmpeg);
  const parallel = Math.max(1, Math.floor(VCPUS / 2));
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < spec.segments.length) {
      const i = next++;
      await cutPiece(ffmpeg, clips, spec, i, "av");
      done++;
      await progress("cut", done / (spec.segments.length + 1));
    }
  };
  await after;
  await Promise.all(Array.from({ length: parallel }, worker));
  await Promise.all(clips);  // every clip must be readable, as before, even one no piece uses
  const list = spec.segments.map((_, i) => joinEntry(spec, i, `seg_${String(i).padStart(4, "0")}.mkv`)).join("\n");
  await writeFile(path.join(WORK, "list.txt"), list);
  const out = path.join(WORK, "cut.mp4");
  const joined = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(WORK, "list.txt"),
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out]);
  if (joined.code !== 0) throw new JobError("The cut pieces couldn't be joined.");
  await progress("cut", 1);
  return out;
}

/** Each clip (a path or a promise of one) probed once it's there: its file, whether it has sound, its duration. */
function probeClips(srcs, ffmpeg) {
  const clips = srcs.map((src, k) => Promise.resolve(src).then(async (file) => {
    if (file === null) return null;
    const probe = await run(ffmpeg, ["-hide_banner", "-i", file]);
    if (!/Video:/.test(probe.stderr)) throw new JobError(srcs.length > 1 ? `Clip ${k + 1} has no video track the renderer can read.` : "The footage has no video track the renderer can read.");
    const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(probe.stderr);
    return { file, audio: /Audio:/.test(probe.stderr), duration: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null };
  }));
  for (const c of clips) c.catch(() => undefined);  // awaited by their users; never an unhandled rejection meanwhile
  return clips;
}

/** Cuts piece i of the edit (segmentArgs `kind`) from its clip, once that clip is there. */
async function cutPiece(ffmpeg, clips, spec, i, kind) {
  const clip = await clips[Math.min(clips.length - 1, Math.max(0, spec.segments[i].src ?? 0))];
  // A piece can't start past the clip's last frame: seeking there gives no frames at all, the piece's file comes out
  // empty and the join stopped at it (the rest of the video lost its footage). Such a piece starts at the last frames.
  const d = clip.duration;
  const seg = d && spec.segments[i].srcIn > d - 3 / spec.fps ? { ...spec.segments[i], srcIn: Math.max(0, d - 3 / spec.fps) } : spec.segments[i];
  // Picture runs read their own clips (another take's frames for a J/L cut), each once it has arrived.
  const partFiles = seg.pic?.length && kind !== "a"
    ? await Promise.all(seg.pic.map(async (part) => (await clips[Math.min(clips.length - 1, Math.max(0, part.src ?? seg.src ?? 0))]).file))
    : null;
  let r = await run(ffmpeg, segmentArgs(clip.file, seg, i, spec, clip.audio, 2, kind, partFiles));
  // Still nothing (a clip whose length was misreported): the piece from the clip's start, so the join never stops.
  if (kind !== "a" && r.code === 0 && (await frameCount(segFile(i, kind))) < 1) {
    r = await run(ffmpeg, segmentArgs(clip.file, { ...spec.segments[i], srcIn: 0, pic: undefined }, i, spec, clip.audio, 2, kind));
  }
  if (r.code !== 0) throw new JobError(`The footage couldn't be cut: ${r.stderr.trim().split("\n").pop()?.slice(0, 160) ?? "ffmpeg failed"}`);
}

/** The time (s) of a video's first picture, as composite() reads it (decoded, -copyts). */
async function firstFrameTime(file) {
  const times = await frameTimes(file, 1);
  return times.length ? times[0] : 0;
}

/**
 * A video's picture times in seconds, in order, as composite() reads them (decoded with -copyts: an MP4's edit list
 * moves its first pictures, which a stream copy's timestamps don't show). `max`: only the first ones.
 */
async function frameTimes(file, max = 0) {
  const list = `${file}.times`;
  const r = await run(await ffmpegPath(), ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-copyts", "-i", file, "-map", "0:v:0",
    ...(max ? ["-frames:v", String(max)] : []), "-enc_time_base", "demux", "-f", "framecrc", list]);
  if (r.code !== 0) return [];
  const text = await readFile(list, "utf8");
  await rm(list, { force: true });
  const tb = /#tb 0: (\d+)\/(\d+)/.exec(text);
  const scale = tb ? Number(tb[1]) / Number(tb[2]) : 1;
  return text.split("\n").filter((l) => /^0,/.test(l)).map((l) => Number(l.split(",")[2]) * scale).sort((x, y) => x - y);
}

/** The first output frame of each piece of the cut (pieces follow each other, each its `frames` long). */
function pieceStarts(spec) {
  const starts = [];
  let at = 0;
  for (const seg of spec.segments) {
    starts.push(at);
    at += seg.frames;
  }
  return starts;
}

/** The pieces a frame range a..b shows (and the first one's first frame, where a partial cut starts). */
function piecesFor(spec, [a, b]) {
  const starts = pieceStarts(spec);
  const ids = spec.segments.map((seg, i) => i).filter((i) => starts[i] <= b && starts[i] + spec.segments[i].frames - 1 >= a);
  return { ids, base: ids.length ? starts[ids[0]] : 0 };
}

/**
 * Pieces `ids` of the cut joined into `out`: "av" for their picture (a part's cut, for a range of the video) or "a"
 * for their sound (AAC, as the whole cut's). Cut `parallel` at a time, after `after`.
 */
async function cutPieces(clips, spec, ids, kind, out, { after = null, parallel = Math.max(1, Math.floor(VCPUS / 2)) } = {}) {
  const ffmpeg = await ffmpegPath();
  await after;
  let next = 0;
  const worker = async () => {
    while (next < ids.length) await cutPiece(ffmpeg, clips, spec, ids[next++], kind);
  };
  await Promise.all(Array.from({ length: Math.min(parallel, ids.length) }, worker));
  const list = `${out}.txt`;
  await writeFile(list, ids.map((i) => joinEntry(spec, i, segFile(i, kind))).join("\n"));
  const r = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list,
    ...(kind === "a" ? ["-map", "0:a:0", "-c:a", "aac", "-b:a", "192k"] : ["-map", "0:v:0", "-c:v", "copy", "-an"]), "-movflags", "+faststart", out]);
  await rm(list, { force: true });
  if (r.code !== 0) throw new JobError("The cut pieces couldn't be joined.");
  for (const i of ids) await rm(segFile(i, kind), { force: true });
  return out;
}

/**
 * Downloads clips `which` (indexes; the job's MEDIA_URL and JOB_TOKEN), four at a time; a promise of each one's path
 * (null for clips not asked for), resolved as it arrives.
 */
function downloadClips(spec, which) {
  if (!env.MEDIA_URL) throw new JobError("The footage for this render is missing.");
  const count = Math.max(1, Math.min(20, Number(spec.sources) || 1));
  const srcs = Array.from({ length: count }, (_, k) => path.join(WORK, k ? `source-${k}` : "source"));
  const wanted = [...new Set(which)].filter((k) => k >= 0 && k < count);
  const arrived = srcs.map(() => {
    let settle;
    const p = new Promise((resolve, reject) => (settle = { resolve, reject }));
    p.catch(() => undefined);
    return { p, ...settle };
  });
  for (let k = 0; k < count; k++) if (!wanted.includes(k)) arrived[k].resolve(null);
  let next = 0;
  const worker = async () => {
    while (next < wanted.length) {
      const k = wanted[next++];
      const url = k ? `${env.MEDIA_URL}${env.MEDIA_URL.includes("?") ? "&" : "?"}clip=${k}` : env.MEDIA_URL;
      try {
        await download(url, env.JOB_TOKEN, srcs[k], count > 1 ? [k / count, (k + 1) / count] : [0, 1]);
        arrived[k].resolve(srcs[k]);
      } catch (e) {
        arrived[k].reject(e);
      }
    }
  };
  const all = Promise.all(Array.from({ length: Math.min(4, Math.max(1, wanted.length)) }, worker));
  return { clips: arrived.map((a) => a.p), all, srcs };
}

/** The clips the pieces `ids` come from. */
const clipsOf = (spec, ids) => ids.map((i) => Math.max(0, spec.segments[i].src ?? 0));

/**
 * The video's frames split in time between this container (part 0, the first: it also downloads all the footage,
 * cuts the sound and puts the parts together, so it gets the smallest share) and `helpers` Era Box helpers. Split by
 * work, not frames: each frame costs its composite, a new look also Chrome's drawing (about 3x as much: frameKeys),
 * a frame of footage its cut. The same split on both sides (--segment).
 */
async function timeParts(spec, helpers) {
  const n = spec.durationInFrames;
  const keys = (await frameKeys(spec, 0, n - 1).catch(() => null)) ?? [];
  const seen = new Set();
  const cost = Array.from({ length: n }, (_, f) => {
    const k = keys[f] ?? `f${f}`;
    const fresh = !seen.has(k);
    seen.add(k);
    return 1 + (fresh ? 3 : 0);
  });
  const total = cost.reduce((x, y) => x + y, 0);
  const ownShare = Math.min(0.9, Math.max(0.05, Number(env.ERA_HELPER_OWN_SHARE) || 0.12));
  const targets = [ownShare * total];
  for (let h = 1; h <= helpers; h++) targets.push(ownShare * total + (h * (1 - ownShare) * total) / helpers);
  const parts = [];
  let start = 0;
  let acc = 0;
  for (let f = 0; f < n; f++) {
    acc += cost[f];
    const g = parts.length;
    if (g < helpers && acc >= targets[g] && f < n - 1) {
      parts.push([start, f]);
      start = f + 1;
    }
  }
  parts.push([start, n - 1]);
  return parts;
}

/**
 * One time part of the video, picture only, into `out`: its overlay drawn, its pieces of the footage cut (after the
 * drawing: both want every core) and the one laid over the other. `clips`: the footage (promises of paths).
 */
async function renderPart(spec, [a, b], clips, out, { local, onDrawn } = {}) {
  const { ids } = piecesFor(spec, [a, b]);
  const partCut = `${out}.cut.mp4`;
  // Chrome and the cut at once: an Era Box container's Chromes are held back by something other than its cores
  // (benchmark diag: ~25 frames a second with 8 or 16), so the cut mostly uses cores Chrome leaves idle.
  const cutting = cutPieces(clips, spec, ids, "av", partCut, { parallel: 2 });
  cutting.catch(() => undefined);
  const dir = await overlayFrames(out, spec, [a, b], { local, whole: false }).finally(() => onDrawn?.());
  await cutting;
  console.error(`era-render: (part ${a}-${b} cut by ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  // The part's cut starts at its first piece, which the whole cut has at exactly that piece's first frame.
  const { base } = piecesFor(spec, [a, b]);
  const shift = base / spec.fps - (await firstFrameTime(partCut));
  await layOverlay(out, spec, null, [a, b], dir, { whole: false, cutPath: partCut, shift });
  await rm(partCut, { force: true });
  return out;
}

/**
 * --segment PART PARTS OUT (an Era Box helper): time part PART of PARTS+1 (timeParts), picture only, into OUT: its
 * scene media, its overlay, the clips it shows (MEDIA_URL, JOB_TOKEN) cut and laid under it. Nothing else of the job.
 */
async function segmentPart(part, parts, out) {
  env.ERA_PART = "1";  // composite in smaller pieces at once (layOverlay)
  const spec = JSON.parse(await readFile(env.SPEC_PATH, "utf8"));
  const range = (await timeParts(spec, parts))[part];
  if (!range) throw new Error(`no part ${part}`);
  await mkdir(path.join(PREP, "public"), { recursive: true });
  const { ids } = piecesFor(spec, range);
  const dl = downloadClips(spec, clipsOf(spec, ids));
  dl.all.then(() => console.error(`era-render: (clips downloaded at ${((Date.now() - t0) / 1000).toFixed(1)}s)`), () => undefined);
  await fetchMedia(spec, path.join(PREP, "public"));
  await renderPart(spec, range, probeClips(dl.clips, await ffmpegPath()), out, { local: env.ERA_LOCAL === "1" });
  for (const s of dl.srcs) await rm(s, { force: true });
  mark(`part ${part} of ${parts} (frames ${range[0]}-${range[1]})`);
}

// ── Remotion ────────────────────────────────────────────────────────────────

/** Bundles the composition once per version of its source (the snapshot keeps it); once per process. */
let bundling = null;
function bundleDir() {
  bundling ??= makeBundle();
  return bundling;
}

async function makeBundle() {
  // Every file under src/, subfolders included (src/engines, src/kit): readFile on a folder throws EISDIR.
  const files = (await readdir(path.join(APP, "src"), { recursive: true, withFileTypes: true }))
    .filter((d) => d.isFile())
    .map((d) => path.relative(path.join(APP, "src"), path.join(d.parentPath ?? d.path, d.name)))
    .sort();
  const hash = createHash("sha256");
  for (const f of files) hash.update(f).update(await readFile(path.join(APP, "src", f)));
  const dir = path.join(APP, "bundles", hash.digest("hex").slice(0, 16));
  if (existsSync(path.join(dir, "index.html"))) {
    if (env.BUNDLE_COPY !== "1") return dir;
    const copy = path.join(WORK, "bundle");
    if (!existsSync(path.join(copy, "index.html"))) await cp(dir, copy, { recursive: true });
    return copy;
  }
  const { bundle } = await import("@remotion/bundler");
  await mkdir(path.join(APP, "public"), { recursive: true });
  await bundle({ entryPoint: path.join(APP, "src", "index.ts"), outDir: dir, publicDir: path.join(APP, "public") });
  return dir;
}

/**
 * A launch film's brand logo, downloaded into the bundle's public folder and checked: only a real PNG, JPEG or WebP of
 * at most 2 MB is drawn (never SVG or anything else). Anything wrong, and the film falls back to the name's own mark.
 */
async function fetchLaunchLogo(spec, publicDir) {
  const brand = spec.launch?.brand;
  if (!brand?.logo) return;
  try {
    let bytes;
    // A local render (--local) may name a file on disk; a job's logo is always https (Era signs it).
    if (brand.logo.startsWith("file://") && process.argv.includes("--local")) bytes = new Uint8Array(await readFile(fileURLToPath(brand.logo)));
    else {
      if (!/^https:\/\//.test(brand.logo)) throw new Error("not https");
      const res = await fetch(brand.logo, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "EraRender/1.0" } });
      if (!res.ok) throw new Error(`http ${res.status}`);
      bytes = new Uint8Array(await res.arrayBuffer());
    }
    const info = bytes.byteLength <= MAX_LOGO_BYTES ? logoInfo(bytes) : null;
    if (!info) throw new Error("not a PNG, JPEG or WebP of at most 2 MB");
    const file = `brand-logo-${process.pid}.${info.type === "jpeg" ? "jpg" : info.type}`;
    await writeFile(path.join(publicDir, file), bytes);
    brand.logoFile = file;
    brand.logoAspect = Math.max(0.25, Math.min(8, info.width / info.height));
  } catch (e) {
    console.error(`era-render: brand logo skipped (${(e?.message ?? String(e)).slice(0, 80)})`);
    delete brand.logo;
    delete brand.logoFile;
    brand.watermark = false;
  }
}

/** Downloads each scene's media into the bundle's public folder; a scene whose download fails loses its media. */
async function fetchMedia(spec, publicDir) {
  const byUrl = new Map();
  let n = 0;
  for (const scene of spec.scenes ?? []) {
    const m = scene.media;
    if (!m?.url) continue;
    if (!byUrl.has(m.url)) {
      const ext = m.kind === "logo" ? "svg" : m.kind === "video" ? "mp4" : (/\.(png|webp|jpe?g)(?:\?|$)/i.exec(m.url)?.[1] ?? "jpg").toLowerCase();
      const file = `media-${process.pid}-${n++}.${ext}`;
      byUrl.set(m.url, (async () => {
        try {
          // An AI image Era generated comes in with the spec, as a local file.
          if (m.url.startsWith("file://")) {
            await copyFile(fileURLToPath(m.url), path.join(publicDir, file));
            return file;
          }
          // The customer's own b-roll: downloaded from Era with this render's token, then made playable (H.264,
          // no sound, at most a minute and 1920 px), since phones film in formats the browser can't always draw.
          const broll = /^era-media:broll\/(\d{1,2})$/.exec(m.url);
          if (broll) {
            if (!env.MEDIA_URL || !env.JOB_TOKEN) return null;
            const raw = path.join(WORK, `broll-${broll[1]}`);
            const url = `${env.MEDIA_URL}${env.MEDIA_URL.includes("?") ? "&" : "?"}broll=${broll[1]}`;
            const res = await fetch(url, { headers: { Authorization: `Bearer ${env.JOB_TOKEN}` }, signal: AbortSignal.timeout(10 * 60_000) });
            if (!res.ok || !res.body) return null;
            await pipeline(Readable.fromWeb(res.body), createWriteStream(raw));
            const r = await run(await ffmpegPath(), [
              "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-t", "60", "-an",
              "-vf", "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
              "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-movflags", "+faststart", path.join(publicDir, file),
            ]);
            await rm(raw, { force: true });
            return r.code === 0 ? file : null;
          }
          const res = await fetch(m.url, { signal: AbortSignal.timeout(90_000), headers: { "User-Agent": "EraRender/1.0" } });
          if (!res.ok || !res.body) return null;
          await pipeline(Readable.fromWeb(res.body), createWriteStream(path.join(publicDir, file)));
          return file;
        } catch {
          return null;
        }
      })());
    }
  }
  const files = new Map();
  for (const [url, p] of byUrl) files.set(url, await p);
  for (const scene of spec.scenes ?? []) {
    if (!scene.media?.url) continue;
    const file = files.get(scene.media.url);
    if (file) scene.media.file = file;
    else delete scene.media;
  }
  return [...files.values()].filter(Boolean).concat(await fetchCutouts(spec, publicDir));
}

/**
 * The pro short-form "cutout" scenes: the speaker cut out of the footage at the scene's middle, as a white-edged
 * sticker (src/cutout.mjs). Only the one frame is read (ffmpeg seeks the clip by range requests). A scene whose
 * cut-out can't be made is drawn as word cards instead; a render never fails over one.
 */
async function fetchCutouts(spec, publicDir) {
  const wanted = (spec.scenes ?? []).filter((s) => s.primitive === "cutout" && !s.media);
  if (!wanted.length) return [];
  const ffmpeg = await ffmpegPath();
  const fps = spec.fps;
  const local = (env.ERA_CUTOUT_SRC ?? "").split(",").filter(Boolean);
  const made = [];
  let n = 0;
  for (const scene of wanted) {
    const t = (scene.start + scene.end) / 2;
    const frame = Math.round(t * fps);
    const seg = (spec.segments ?? []).find((g) => frame >= g.startFrame && frame < g.startFrame + g.frames);
    const file = `cutout-${process.pid}-${n++}.png`;
    let ok = false;
    if (seg && spec.hasFootage) {
      const k = seg.src ?? 0;
      const at = seg.srcIn + ((frame - seg.startFrame) / fps) * (seg.speed ?? 1);
      const source = local[k] ?? (env.MEDIA_URL ? (k ? `${env.MEDIA_URL}${env.MEDIA_URL.includes("?") ? "&" : "?"}clip=${k}` : env.MEDIA_URL) : null);
      const headers = local[k] ? null : env.JOB_TOKEN ? `Authorization: Bearer ${env.JOB_TOKEN}\r\n` : null;
      if (source) ok = await cutoutSticker(ffmpeg, source, at, path.join(publicDir, file), { headers, maxH: Math.min(1280, spec.height) }).catch(() => false);
    }
    if (ok) {
      scene.media = { kind: "photo", url: `era-cutout:${file}`, file, credit: "" };
      made.push(file);
    } else {
      scene.primitive = "word_cards";
    }
  }
  return made;
}

/**
 * The sound design, synthesised (no samples, nothing to license). Each starts at its cue: a whoosh of
 * filtered pink noise that swells into the cut (its peak lands SWELL seconds in, matching the cue's
 * lead in src/lib/render/spec.ts), a sub-bass hit with a pitch drop, and a short sine pop.
 */
const SWELL = 0.18;
const SOUNDS = {
  whoosh: `anoisesrc=d=0.5:c=pink:r=48000:a=0.7,highpass=f=350,lowpass=f=5500,afade=t=in:d=${SWELL}:curve=exp,afade=t=out:st=${SWELL}:d=0.32:curve=exp,volume=-3dB`,
  hit: "aevalsrc=exprs='sin(2*PI*(50+160*exp(-28*t))*t)*exp(-8*t)':c=stereo:s=48000:d=0.45,volume=-9dB",
  pop: "aevalsrc=exprs='sin(2*PI*(900-500*t)*t)*exp(-38*t)':c=stereo:s=48000:d=0.15,volume=-20dB",
};

/**
 * Voice clean-up for the creator's own audio: rumble off, gentle broadband noise reduction that tracks
 * the room, less mud, more presence, softer "s" sounds and an even level, before the effects go in.
 */
const VOICE = "highpass=f=75,afftdn=nf=-25:tn=1,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1:g=2.5,deesser=i=0.4,acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2";

/**
 * The filter graph for the finished soundtrack, from `base` (an input label: the video's audio, or
 * silence): the voice clean-up (`voice`), background music from input `music` (levelled well under the
 * voice, faded in and out, and ducked further while anyone speaks), the cues' sounds (extra inputs
 * numbered from `first`), all levelled to -14 LUFS, true peak held at or under -1 dBTP.
 */
/** A cue's own level from the manual editor (`gain`, dB, −24…+12), as a filter step, or nothing. */
const gainOf = (c) => (Number.isFinite(c.gain) && c.gain !== 0 ? `,volume=${Math.min(12, Math.max(-24, c.gain)).toFixed(1)}dB` : "");

function audioGraph({ cues, base, first, voice, music, duration, speech, bed = -30, fadeIn = 1, musicVolume = 1 }) {
  // One-pass loudnorm lets transients through and AAC adds inter-sample overshoot, so a 4x-oversampled
  // look-ahead limiter at -2 dBFS follows it: the encoded file's true peak stays at or under -1 dBTP.
  const LEVEL = "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=192000,alimiter=limit=0.794:level=0,aresample=48000";
  // Library recordings (a cue with a fetched `file`) are one input each file; the rest share the synthesized sounds.
  const files = [...new Set(cues.filter((c) => c.file).map((c) => c.file))];
  const synth = cues.filter((c) => !c.file);
  const kinds = Object.keys(SOUNDS).filter((k) => synth.some((c) => c.sound === k));
  const inputs = [...kinds.flatMap((k) => ["-f", "lavfi", "-i", SOUNDS[k]]), ...files.flatMap((f) => ["-i", f])];
  const parts = [];
  // The voice: cleaned up, and at a steady level when music has to sit under it.
  const prep = ["aformat=channel_layouts=stereo:sample_rates=48000", voice ? VOICE : null, music !== null ? "loudnorm=I=-16:TP=-2" : null].filter(Boolean).join(",");
  parts.push(`[${base}]${prep}[voice]`);
  let main = "voice";
  const labels = [];
  if (music !== null) {
    const fadeOut = Math.max(0, duration - 2).toFixed(3);
    parts.push(`[${music}:a]aformat=channel_layouts=stereo:sample_rates=48000,loudnorm=I=${bed}:TP=-8,${musicVolume !== 1 ? `volume=${musicVolume.toFixed(3)},` : ""}afade=t=in:d=${fadeIn},afade=t=out:st=${fadeOut}:d=2[music]`);
    if (speech) {
      parts.push(`[${main}]asplit=2[main][key]`, "[music][key]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=400[bed]");
      main = "main";
    } else {
      parts.push("[music]anull[bed]");
    }
    labels.push("[bed]");
  }
  files.forEach((f, i) => {
    const mine = cues.filter((c) => c.file === f);
    const tag = `f${i}`;
    // Library sounds come levelled per family; they sit under the voice like the synthesized ones (-6 dB).
    parts.push(`[${first + kinds.length + i}:a]aformat=channel_layouts=stereo:sample_rates=48000,volume=-6dB,asplit=${mine.length}${mine.map((_, j) => `[${tag}${j}r]`).join("")}`);
    mine.forEach((c, j) => {
      parts.push(`[${tag}${j}r]adelay=delays=${Math.round(c.at * 1000)}:all=1${gainOf(c)}[${tag}${j}]`);
      labels.push(`[${tag}${j}]`);
    });
  });
  kinds.forEach((k, i) => {
    const mine = synth.filter((c) => c.sound === k);
    parts.push(`[${first + i}:a]aformat=channel_layouts=stereo:sample_rates=48000,asplit=${mine.length}${mine.map((_, j) => `[${k}${j}r]`).join("")}`);
    mine.forEach((c, j) => {
      parts.push(`[${k}${j}r]adelay=delays=${Math.round(c.at * 1000)}:all=1${gainOf(c)}[${k}${j}]`);
      labels.push(`[${k}${j}]`);
    });
  });
  parts.push(labels.length ? `[${main}]${labels.join("")}amix=inputs=${labels.length + 1}:duration=first:normalize=0,${LEVEL}[out]` : `[${main}]${LEVEL}[out]`);
  return { inputs, graph: parts.join(";") };
}

/**
 * Downloads the library recordings the cues ask for (Era's SFX library, served by Epoch) into PREP; a cue whose file
 * can't be had keeps its synthesized sound. Each distinct file is fetched once, all at the same time.
 */
async function fetchSfx(spec) {
  const cues = Array.isArray(spec.sfx) ? spec.sfx.filter((c) => c && typeof c.url === "string" && /^https:\/\//.test(c.url)) : [];
  if (!cues.length) return;
  const dir = path.join(PREP, "sfx");
  await mkdir(dir, { recursive: true });
  const urls = [...new Set(cues.map((c) => c.url))].slice(0, 80);
  const got = new Map();
  await Promise.all(urls.map(async (url, i) => {
    const file = path.join(dir, `s${i}.ogg`);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "EraRender/1.0" } });
      if (!res.ok || !res.body) return;
      await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
      got.set(url, file);
    } catch {
      // the synthesized sound plays instead
    }
  }));
  for (const c of spec.sfx) if (c && got.has(c.url)) c.file = got.get(c.url);
}

/** Downloads the plan's background music (a public Creative Commons track); null if there is none or it fails. */
async function fetchMusic(spec) {
  if (!spec.music?.url) return null;
  const file = path.join(WORK, "music");
  try {
    // A launch film's score is written for its beat grid here, with its sound design baked in.
    if (spec.music.url === "launch:score" && spec.launch) {
      await writeFile(file, launchSoundtrack(spec));
      return file;
    }
    if (spec.music.url.startsWith("file://")) {
      await copyFile(fileURLToPath(spec.music.url), file);
      return file;
    }
    const res = await fetch(spec.music.url, { signal: AbortSignal.timeout(90_000), headers: { "User-Agent": "EraRender/1.0" } });
    if (!res.ok || !res.body) return null;
    await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
    return file;
  } catch {
    return null;
  }
}

/**
 * Downloads or synthesises the plan's voiceover when rendering without footage. A voiceover Era made for the edit
 * (it comes in with the spec as a file://) is used with footage too: it is laid over the footage's own sound.
 */
async function fetchVoiceover(spec) {
  if (!spec.voiceover) return null;
  if (spec.hasFootage && !spec.voiceover.url?.startsWith("file://")) return null;
  const file = path.join(WORK, "voiceover.mp3");
  try {
    if (spec.voiceover.url?.startsWith("data:audio/")) {
      const b64 = spec.voiceover.url.split(",")[1];
      if (!b64) return null;
      await writeFile(file, Buffer.from(b64, "base64"));
      return file;
    }
    if (spec.voiceover.url?.startsWith("file://")) {
      await copyFile(fileURLToPath(spec.voiceover.url), file);
      return file;
    }
    // A launch film: each scene's line spoken where its scene starts.
    if (spec.launch && !spec.voiceover.url && spec.launch.scenes?.some((sc) => sc.say)) {
      const speak = async (line, to) => {
        const res = await fetch(`https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(line)}`, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "Mozilla/5.0" } });
        if (!res.ok || !res.body) return false;
        await pipeline(Readable.fromWeb(res.body), createWriteStream(to));
        return true;
      };
      const made = await launchVoiceover({ spec, dir: WORK, ffmpeg: await ffmpegPath(), run, speak });
      if (made) {
        if (made !== file) await rename(made, file);
        return file;
      }
    }
    const text = (spec.voiceover.text ?? "").trim();
    // The built-in voice takes about 200 characters a request: a longer script (a launch film's) is spoken in
    // sentence-sized pieces and joined, instead of being cut off after its first lines.
    if (!spec.voiceover.url && text.length > 190) {
      const pieces = (text.match(/[^.!?]+[.!?]*\s*/g) ?? [text]).reduce((acc, sentence) => {
        const last = acc[acc.length - 1];
        if (last !== undefined && (last + sentence).length <= 190) acc[acc.length - 1] = last + sentence;
        else acc.push(sentence.slice(0, 190));
        return acc;
      }, []).map((p) => p.trim()).filter(Boolean).slice(0, 12);
      const parts = [];
      for (const [i, piece] of pieces.entries()) {
        const res = await fetch(`https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(piece)}`, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "Mozilla/5.0" } });
        if (!res.ok || !res.body) break;
        const part = path.join(WORK, `vo-${i}.mp3`);
        await pipeline(Readable.fromWeb(res.body), createWriteStream(part));
        parts.push(part);
      }
      if (!parts.length) return null;
      const ffmpeg = await ffmpegPath();
      const r = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...parts.flatMap((f) => ["-i", f]),
        "-filter_complex", `${parts.map((_, i) => `[${i}:a]`).join("")}concat=n=${parts.length}:v=0:a=1[a]`, "-map", "[a]", "-c:a", "libmp3lame", "-b:a", "128k", file]);
      return r.code === 0 ? file : null;
    }
    const url = spec.voiceover.url || (text
      ? `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(text.slice(0, 200))}`
      : null);
    if (!url) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok || !res.body) return null;
    await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
    return file;
  } catch {
    return null;
  }
}

/**
 * Finishes the soundtrack: cleans up the creator's voice, lays the background music under it, mixes in
 * the sound effects and levels it all to -14 LUFS (the loudness YouTube, TikTok and Instagram play at).
 * The picture is copied as is; the music's credit goes into the file's metadata. Each step that fails
 * is dropped in turn (clean-up, then music, then effects); if even levelling fails, the video keeps its
 * audio as it was.
 */
async function finishAudio(file, spec, musicFile = null, voiceoverFile = null) {
  const ffmpeg = await ffmpegPath();
  let hasAudio = /Audio:/.test((await run(ffmpeg, ["-hide_banner", "-i", file])).stderr);
  // If we have a synthesized neural voiceover and the video has no footage audio, mux the voiceover in as 0:a first.
  if (!hasAudio && voiceoverFile) {
    const muxed = `${file}.vo.mp4`;
    const rVo = await run(ffmpeg, [
      "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
      "-i", file, "-i", voiceoverFile,
      "-filter_complex", `[1:a]aformat=channel_layouts=stereo:sample_rates=48000,apad=whole_dur=${spec.duration}[vo]`,
      "-map", "0:v?", "-map", "[vo]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", String(spec.duration), muxed,
    ]);
    if (rVo.code === 0) {
      await rename(muxed, file);
      hasAudio = true;
    } else {
      await rm(muxed, { force: true });
    }
  }
  // A voiceover over footage: the footage's own sound sits well under it (ducked while the voiceover speaks).
  if (hasAudio && voiceoverFile && spec.hasFootage) {
    const mixed = `${file}.vomix.mp4`;
    const rMix = await run(ffmpeg, [
      "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
      "-i", file, "-i", voiceoverFile,
      "-filter_complex",
      `[1:a]aformat=channel_layouts=stereo:sample_rates=48000,apad=whole_dur=${spec.duration},asplit=2[vo][key];` +
        "[0:a]aformat=channel_layouts=stereo:sample_rates=48000,volume=0.6[bed];" +
        "[bed][key]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=500[ducked];" +
        "[ducked][vo]amix=inputs=2:duration=first:normalize=0[a]",
      "-map", "0:v?", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", String(spec.duration), mixed,
    ]);
    if (rMix.code === 0) await rename(mixed, file);
    else await rm(mixed, { force: true });
  }
  const cues = Array.isArray(spec.sfx) ? spec.sfx.filter((c) => c && SOUNDS[c.sound] && c.at >= 0 && c.at < spec.duration) : [];
  const tmp = `${file}.audio.mp4`;
  const voice = hasAudio && (spec.hasFootage || Boolean(voiceoverFile));
  // The six-bus master with two-pass loudness (src/master.mjs), when Era asked for it; the single-pass path below is
  // the fallback for anything it can't do.
  if (spec.audioMaster === "six_bus" && (hasAudio || cues.length || musicFile)) {
    const done = await sixBusFinish(ffmpeg, file, spec, { hasAudio, cues, musicFile, voice }).catch((err) => {
      console.error(`era-render: six-bus master skipped (${String(err?.message ?? err).slice(0, 160)})`);
      return null;
    });
    if (done) {
      console.error(`era-render: six-bus master ${JSON.stringify({ lufs: done.got.lufs, truePeak: done.got.truePeak, attempts: done.attempt })}`);
      await rename(done.tmp, file);
      return;
    }
    await rm(`${file}.master.mp4`, { force: true });
  }
  // Most to least: everything, then without clean-up, without music, without effects.
  const all = [[voice, Boolean(musicFile), cues.length > 0], [false, Boolean(musicFile), cues.length > 0], [false, false, cues.length > 0], [false, false, false]];
  const tries = all.filter((t, i) => all.findIndex((u) => u.join() === t.join()) === i);
  for (const [withVoice, withMusic, withCues] of tries) {
    if (!hasAudio && !withCues && !withMusic) return; // silence needs no levelling
    // Inputs: the video, then silence the video's length when it has no audio track, then the music, then the cues' sounds.
    const silence = hasAudio ? [] : ["-f", "lavfi", "-t", String(spec.duration), "-i", "anullsrc=r=48000:cl=stereo"];
    const musicIn = withMusic ? ["-stream_loop", "-1", "-t", String(spec.duration), "-i", musicFile] : [];
    const musicIndex = withMusic ? (hasAudio ? 1 : 2) : null;
    const first = 1 + (hasAudio ? 0 : 1) + (withMusic ? 1 : 0);
    const { inputs, graph } = audioGraph({
      cues: withCues ? cues : [], base: hasAudio ? "0:a" : "1:a", first, voice: withVoice, music: musicIndex, duration: spec.duration, speech: hasAudio,
      musicVolume: Number.isFinite(spec.music?.volume) ? Math.min(2, Math.max(0, spec.music.volume)) : 1,
      // A launch film's score carries the film (and its sound design): it sits ~8 dB under the voice, not ~14.
      ...(spec.launch ? { bed: -22, fadeIn: 0.01 } : {}),
    });
    const meta = withMusic && spec.music?.credit ? ["-metadata", `comment=${spec.music.credit}`] : [];
    const r = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", file, ...silence, ...musicIn, ...inputs,
      "-filter_complex", graph, "-map", "0:v?", "-map", "[out]", "-c:v", "copy", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", ...meta, "-movflags", "+faststart", tmp]);
    if (r.code === 0) {
      await rename(tmp, file);
      return;
    }
    await rm(tmp, { force: true });
  }
}

/**
 * The six-bus finish: the same inputs finishAudio uses (the video's sound or silence, the looped music, the cues'
 * sounds), routed onto Rushes' six buses and mastered in two passes (src/master.mjs). Answers null when it couldn't.
 */
async function sixBusFinish(ffmpeg, file, spec, { hasAudio, cues, musicFile, voice }) {
  const files = [...new Set(cues.filter((c) => c.file).map((c) => c.file))];
  const synth = cues.filter((c) => !c.file);
  const kinds = Object.keys(SOUNDS).filter((k) => synth.some((c) => c.sound === k));
  const silence = hasAudio ? [] : ["-f", "lavfi", "-t", String(spec.duration), "-i", "anullsrc=r=48000:cl=stereo"];
  const musicIn = musicFile ? ["-stream_loop", "-1", "-t", String(spec.duration), "-i", musicFile] : [];
  const musicIndex = musicFile ? (hasAudio ? 1 : 2) : null;
  const first = 1 + (hasAudio ? 0 : 1) + (musicFile ? 1 : 0);
  const cueInputs = [
    ...kinds.map((k, i) => ({ index: first + i, cues: synth.filter((c) => c.sound === k).map((c) => ({ ...c, bus: busOfCue(c) })) })),
    ...files.map((f, i) => ({ index: first + kinds.length + i, preGainDb: -6, cues: cues.filter((c) => c.file === f).map((c) => ({ ...c, bus: busOfCue(c) })) })),
  ];
  const parts = sixBusInputs({
    base: hasAudio ? "0:a" : "1:a", music: musicIndex, cueInputs, duration: spec.duration, preLevelVoice: voice && musicIndex !== null,
    musicVolume: Number.isFinite(spec.music?.volume) ? Math.min(2, Math.max(0, spec.music.volume)) : 1,
    ...(spec.launch ? { bed: -22, fadeIn: 0.01 } : {}),
  });
  const inputArgs = [...silence, ...musicIn, ...kinds.flatMap((k) => ["-f", "lavfi", "-i", SOUNDS[k]]), ...files.flatMap((f) => ["-i", f])];
  const meta = musicFile && spec.music?.credit ? ["-metadata", `comment=${spec.music.credit}`] : [];
  const target = spec.audioLoudness === "competitive" ? -12 : -14;
  return masterSixBus({ ffmpeg, run, file, inputArgs, parts, target, meta });
}

// ── Prepared renders ────────────────────────────────────────────────────────
// A render is prepared once (footage cut, the scenes' media, music and voiceover downloaded) into PREP, then drawn
// either whole (--single) or in frame ranges (--chunk) that Era Box draws on several containers at once and joins
// (--assemble: the pieces' pictures are joined as they are, and the soundtrack, which comes only from the cut
// footage, is laid under them once, so there is no seam in the sound).

/** spec.json (the spec with each scene's media file resolved) and public/ (the cut and the media): all a chunk needs. */
const PREP = path.join(WORK, "prep");
const CHUNKS = path.join(WORK, "chunks");
const ENCODE = { codec: "h264", crf: 20, x264Preset: env.ERA_X264_PRESET || "veryfast", pixelFormat: "yuv420p" };

const t0 = Date.now();
let tLast = t0;
/** One line per stage in the job's log (the container's), so a slow render shows where the time went. */
function mark(stage) {
  const now = Date.now();
  console.error(`era-render: ${stage} ${((now - tLast) / 1000).toFixed(1)}s (at ${((now - t0) / 1000).toFixed(1)}s)`);
  tLast = now;
}

async function prepare(spec, cutFile) {
  await mkdir(path.join(PREP, "public"), { recursive: true });
  let videoFile = null;
  if (cutFile) {
    videoFile = `cut-${process.pid}.mp4`;
    await rename(cutFile, path.join(PREP, "public", videoFile));
  }
  // The media, the music and the voiceover download at once (the music used to wait for the whole render).
  await Promise.all([fetchMedia(spec, path.join(PREP, "public")), fetchLaunchLogo(spec, path.join(PREP, "public")), fetchMusic(spec), fetchVoiceover(spec), fetchSfx(spec),
    videoFile ? withFaces(spec, path.join(PREP, "public", videoFile)) : null, videoFile ? withMattes(spec, path.join(PREP, "public", videoFile), path.join(PREP, "public")) : null]);
  await writeFile(path.join(PREP, "spec.json"), JSON.stringify({ spec, videoFile }));
  // How many frames Chrome will actually draw (the overlay's distinct looks, or every frame without footage), so
  // Era Box can tell a cheap render (drawn whole, at once) from a heavy one (split across containers).
  const keys = videoFile && env.ERA_OVERLAY !== "0" ? await frameKeys(spec, 0, spec.durationInFrames - 1) : null;
  await writeFile(path.join(PREP, "draw.json"), JSON.stringify({ frames: spec.durationInFrames, drawn: keys ? new Set(keys).size : spec.durationInFrames }));
  mark("media");
}

/** spec.faces from the cut, when the server asked to keep text off faces (spec.avoidFaces). Never fails a render. */
async function withFaces(spec, cutFile) {
  if (!spec.avoidFaces || spec.faces) return;
  try {
    const track = await scanFaces(await ffmpegPath(), cutFile);
    if (track) spec.faces = track;
    mark(`faces (${track ? track.boxes.filter((b) => b.length).length : 0} of ${track?.boxes.length ?? 0} looks with a face)`);
  } catch (e) {
    console.error(`era-render: face scan skipped (${(e?.message ?? String(e)).slice(0, 200)})`);
  }
}

/** The person's mattes for "depth" captions (src/depth.mjs). Never fails a render: without them they're drawn in front. */
async function withMattes(spec, cutFile, publicDir) {
  if (spec.depthMattes || !spec.captions.some((c) => c.style === "depth")) return;
  try {
    const made = await makeDepthMattes(spec, await ffmpegPath(), cutFile, publicDir);
    mark(`depth mattes (${made})`);
  } catch (e) {
    spec.depthMattes = { fps: 15, spans: [] };
    console.error(`era-render: depth mattes skipped (${(e?.message ?? String(e)).slice(0, 200)})`);
  }
}

/**
 * How many frames Chrome draws for this render over footage (the overlay's distinct looks), or null when it isn't
 * drawn the overlay way. Only the spec is needed, so it is known before anything downloads.
 */
async function overlayDrawn(spec) {
  if (!spec.hasFootage || env.ERA_OVERLAY === "0") return null;
  const keys = await frameKeys(spec, 0, spec.durationInFrames - 1);
  return keys ? new Set(keys).size : null;
}

/**
 * A whole render in this one process, with Chrome drawing the overlay while the footage downloads and is cut (they
 * need nothing from each other): Era Box's --prepare runs this for a render it would draw whole anyway (ERA_WHOLE_DRAWN,
 * app.py's RENDER_WHOLE_DRAWN), instead of preparing everything first and starting --single after. `footageFn` gives
 * the cut. Leaves prep/ as --prepare does (spec.json, draw.json) and prep/whole.json to tell Era Box it's done.
 */
async function prepareWhole(spec, footageFn, drawn, { local = env.ERA_LOCAL === "1", clipsFn = null } = {}) {
  // Keeping text off faces needs the cut before Chrome draws (the face track places the text): cut first, then draw,
  // all here (no helpers, which would draw without the track).
  // Depth captions likewise need the person's matte from the cut.
  const wantsFaces = spec.avoidFaces && !spec.faces;
  const wantsMattes = !spec.depthMattes && spec.captions.some((c) => c.style === "depth");
  if (spec.hasFootage && (wantsFaces || wantsMattes)) {
    const cutFile = await footageFn(Promise.resolve());
    await Promise.all([withFaces(spec, cutFile), withMattes(spec, cutFile, path.join(PREP, "public"))]);
    if (spec.avoidFaces && !spec.faces) spec.faces = { fps: 2, boxes: [] };  // looked, found nothing readable: don't look again
    spec.depthMattes ??= { fps: 15, spans: [] };
    return prepareWhole(spec, async () => cutFile, drawn, { local });
  }
  const helpers = helperParts();
  if (helpers > 0 && clipsFn) return prepareWithHelpers(spec, clipsFn, drawn, helpers, { local });
  const pub = path.join(PREP, "public");
  await mkdir(pub, { recursive: true });
  const out = path.join(WORK, "out.mp4");
  const last = spec.durationInFrames - 1;
  // The scenes' photos and b-roll first (the overlay draws them), then Chrome; the sound downloads alongside.
  const scenes = Promise.all([fetchMedia(spec, pub), fetchLaunchLogo(spec, pub)]);
  const sound = Promise.all([fetchMusic(spec), fetchVoiceover(spec), fetchSfx(spec)]);
  for (const p of [scenes, sound]) p.catch(() => undefined);  // awaited below, after the cut
  // The cutting waits for this container's own Chrome work only (not for helpers' parts still on their way).
  let ownDone;
  const own = new Promise((r) => (ownDone = r));
  const frames = scenes.then(() => overlayFrames(out, spec, [0, last], { local, whole: true, onOwnDone: ownDone })).catch((e) => {
    console.error(`era-render: overlay draw failed (${(e?.message ?? String(e)).slice(0, 200)}); drawing after the cut`);
    return null;
  }).finally(() => ownDone());
  let cutFile;
  try {
    // The footage downloads while Chrome draws; the cutting (all cores) starts once Chrome is done.
    cutFile = await footageFn(own);
  } catch (e) {
    await frames;  // Chrome finishes (or fails) before the job reports, so nothing is left drawing
    throw e;
  }
  const videoFile = `cut-${process.pid}.mp4`;
  await rename(cutFile, path.join(pub, videoFile));
  await Promise.all([scenes, sound]);
  await writeFile(path.join(PREP, "spec.json"), JSON.stringify({ spec, videoFile }));
  await writeFile(path.join(PREP, "draw.json"), JSON.stringify({ frames: spec.durationInFrames, drawn }));
  mark("media");
  let dir = await frames;
  if (dir) {
    try {
      // The picture (the overlay laid over the cut) and the finished sound (the cut's sound mixed and levelled) at
      // once, then put together: the sound needs nothing from the picture.
      const sound = path.join(WORK, "sound.mp4");
      const ffmpeg = await ffmpegPath();
      const picture = layOverlay(out, spec, videoFile, [0, last], dir, { whole: true, sound: false });
      const mixed = run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", path.join(pub, videoFile), "-map", "0:a:0",
        // The sound ends with the picture, as it did when it was joined to it first ("-shortest").
        "-t", ((last + 1) / spec.fps).toFixed(6), "-c", "copy", sound])
        .then(async (r) => {
          if (r.code !== 0) throw new Error(`sound: ${r.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
          const has = (f) => (existsSync(f) ? f : null);
          await finishAudio(sound, spec, has(path.join(WORK, "music")), has(path.join(WORK, "voiceover.mp3")));
        });
      mixed.catch(() => undefined);
      await picture;
      await mixed;
      const muxed = `${out}.mux.mp4`;
      const m = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", out, "-i", sound,
        "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "+faststart", muxed]);
      if (m.code !== 0) throw new Error(`mux: ${m.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
      await rename(muxed, out);
      await rm(sound, { force: true });
      mark("audio (alongside the composite)");
      await writeFile(path.join(PREP, "whole.json"), JSON.stringify({ out }));
      return out;
    } catch (e) {
      console.error(`era-render: overlay lay failed (${(e?.message ?? String(e)).slice(0, 200)}); drawing again`);
      dir = null;
    }
  }
  if (!dir) await draw(out, { local });
  await soundtrack(out);
  await writeFile(path.join(PREP, "whole.json"), JSON.stringify({ out }));
  return out;
}

/**
 * A whole render split in time with Era Box's helpers: each helper renders its part of the picture (overlay drawn,
 * footage cut, one laid over the other: --segment) in its own container while this one renders the first part, cuts
 * the sound of the whole edit and mixes it; then the parts are joined (stream copy) and the sound put under them.
 * A part a helper doesn't deliver (ERA_HELPER_WAIT_S) is rendered here. `clipsFn(which)`: downloadClips' result.
 */
async function prepareWithHelpers(spec, clipsFn, drawn, helpers, { local }) {
  const pub = path.join(PREP, "public");
  await mkdir(pub, { recursive: true });
  const ffmpeg = await ffmpegPath();
  const out = path.join(WORK, "out.mp4");
  const n = spec.durationInFrames;
  const parts = await timeParts(spec, helpers);
  const scenes = Promise.all([fetchMedia(spec, pub), fetchLaunchLogo(spec, pub)]);
  const music = Promise.all([fetchMusic(spec), fetchVoiceover(spec), fetchSfx(spec)]);
  for (const p of [scenes, music]) p.catch(() => undefined);
  const all = spec.segments.map((_, i) => i);
  const dl = clipsFn(clipsOf(spec, all));
  const clips = probeClips(dl.clips, ffmpeg);
  dl.all.then(() => progress("download", 1), () => undefined);
  const file = (g) => path.join(WORK, `part-${g}.mp4`);
  const sound = path.join(WORK, "sound.mp4");
  // The whole edit's sound, cut as soon as the footage is here (it's light), then mixed.
  const mixed = (async () => {
    await cutPieces(clips, spec, all, "a", `${sound}.src.mp4`, { parallel: 2 });
    const r = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", `${sound}.src.mp4`, "-map", "0:a:0",
      // The sound ends with the picture, as it did when it was joined to it first ("-shortest").
      "-t", (n / spec.fps).toFixed(6), "-c", "copy", sound]);
    if (r.code !== 0) throw new Error(`sound: ${r.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
    await rm(`${sound}.src.mp4`, { force: true });
    await music;
    const has = (f) => (existsSync(f) ? f : null);
    await finishAudio(sound, spec, has(path.join(WORK, "music")), has(path.join(WORK, "voiceover.mp3")));
  })();
  mixed.catch(() => undefined);
  // This container's part: Chrome draws its overlay (the scenes' media first), then its pieces are cut and laid.
  await scenes;
  await renderPart(spec, parts[0], clips, file(0), { local });
  void progress("render", 0.6);
  mark(`part 0 (frames ${parts[0][0]}-${parts[0][1]})`);
  // The helpers' parts; one that doesn't come is rendered here.
  for (let g = 1; g < parts.length; g++) {
    if (!(await helperPart(g, parts[g][1] - parts[g][0] + 1))) {
      await renderPart(spec, parts[g], clips, file(g), { local });
    }
  }
  await dl.all;
  for (const s of dl.srcs) await rm(s, { force: true });
  await mixed;
  void progress("render", 0.95);
  mark("parts and sound");
  await writeFile(path.join(WORK, "parts.txt"), parts.map((_, g) => `file '${file(g)}'`).join("\n"));
  const picture = path.join(WORK, "picture.mp4");
  const j = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(WORK, "parts.txt"),
    "-map", "0:v:0", "-c", "copy", picture]);
  if (j.code !== 0) throw new Error(`parts join: ${j.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
  const got = await frameCount(picture);
  if (got !== n) throw new Error(`the parts made ${got} frames, expected ${n}`);
  const m = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", picture, "-i", sound,
    "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "+faststart", out]);
  if (m.code !== 0) throw new Error(`mux: ${m.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
  for (const f of [picture, sound, ...parts.map((_, g) => file(g))]) await rm(f, { force: true });
  await writeFile(path.join(PREP, "spec.json"), JSON.stringify({ spec, videoFile: null }));
  await writeFile(path.join(PREP, "draw.json"), JSON.stringify({ frames: n, drawn }));
  mark("join");
  await writeFile(path.join(PREP, "whole.json"), JSON.stringify({ out }));
  return out;
}

/**
 * A helper's part as Era Box leaves it: ERA_HELPERS_DIR/part-N.mp4 and part-N.done (or part-N.failed). Moved to this
 * job's part-N.mp4 when it has `frames` frames; false when it failed, is wrong or hasn't come by ERA_HELPER_WAIT_S.
 */
async function helperPart(part, frames) {
  const base = path.join(env.ERA_HELPERS_DIR, `part-${part}`);
  const until = Date.now() + 1000 * (Number(env.ERA_HELPER_WAIT_S) || 45);
  while (Date.now() < until) {
    if (existsSync(`${base}.failed`)) break;
    if (existsSync(`${base}.done`)) {
      const got = await frameCount(`${base}.mp4`);
      if (got === frames) {
        await copyFile(`${base}.mp4`, path.join(WORK, `part-${part}.mp4`));
        return true;
      }
      console.error(`era-render: helper part ${part} has ${got} frames, expected ${frames}; rendering it here`);
      return false;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  console.error(`era-render: helper part ${part} didn't come; rendering it here`);
  return false;
}

/** Whether --prepare draws the whole render itself (see prepareWhole); the overlay's drawn frame count, else null. */
async function wholeHere(spec) {
  const limit = Number(env.ERA_WHOLE_DRAWN) || 0;
  if (limit <= 0) return null;
  const drawn = await overlayDrawn(spec).catch(() => null);
  return drawn !== null && drawn <= limit ? drawn : null;
}

async function prepared() {
  return JSON.parse(await readFile(path.join(PREP, "spec.json"), "utf8"));
}

/**
 * Runs a Remotion render with `want` tabs, or with the most Remotion allows if it refuses that many: it counts the
 * container's cores its own way (8 on an 8-core Modal container, where VCPUS is 16).
 */
async function atMostCores(render, want) {
  try {
    return await render(want);
  } catch (e) {
    const max = Number(/Maximum for --concurrency is (\d+)/.exec(e?.message ?? "")?.[1]);
    if (!max || max >= want) throw e;
    return render(max);
  }
}

/** Chrome's options: ERA_GL picks its graphics backend (e.g. "angle-egl" on a GPU container; default: Remotion's). */
const chrome = (local) => ({ ...(local ? { ignoreCertificateErrors: true } : {}), ...(env.ERA_GL ? { gl: env.ERA_GL } : {}) });

/** Draws the prepared render, or frames [from, to] of it with no sound (a chunk), into `out`. */
async function draw(out, { local = env.ERA_LOCAL === "1", frames = null } = {}) {
  const { spec, videoFile } = await prepared();
  // With footage: only the overlay is drawn in Chrome and laid over the cut by ffmpeg (ERA_OVERLAY=0: the old way,
  // Chrome passing every frame of the footage through). If that fails for any reason, the old way draws it.
  if (spec.hasFootage && videoFile && env.ERA_OVERLAY !== "0") {
    try {
      await drawOverlay(out, spec, videoFile, frames ?? [0, spec.durationInFrames - 1], { local, whole: !frames });
      return;
    } catch (e) {
      console.error(`era-render: overlay draw failed (${(e?.message ?? String(e)).slice(0, 200)}); drawing with the footage in Chrome`);
    }
  }
  const serveUrl = await bundleDir();
  const unlink = await linkPublic(serveUrl);
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const inputProps = { spec, videoFile };
  // Local runs behind a TLS-intercepting proxy can't verify fonts.gstatic.com; sandboxes always verify.
  const chromiumOptions = chrome(local);
  try {
    const composition = await selectComposition({ serveUrl, id: "EraRender", inputProps, logLevel: "error", chromiumOptions });
    await atMostCores((concurrency) => renderMedia({
      composition, serveUrl, outputLocation: out, inputProps, ...ENCODE, concurrency,
      ...(frames ? { frameRange: frames, muted: true } : { audioCodec: "aac", audioBitrate: "192k" }),
      timeoutInMilliseconds: 120_000, logLevel: "error", chromiumOptions,
      onProgress: frames ? undefined : ({ progress: p }) => void progress("render", p),
    }), VCPUS);
  } finally {
    await unlink();
  }
  mark(frames ? `draw ${frames[0]}-${frames[1]}` : "draw");
}

/**
 * The prepared media (the cut, each scene's photo or b-roll) in the bundle's public folder, where staticFile() finds
 * it: hard links (instant) where the bundle is on the same disk, else copies. Returns the clean-up.
 */
async function linkPublic(serveUrl) {
  const pub = path.join(serveUrl, "public");
  await mkdir(pub, { recursive: true });
  const files = await readdir(path.join(PREP, "public")).catch(() => []);
  for (const f of files) {
    const from = path.join(PREP, "public", f), to = path.join(pub, f);
    await rm(to, { force: true, recursive: true });
    // A folder (depth/: the mattes of depth captions) is copied whole; a file is linked, or copied where it can't be.
    if ((await stat(from)).isDirectory()) await cp(from, to, { recursive: true });
    else await link(from, to).catch(() => copyFile(from, to));
  }
  return async () => {
    for (const f of files) await rm(path.join(pub, f), { force: true, recursive: true });
  };
}

// ── The overlay path ────────────────────────────────────────────────────────
// Chrome drawing the footage itself was most of a render's time (every frame decoded, handed to the page, captured
// back). Now Chrome draws only what goes over it, on a transparent page, and ffmpeg lays that over the cut in one
// encode. Frames whose overlay looks exactly the same (a caption held between two words, nothing on screen) are drawn
// once: a frame inside any scene is always its own, a captions-only frame is known by its captions' exact styles
// (src/captionStyle.ts, the code the composition itself draws them with).

const durations = new Map();
/** A media file's duration in seconds (ffmpeg's reading of its header), or null; remembered per file. */
async function duration(ffmpeg, file) {
  if (!durations.has(file)) {
    const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec((await run(ffmpeg, ["-hide_banner", "-i", file])).stderr);
    durations.set(file, d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null);
  }
  return durations.get(file);
}

/** frameKeys (src/frameKeys.ts) for frames a..b, or null (draw every frame: ERA_FRAME_KEYS=0, or Node can't load it). */
async function frameKeys(spec, a, b) {
  if (env.ERA_FRAME_KEYS === "0") return null;
  try {
    const { frameKeys: keys } = await import("./src/frameKeys.ts");
    return keys(spec, a, b);
  } catch (e) {
    console.error(`era-render: frame keys unavailable (${(e?.message ?? String(e)).slice(0, 120)}); drawing every frame`);
    return null;
  }
}

/**
 * Frames a+lo..a+hi of the video: the cut with the overlay's frames seq/lo..hi over it, picture only. The footage frame
 * shown at each output frame is picked by time, as Chrome did (the cut's timestamps are not always evenly spaced where
 * its pieces join): decoded from a second before with its own timestamps, resampled to the frame rate and trimmed.
 * Blended straight in the delivery format (4:2:0, as the video is delivered; blending in 4:4:4 first measured no
 * different once subsampled, and slower).
 */
async function composite(ffmpeg, cut, spec, dir, a, { lo, hi, file }, threads, shift = 0) {
  // shift: where the cut's clock is behind the video's (a part's cut: renderPart).
  const from = Math.max(0, (a + lo) / spec.fps - shift);
  const to = (a + hi + 1) / spec.fps - shift;
  const pre = Math.max(0, from - 1);
  const n = hi - lo + 1;
  const cutEnd = await duration(ffmpeg, cut);
  // Black underneath, wherever the cut's picture ends before the range does (Chrome showed the page's black there).
  // Always: a file's duration can be its sound's, longer than its picture.
  const footage = cutEnd !== null && from >= cutEnd - 0.5 / spec.fps ? null
    : `[0:v]fps=${spec.fps},trim=start=${from.toFixed(6)}:end=${to.toFixed(6)},setpts=PTS-STARTPTS,format=yuv420p`;
  const black = `color=c=black:s=${spec.width}x${spec.height}:r=${spec.fps}:d=${(n / spec.fps + 1).toFixed(3)},format=yuv420p`;
  const graph = !footage ? `${black}[base];[1:v]null[ov]`
    : `${black}[bg];${footage}[fg];[bg][fg]overlay=0:0:eof_action=pass:repeatlast=0[base];[1:v]null[ov]`;
  const r = await run(ffmpeg, [
    "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
    ...(pre > 0 ? ["-ss", pre.toFixed(6)] : []), "-copyts", "-i", cut,
    // A fully opaque frame (a flash, a full-frame scene) comes out of Chrome as an RGB PNG among RGBA ones: by default
    // ffmpeg then rebuilds the whole filter graph mid-stream, which restarts the footage's trim and shifted the picture
    // under it. Keep the graph; the overlay filter converts each frame to its input format.
    "-reinit_filter", "0",
    "-framerate", String(spec.fps), "-start_number", String(lo), "-i", path.join(dir, "seq", "%06d.png"),
    "-filter_threads", String(threads),
    "-filter_complex", `${graph};[base][ov]overlay=0:0:format=yuv420:eof_action=pass[v]`,
    "-map", "[v]", "-an", "-frames:v", String(n), "-r", String(spec.fps),
    "-c:v", "libx264", "-preset", ENCODE.x264Preset, "-crf", String(ENCODE.crf), "-pix_fmt", ENCODE.pixelFormat, "-threads", String(threads),
    "-movflags", "+faststart", file,
  ]);
  if (r.code !== 0) throw new Error(`overlay: ${r.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
}

/** Chrome tabs for `frames` overlay frames: each tab costs a page load (and its fonts), so each gets a few frames. */
const tabs = (frames) => Math.max(1, Math.min(VCPUS, os.availableParallelism?.() ?? os.cpus().length, Math.ceil(frames / 4)));

async function drawOverlay(out, spec, videoFile, range, { local, whole }) {
  const frames = await overlayFrames(out, spec, range, { local, whole });
  await layOverlay(out, spec, videoFile, range, frames, { whole });
}

/**
 * Chrome's part of the overlay path: frames a..b of the overlay as PNGs (dir/seq/000000.png on, one per frame, hard
 * links to the looks actually drawn). Needs only the spec and the scenes' media (prep/public), not the cut, so a whole
 * render draws it while the footage is still downloading and being cut (prepareWhole).
 */
async function overlayFrames(out, spec, [a, b], { local, whole, onOwnDone }) {
  const n = b - a + 1;
  const { reps, pick } = await overlayLooks(spec, a, b);
  const dir = path.join(path.dirname(out), `${path.basename(out)}.frames`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(path.join(dir, "seq"), { recursive: true });
  let done = 0;
  const onFrame = whole ? () => void progress("render", 0.85 * (++done / reps.length)) : undefined;
  const serveUrl = await bundleDir();
  // A scene's photo or b-roll is a staticFile() of the bundle's public folder: without the links every render with
  // stock b-roll got a 404 here and fell back to Chrome drawing the footage too (about 5-10x slower).
  const unlink = await linkPublic(serveUrl);
  let drawn;
  try {
    drawn = await drawLooks(reps, spec, dir, serveUrl, { local, onFrame }).finally(() => onOwnDone?.());
  } finally {
    await unlink();
  }
  // Every frame of the range, in order: hard links to the drawn looks (no copies).
  for (let i = 0; i < n; i++) await link(drawn[pick[i]], path.join(dir, "seq", `${String(i).padStart(6, "0")}.png`));
  mark(`overlay ${a}-${b} (${reps.length} of ${n} frames drawn)`);
  return dir;
}

/** The frames to draw for a..b (the first of each look) and, for every frame, which of them it shows. */
async function overlayLooks(spec, a, b) {
  const keys = await frameKeys(spec, a, b);
  const reps = [];
  const pick = [];
  const seen = new Map();
  for (let i = 0; i < b - a + 1; i++) {
    const k = keys ? keys[i] : `f${a + i}`;
    if (!seen.has(k)) {
      seen.set(k, reps.length);
      reps.push(a + i);
    }
    pick.push(seen.get(k));
  }
  return { reps, pick };
}

/** Era Box's helpers for this render (ERA_HELPER_PARTS, set when it started them; their parts land in ERA_HELPERS_DIR), 0 without. */
const helperParts = () => (env.ERA_HELPERS_DIR ? Math.max(0, Math.min(8, Number(env.ERA_HELPER_PARTS) || 0)) : 0);

/** Chrome draws the overlay `frames` (frame numbers) into `outDir`; their PNGs in the same order. */
async function drawLooks(frames, spec, outDir, serveUrl, { local, onFrame }) {
  if (!frames.length) return [];
  await mkdir(outDir, { recursive: true });
  const { openBrowser, renderFrames, selectComposition } = await import("@remotion/renderer");
  const chromiumOptions = chrome(local);
  // Several Chromes, each with a tab or two: one Chrome's tabs all draw through its single (software) GPU process, so
  // 16 tabs in one Chrome drew 300 frames in 69 s on Era Box, where separate Chromes drew ~40 frames in ~3 s each
  // (locally, 4 Chromes of 1 tab drew 240 frames in 6.9 s vs 8.5 s for 1 Chrome of 4 tabs).
  const groups = Math.max(1, Math.min(Number(env.ERA_CHROMES) || Math.floor(VCPUS / 2), Math.ceil(frames.length / 12)));
  const size = Math.ceil(frames.length / groups);
  const batches = Array.from({ length: groups }, (_, g) => frames.slice(g * size, (g + 1) * size)).filter((x) => x.length);
  // One Chrome per part (selectComposition used to start a Chrome of its own for each part just to read the
  // composition's size, then renderFrames started another). The composition's size depends only on the spec, so it is
  // read once and each part gets it with its own frames.
  const browsers = await Promise.all(batches.map(() => openBrowser("chrome", { chromiumOptions, logLevel: "error" })));
  try {
    const selected = await selectComposition({ serveUrl, id: "EraOverlay", inputProps: { spec, videoFile: null, frames: batches[0] }, logLevel: "error",
      chromiumOptions, puppeteerInstance: browsers[0] });
    const drawnByPart = await Promise.all(batches.map(async (part, g) => {
      const outputDir = path.join(outDir, `u${g}`);
      const inputProps = { spec, videoFile: null, frames: part };
      // Remotion draws with the composition's props, not renderFrames's inputProps: each part's own frames.
      const composition = { ...selected, props: inputProps };
      await atMostCores((concurrency) => renderFrames({
        composition, serveUrl, inputProps, outputDir, imageFormat: "png", frameRange: [0, part.length - 1], concurrency,
        timeoutInMilliseconds: 120_000, logLevel: "error", chromiumOptions, puppeteerInstance: browsers[g], onStart: () => undefined,
        onFrameUpdate: () => onFrame?.(),
      }), Math.max(1, Math.min(Math.floor(VCPUS / batches.length), tabs(part.length))));
      const files = (await readdir(outputDir)).filter((f) => f.endsWith(".png")).sort();
      if (files.length !== part.length) throw new Error(`drew ${files.length} overlay frames, expected ${part.length}`);
      return files.map((f) => path.join(outputDir, f));
    }));
    return drawnByPart.flat();
  } finally {
    await Promise.all(browsers.map((b) => b.close({ silent: true }).catch(() => undefined)));
  }
}

/** ffmpeg's part of the overlay path: the cut with overlayFrames' PNGs over it, frames a..b, into `out`. */
async function layOverlay(out, spec, videoFile, [a, b], dir, { whole, sound = whole, cutPath = null, shift = 0 }) {
  const n = b - a + 1;
  const ffmpeg = await ffmpegPath();
  // cutPath/shift: a part's cut (renderPart), whose clock is `shift` seconds behind the whole cut's.
  const cut = cutPath ?? path.join(PREP, "public", videoFile);
  // ffmpeg's blend runs on one core, so a long range is laid in parts at once (about two cores each) and joined.
  // A part of a split render (a helper's, or the render's own) lays in smaller pieces at once: its frames are fewer.
  const parts = Math.max(1, Math.min(Math.floor(VCPUS / 2), Math.ceil(n / (env.ERA_HELPERS_DIR || env.ERA_PART ? 45 : 90))));
  const per = Math.ceil(n / parts);
  const pieces = [];
  for (let p = 0; p < parts; p++) {
    const lo = p * per;
    const hi = Math.min(n, lo + per) - 1;
    if (hi >= lo) pieces.push({ lo, hi, file: parts === 1 && !whole ? out : path.join(dir, `part-${p}.mp4`) });
  }
  await Promise.all(pieces.map((piece) => composite(ffmpeg, cut, spec, dir, a, piece, Math.max(1, Math.floor(VCPUS / parts)), shift)));
  if (pieces.length > 1 || whole) {
    const hasSound = sound && /Audio:/.test((await run(ffmpeg, ["-hide_banner", "-i", cut])).stderr);
    await writeFile(path.join(dir, "parts.txt"), pieces.map((x) => `file '${x.file}'`).join("\n"));
    const j = await run(ffmpeg, [
      "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(dir, "parts.txt"),
      ...(hasSound ? ["-i", cut] : []), "-map", "0:v:0", ...(hasSound ? ["-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"] : ["-an"]),
      // Exactly n pictures (a "-t" cut rounded the last one away now and then); the sound ends with them.
      "-c:v", "copy", "-frames:v", String(n), "-movflags", "+faststart", out,
    ]);
    if (j.code !== 0) throw new Error(`overlay join: ${j.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
  }
  await rm(dir, { recursive: true, force: true });
  const got = await frameCount(out);
  if (got !== n) throw new Error(`overlay made ${got} frames, expected ${n}`);
  mark(`composite ${a}-${b}`);
}

async function soundtrack(out) {
  const { spec } = await prepared();
  const has = (f) => (existsSync(f) ? f : null);
  await finishAudio(out, spec, has(path.join(WORK, "music")), has(path.join(WORK, "voiceover.mp3")));
  mark("audio");
}

/** The frame count of a video's picture (one line per packet, copied, not decoded). */
async function frameCount(file) {
  const list = `${file}.crc`;
  const r = await run(await ffmpegPath(), ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", file, "-map", "0:v:0", "-c", "copy", "-f", "framecrc", list]);
  const n = r.code === 0 ? (await readFile(list, "utf8")).split("\n").filter((l) => /^0,/.test(l)).length : -1;
  await rm(list, { force: true });
  return n;
}

class JoinError extends Error {}

/** Joins chunks 0..count-1 (CHUNKS/chunk-NNN.mp4) and lays the cut footage's sound under them, into `out`. */
async function assemble(count, out) {
  const { spec, videoFile } = await prepared();
  const ffmpeg = await ffmpegPath();
  const names = Array.from({ length: count }, (_, i) => `chunk-${String(i).padStart(3, "0")}.mp4`);
  for (const n of names) if (!existsSync(path.join(CHUNKS, n))) throw new JoinError(`missing ${n}`);
  await writeFile(path.join(CHUNKS, "list.txt"), names.map((n) => `file '${n}'`).join("\n"));
  const joined = path.join(WORK, "joined.mp4");
  const j = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(CHUNKS, "list.txt"),
    "-map", "0:v:0", "-c", "copy", joined]);
  if (j.code !== 0) throw new JoinError(`concat: ${j.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
  const got = await frameCount(joined);
  if (got !== spec.durationInFrames) throw new JoinError(`joined ${got} frames, expected ${spec.durationInFrames}`);
  const cut = videoFile ? path.join(PREP, "public", videoFile) : null;
  const hasSound = cut && /Audio:/.test((await run(ffmpeg, ["-hide_banner", "-i", cut])).stderr);
  const m = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", joined, ...(hasSound ? ["-i", cut] : []),
    "-map", "0:v:0", ...(hasSound ? ["-map", "1:a:0", "-c:a", "copy"] : []), "-c:v", "copy", "-t", String(spec.duration), "-movflags", "+faststart", out]);
  await rm(joined, { force: true });
  if (m.code !== 0) throw new JoinError(`mux: ${m.stderr.trim().split("\n").pop()?.slice(0, 160)}`);
  mark("join");
}

// ── Overlays (the editable project) ─────────────────────────────────────────
//
// Each motion graphic and text pop drawn on its own, over nothing, as a ProRes 4444 .mov with alpha (yuva444p10le), so
// an editor can move, trim or swap it in Premiere / Resolve / Final Cut. Drawn by the same composition as a render (the
// overlay path above), with every other scene, the captions and the cut transitions left out, at the same frames of the
// video: laid over the footage it looks as it does in Era's render. Only made when a customer exports a project.

/** The scenes that become overlay files: motion graphics and text pops (scenes with their own media are b-roll). */
function overlayScenes(spec) {
  if (spec.launch) return [];
  return spec.scenes.map((scene, index) => ({ scene, index })).filter(({ scene }) => !scene.media && (scene.type === "text" || scene.type === "graphic"));
}

/** A tar (ustar) of `entries` ({name, file}) into `out`. */
async function writeTar(out, entries) {
  const ws = createWriteStream(out);
  const write = (b) => new Promise((resolve, reject) => ws.write(b, (e) => (e ? reject(e) : resolve())));
  for (const e of entries) {
    const size = (await stat(e.file)).size;
    const h = Buffer.alloc(512);
    h.write(e.name.slice(0, 99), 0, "utf8");
    h.write("0000644\0", 100);
    h.write("0000000\0", 108);
    h.write("0000000\0", 116);
    h.write(size.toString(8).padStart(11, "0") + "\0", 124);
    h.write(Math.floor(Date.now() / 1000).toString(8).padStart(11, "0") + "\0", 136);
    h.write("        ", 148);
    h.write("0", 156);
    h.write("ustar\0", 257);
    h.write("00", 263);
    let sum = 0;
    for (const byte of h) sum += byte;
    h.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
    await write(h);
    for await (const chunk of createReadStream(e.file)) await write(chunk);
    const pad = (512 - (size % 512)) % 512;
    if (pad) await write(Buffer.alloc(pad));
  }
  await write(Buffer.alloc(1024));
  await new Promise((resolve, reject) => ws.end((e) => (e ? reject(e) : resolve())));
}

/** Every overlay of `spec` drawn and encoded; the tar's path (manifest.json first, then overlay-<scene>.mov each). */
async function overlaysTar(spec, { local }) {
  await mkdir(path.join(PREP, "public"), { recursive: true });
  const ffmpeg = await ffmpegPath();
  const dir = path.join(WORK, "overlays");
  await mkdir(dir, { recursive: true });
  const fps = spec.fps;
  const items = [];
  for (const { scene, index } of overlayScenes(spec)) {
    const a = Math.max(0, Math.round(scene.start * fps));
    const b = Math.min(spec.durationInFrames - 1, Math.max(a, Math.round(scene.end * fps) - 1));
    // This scene alone, at its own frames of the video: no other scene, caption, cut transition or sound.
    const alone = { ...spec, scenes: [scene], captions: [], transitions: [], sfx: [], hasFootage: true };
    delete alone.music;
    delete alone.voiceover;
    const frames = await overlayFrames(path.join(dir, `scene-${index}`), alone, [a, b], { local, whole: false });
    const file = `overlay-${index}.mov`;
    const r = await run(ffmpeg, [
      "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-i", path.join(frames, "seq", "%06d.png"),
      "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-alpha_bits", "16", "-vendor", "apl0",
      "-qscale:v", String(Number(env.ERA_OVERLAY_QSCALE) || 9), "-r", String(fps), path.join(dir, file),
    ]);
    await rm(frames, { recursive: true, force: true });
    if (r.code !== 0) throw new JobError(`An overlay couldn't be encoded (${r.stderr.trim().split("\n").pop()?.slice(0, 160)}).`);
    items.push({ scene: index, file, startFrame: a, frames: b - a + 1 });
    mark(`overlay scene ${index} (${b - a + 1} frames)`);
  }
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify({ version: 1, fps, width: spec.width, height: spec.height, overlays: items }));
  const tar = path.join(WORK, "overlays.tar");
  await writeTar(tar, [{ name: "manifest.json", file: path.join(dir, "manifest.json") }, ...items.map((i) => ({ name: i.file, file: path.join(dir, i.file) }))]);
  await rm(dir, { recursive: true, force: true });
  return tar;
}

/** --overlays: the overlays of SPEC_PATH, uploaded (UPLOAD_URL) and reported to CALLBACK_URL like a render. */
async function overlaysJob() {
  const started = Number(env.ERA_STARTED_MS) || Date.now();
  try {
    const spec = JSON.parse(await readFile(env.SPEC_PATH, "utf8"));
    if (spec.version !== 1) throw new JobError("This export was made for a different renderer version.");
    const tar = await overlaysTar(spec, { local: env.ERA_LOCAL === "1" });
    const { key, bytes } = await upload(tar);
    mark("upload");
    await reportDone({ ok: true, key, bytes, duration: spec.duration, elapsed_seconds: Math.round((Date.now() - started) / 1000) });
  } catch (e) {
    const error = e instanceof JobError ? e.message : `The overlays couldn't be made (${(e?.message ?? String(e)).slice(0, 200)}).`;
    console.error(e);
    await report({ ok: false, error });
    process.exitCode = REPORT_UNTIL && e?.undelivered ? NOT_DELIVERED : 1;
  }
}

// ── The job ─────────────────────────────────────────────────────────────────

/**
 * `share`: the part of the download stage this file is (several clips download one after another). One try; with
 * REPORT_UNTIL, tries for five minutes if Era can't be reached (it may still be starting, after the machine did).
 */
async function download(url, token, dest, share = [0, 1]) {
  let until = 0;
  for (let i = 0; ; i++) {
    try {
      return await downloadOnce(url, token, dest, share);
    } catch (e) {
      until ||= Math.min(Date.now() + 5 * 60_000, REPORT_UNTIL);
      if (Date.now() >= until || e?.final || e?.code === "ENOSPC") throw e;
      await sleep(Math.min(15_000, 2000 * 2 ** i));
    }
  }
}

async function downloadOnce(url, token, dest, share) {
  let res;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20 * 60_000) });
  } catch (e) {
    throw new JobError(`The footage couldn't be downloaded (${e?.name ?? "network error"}).`);
  }
  if (!res.ok || !res.body) {
    const error = new JobError(`The footage couldn't be downloaded (HTTP ${res.status}).`);
    error.final = res.status < 500 && res.status !== 429;
    throw error;
  }
  const total = Number(res.headers.get("content-length")) || 0;
  let got = 0;
  const count = new Transform({
    transform(chunk, _enc, cb) {
      got += chunk.length;
      if (total) void progress("download", share[0] + (share[1] - share[0]) * (got / total));
      cb(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(res.body), count, createWriteStream(dest));
}

/** PUTs `file` to UPLOAD_URL: once, or (a lost connection, a storage error) again and again until REPORT_UNTIL. */
async function putOutput(file, size) {
  for (let i = 0; ; i++) {
    let error;
    try {
      const res = await fetch(env.UPLOAD_URL, {
        method: "PUT", body: Readable.toWeb(createReadStream(file)), duplex: "half",
        headers: { "Content-Type": env.UPLOAD_CONTENT_TYPE || "video/mp4", "Content-Length": String(size) },
        signal: within(30 * 60_000),
      });
      if (res.ok) return;
      error = new JobError(`The video was rendered but couldn't be uploaded (HTTP ${res.status}).`);
      error.final = res.status < 500 && res.status !== 429;
    } catch (e) {
      error = REPORT_UNTIL ? new JobError(`The video was rendered but couldn't be uploaded (${e?.name ?? "network error"}).`) : e;
    }
    if (REPORT_UNTIL && !error.final && (await again(i))) continue;
    error.undelivered = true;
    throw error;
  }
}

async function upload(file) {
  const size = (await stat(file)).size;
  void progress("upload", 0);  // not waited for: the upload and the report are what the customer waits on
  if (env.UPLOAD_URL) {
    // One PUT (R2/S3 take up to 5 GB that way; renders are far smaller). The content type is part of the signature.
    await putOutput(file, size);
    void progress("upload", 1);
    return { key: env.UPLOAD_KEY, bytes: size };
  }
  const { put } = await import("@vercel/blob/client");
  const blob = await put(env.BLOB_PATHNAME, createReadStream(file), {
    access: "private", token: env.BLOB_TOKEN, contentType: "video/mp4", multipart: size > 50 * 1024 * 1024,
  });
  await progress("upload", 1);
  return { key: blob.pathname, bytes: size };
}

/** Whether this edit has a scene showing the speaker cut out of the footage. */
const hasCutout = (spec) => spec.hasFootage && (spec.scenes ?? []).some((s) => s.primitive === "cutout" && !s.media);

/**
 * Downloads the footage (every clip at once, four at a time) and cuts it; null for a render without footage. `keep`:
 * the clips stay on disk for the "cutout" scenes. Era's footage link can't be read from the middle, so a clip with its
 * index at the end (most phones') can't be read there, and the scene would quietly become word cards.
 */
async function footage(spec, { after = null, keep = false } = {}) {
  if (!spec.hasFootage) return null;
  if (!env.MEDIA_URL) throw new JobError("The footage for this render is missing.");
  const count = Math.max(1, Math.min(20, Number(spec.sources) || 1));
  const srcs = Array.from({ length: count }, (_, k) => path.join(WORK, k ? `source-${k}` : "source"));
  // Each clip is cut as soon as it has downloaded, while the rest still download.
  const arrived = srcs.map(() => {
    let settle;
    const p = new Promise((resolve, reject) => (settle = { resolve, reject }));
    return { p, ...settle };
  });
  let next = 0;
  const worker = async () => {
    while (next < count) {
      const k = next++;
      const url = k ? `${env.MEDIA_URL}${env.MEDIA_URL.includes("?") ? "&" : "?"}clip=${k}` : env.MEDIA_URL;
      try {
        await download(url, env.JOB_TOKEN, srcs[k], count > 1 ? [k / count, (k + 1) / count] : [0, 1]);
        arrived[k].resolve(srcs[k]);
      } catch (e) {
        arrived[k].reject(e);
      }
    }
  };
  const downloads = Promise.all(Array.from({ length: Math.min(4, count) }, worker)).then(() => progress("download", 1));
  const out = await cut(arrived.map((a) => a.p), spec, { after });
  await downloads;
  if (keep) env.ERA_CUTOUT_SRC = srcs.join(",");
  else for (const s of srcs) await rm(s, { force: true });
  mark("footage (download and cut)");
  return out;
}

/** Stage B QA of a finished render (src/qa.mjs), or null when it could not be measured. Logged either way. */
async function stageBReport(spec, file) {
  try {
    const ffmpeg = await ffmpegPath();
    const target = spec.audioLoudness === "competitive" ? -12 : -14;
    const r = await checkExport({ ffmpeg, file, width: spec.width, height: spec.height, target });
    mark("qa");
    if (r) console.log(`era-render: qa ${r.violations.length ? r.violations.map((v) => `${v.ruleId} ${v.message}`).join(" | ") : "passed"}`);
    return r;
  } catch (e) {
    console.error(`era-render: qa skipped (${(e?.message ?? String(e)).slice(0, 160)})`);
    return null;
  }
}

/** A job step: its own failure is reported to Era (ok: false); `finish` uploads `out` and reports success. */
async function job(step) {
  const started = Number(env.ERA_STARTED_MS) || Date.now();
  try {
    const finished = await step();
    if (!finished) return;
    const { spec } = await prepared();
    // Stage B QA on the finished file (ERA_ENGINES "qa"): measured and reported, never a reason to fail the render.
    const qa = spec.qa ? await stageBReport(spec, finished) : null;
    const { key, bytes } = await upload(finished);
    mark("upload");
    await reportDone({ ok: true, key, bytes, duration: spec.duration, elapsed_seconds: Math.round((Date.now() - started) / 1000), ...(qa ? { qa } : {}) });
  } catch (e) {
    if (e instanceof JoinError) {
      // Not the customer's problem: Era Box draws the whole video in one piece instead (it reports then).
      console.error(`era-render: join failed (${e.message})`);
      process.exitCode = 3;
      return;
    }
    const error = e instanceof JobError ? e.message : `The renderer stopped unexpectedly (${(e?.message ?? String(e)).slice(0, 200)}).`;
    console.error(e);
    await report({ ok: false, error });
    process.exitCode = REPORT_UNTIL && e?.undelivered ? NOT_DELIVERED : 1;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0] ?? "";
  if (mode === "--bundle-only") {
    console.log("bundle", await bundleDir());
    return;
  }
  // A chunk or the join works in the prepared WORK dir; everything else starts it afresh.
  if (!["--chunk", "--assemble", "--single"].includes(mode)) {
    await rm(WORK, { recursive: true, force: true });
    await mkdir(WORK, { recursive: true });
  }

  // Overlays for an editable project (asked for on demand; never part of a render).
  const overlaysAsked = (mode === "" || mode === "--prepare") && env.SPEC_PATH && existsSync(path.join(path.dirname(env.SPEC_PATH), "overlays.json"));
  if (mode === "--overlays" || overlaysAsked) {
    await overlaysJob();
    return;
  }
  if (mode === "--local-overlays") {
    const [specFile, output] = args.slice(1);
    const spec = JSON.parse(await readFile(specFile, "utf8"));
    const tar = await overlaysTar(spec, { local: true });
    await copyFile(tar, output);
    console.log("overlays", output);
    return;
  }
  if (mode === "--local" || mode === "--local-prepare") {
    const [specFile, input, output] = args.slice(1);
    const spec = JSON.parse(await readFile(specFile, "utf8"));
    if (input) env.ERA_CUTOUT_SRC = input;  // the pro "cutout" scenes read their frame from the local clips
    // Several main clips: IN is their paths, comma-separated, in order.
    const drawn = mode === "--local" ? await wholeHere(spec) : null;
    if (drawn !== null) {
      // ERA_FAKE_DOWNLOAD_MS: a benchmark's stand-in for the footage's download time (there is none locally).
      const fake = Number(env.ERA_FAKE_DOWNLOAD_MS) || 0;
      const clips = input.split(",").map((f) => new Promise((r) => setTimeout(() => r(f), fake)));
      const out = await prepareWhole(spec, (after) => cut(clips, spec, { after }), drawn, {
        local: true, clipsFn: () => ({ clips, all: Promise.all(clips), srcs: [] }),
      });
      await copyFile(out, output);
      console.log("rendered", output);
      return;
    }
    await prepare(spec, spec.hasFootage ? await cut(input.split(","), spec) : null);
    if (mode === "--local-prepare") return;
    await draw(output, { local: true });
    await soundtrack(output);
    console.log("rendered", output);
    return;
  }
  // --segment PART PARTS OUT: an Era Box helper's time part of a whole render, picture only (segmentPart). Exit 0 or 1.
  if (mode === "--segment") {
    const [part, parts] = [Number(args[1]), Number(args[2])];
    if (!(Number.isInteger(part) && Number.isInteger(parts) && part >= 1 && part <= parts && args[3])) throw new Error("--segment PART PARTS OUT");
    await segmentPart(part, parts, path.resolve(args[3]));
    return;
  }
  // --chunk FROM TO OUT: frames FROM..TO (inclusive), picture only. Exit 0 or 1; never reports to Era.
  if (mode === "--chunk") {
    const [from, to] = [Number(args[1]), Number(args[2])];
    if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to >= from)) throw new Error("--chunk FROM TO OUT");
    await draw(path.resolve(WORK, args[3]), { frames: [from, to] });
    return;
  }
  // --assemble COUNT [OUT]: joins the chunks and finishes the sound; with OUT it writes the file and reports nothing.
  if (mode === "--assemble") {
    const count = Number(args[1]);
    const out = args[2] ? path.resolve(args[2]) : path.join(WORK, "out.mp4");
    if (args[2]) {
      await assemble(count, out);
      await soundtrack(out);
      return;
    }
    await job(async () => {
      await assemble(count, out);
      await soundtrack(out);
      return out;
    });
    return;
  }
  // --single: the prepared render drawn whole (also Era Box's fallback when a chunk or the join fails).
  if (mode === "--single") {
    const out = path.join(WORK, "out.mp4");
    await job(async () => {
      await draw(out);
      await soundtrack(out);
      return out;
    });
    return;
  }
  // --prepare: the job's footage and media, ready for --single or --chunk/--assemble (reports only a failure).
  // No argument: the whole job in this one process (the Docker runner).
  await job(async () => {
    const spec = JSON.parse(await readFile(env.SPEC_PATH, "utf8"));
    if (spec.version !== 1) throw new JobError("This render was made for a different renderer version.");
    const drawn = mode === "--prepare" ? await wholeHere(spec) : null;
    if (drawn !== null) return prepareWhole(spec, (after) => footage(spec, { after }), drawn, { clipsFn: (which) => downloadClips(spec, which) });
    const keep = hasCutout(spec);
    await prepare(spec, await footage(spec, { keep }));
    if (keep) for (const s of env.ERA_CUTOUT_SRC.split(",")) await rm(s, { force: true });
    if (mode === "--prepare") return null;
    const out = path.join(WORK, "out.mp4");
    await draw(out);
    await soundtrack(out);
    return out;
  });
}

await main();
