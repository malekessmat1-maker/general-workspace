import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { busOfCue, masterSixBus, parseR128, sixBusGraph, sixBusInputs } from "../sandbox/render/src/master.mjs";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
// The renderer's own FFmpeg (ffmpeg-static 6.0) where it is installed: newer ones don't hang on a sound that is too long.
const OWN = fileURLToPath(new URL("../sandbox/render/node_modules/ffmpeg-static/ffmpeg", import.meta.url));
const FFMPEG = process.env.ERA_TEST_FFMPEG || (existsSync(OWN) ? OWN : "ffmpeg");

function run(cmd: string, args: string[]): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    p.on("error", reject);
    p.on("close", (code) => resolve({ code: code ?? 1, stderr: err }));
  });
}

test("the render job's copy of the bus rules is Rushes' own file, unchanged", async () => {
  const job = await readFile(new URL("../sandbox/render/src/engines/buses.mjs", import.meta.url), "utf8");
  const lib = await readFile(new URL("../src/lib/engines/rushes/audio/buses.js", import.meta.url), "utf8");
  assert.equal(job, lib);
});

test("cues go to the bus their sound belongs on", () => {
  assert.equal(busOfCue({ sound: "whoosh" }), "A5_whooshes");
  assert.equal(busOfCue({ sound: "hit" }), "A6_impacts");
  assert.equal(busOfCue({ sound: "pop" }), "A6_impacts");
  assert.equal(busOfCue({ sound: "riser" }), "A4_risers");
});

test("the bus graph has all six buses and ducks the music under the dialogue", () => {
  const parts: string[] = sixBusInputs({ base: "0:a", music: 1, cueInputs: [{ index: 2, cues: [{ at: 1, bus: "A5" }] }], duration: 10 });
  const text = parts.join(";");
  for (const b of ["[A1]", "[A2]", "[A3]", "[A4]", "[A5]", "[A6]"]) assert.ok(text.includes(b), b);
  // The whoosh lands on A5 (not on an empty A5 with the cue dropped).
  assert.match(text, /adelay=delays=1000:all=1\[a5i0c0\]/);
  const full: string[] = sixBusInputs({ base: "0:a", cueInputs: [{ index: 2, cues: [{ at: 0.5, bus: busOfCue({ sound: "whoosh" }) }, { at: 2, bus: busOfCue({ sound: "hit" }) }] }], duration: 5 });
  assert.match(full.join(";"), /\[a5i0c0\].*amix.*\[A5\]/);
  assert.match(full.join(";"), /\[a6i0c0\].*amix.*\[A6\]/);
});

test("parseR128 reads ffmpeg's summary", () => {
  const r = parseR128("...\nSummary:\n\n  Integrated loudness:\n    I:         -14.1 LUFS\n  Loudness range:\n    LRA:         5.2 LU\n  True peak:\n    Peak:       -1.4 dBFS");
  assert.deepEqual(r, { lufs: -14.1, lra: 5.2, truePeak: -1.4 });
});

test("a real file comes out at -14 LUFS with its true peak at or under -1 dBTP", { skip: !hasFfmpeg && "ffmpeg not installed" }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "era-sixbus-"));
  try {
    const video = path.join(dir, "v.mp4");
    const music = path.join(dir, "m.wav");
    // A loud "voice" (bursts of a tone with harmonics), a quiet music bed, 12 seconds.
    await run("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=black:s=320x240:d=12", "-f", "lavfi", "-i",
      "aevalsrc='0.9*sin(2*PI*220*t)*gt(sin(2*PI*2*t),0)+0.3*sin(2*PI*660*t)':s=48000:d=12:c=stereo",
      "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", video]);
    await run("ffmpeg", ["-y", "-f", "lavfi", "-i", "anoisesrc=d=12:c=pink:a=0.2", "-ac", "2", "-ar", "48000", music]);
    const parts = sixBusInputs({ base: "0:a", music: 1, cueInputs: [], duration: 12, preLevelVoice: true });
    const done = await masterSixBus({ ffmpeg: "ffmpeg", run, file: video, inputArgs: ["-stream_loop", "-1", "-t", "12", "-i", music], parts });
    assert.ok(done, "mastered");
    console.log(`six-bus: ${JSON.stringify(done.got)} in ${done.attempt} attempt(s)`);
    assert.ok(Math.abs((done.got.lufs ?? 0) - -14) <= 1.5, `integrated ${done.got.lufs}`);
    assert.ok((done.got.truePeak ?? 0) <= -1, `true peak ${done.got.truePeak}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the mix ends, at the edit's length, whether the voice and the music are shorter or longer than it", { skip: spawnSync(FFMPEG, ["-version"]).status !== 0 && "ffmpeg not installed" }, async () => {
  const D = 3;
  const mix = (voice: number, music: number | null, cue: boolean) => {
    const inputs = ["-f", "lavfi", "-i", `sine=f=300:r=48000:d=${voice}`];
    if (music !== null) inputs.push("-f", "lavfi", "-i", `anoisesrc=r=48000:a=0.1:d=${music}`);
    if (cue) inputs.push("-f", "lavfi", "-i", "sine=f=80:r=48000:d=0.4");
    const parts = sixBusInputs({ base: "0:a", music: music === null ? null : 1, cueInputs: cue ? [{ index: music === null ? 1 : 2, cues: [{ at: 1, bus: "A6" }] }] : [], duration: D, preLevelVoice: !cue });
    const r = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", sixBusGraph(parts, "measure", { target: -14 }), "-map", "[out]", "-ar", "48000", "-f", "s16le", "-"], { timeout: 10_000, maxBuffer: 1 << 26 });
    return r.signal ? "never ended" : r.stdout.length / 4 / 48000;
  };
  for (const [voice, music, cue] of [[D - 0.1, null, false], [D, null, true], [D + 1 / 48000, null, false], [D + 0.01, null, true], [D + 2, null, false], [D, D + 0.01, false], [D + 0.01, D + 2, true], [D - 0.1, 1, true]] as [number, number | null, boolean][]) {
    const got = mix(voice, music, cue);
    assert.ok(typeof got === "number" && Math.abs(got - D) < 0.03, `voice ${voice} s, music ${music} s, cue ${cue}: ${got}`);
  }
});
