import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { cubeOf, lookFilter, LUT_LOOKS } from "../sandbox/render/src/lut.mjs";
import { COLOR_LOOKS } from "../sandbox/render/src/types.ts";
import { gradeColor, skinOk } from "../src/lib/engines/rushes/engine/grade.js";
import { applyArchetype } from "../src/lib/engines/archetype.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

test("the renderer's grade is the same file as Rushes'", () => {
  const a = fs.readFileSync("sandbox/render/src/engines/grade.mjs", "utf8");
  const b = fs.readFileSync("src/lib/engines/rushes/engine/grade.js", "utf8");
  assert.equal(a, b);
  assert.deepEqual([...LUT_LOOKS].sort(), [...COLOR_LOOKS].sort());
});

test("a .cube is 33 points, every value 0-1; an unknown look is no filter", () => {
  const cube = cubeOf("teal_orange").trim().split("\n");
  assert.equal(cube.filter((l) => /^[\d.]+ [\d.]+ [\d.]+$/.test(l)).length, 33 ** 3);
  assert.equal(lookFilter("nope", os.tmpdir()), null);
  assert.equal(lookFilter(undefined, os.tmpdir()), null);
});

test("skin guardrail: a skin tone stays a skin tone through every look", () => {
  const skins = [[0.87, 0.67, 0.55], [0.62, 0.43, 0.32], [0.36, 0.24, 0.18]];
  for (const look of COLOR_LOOKS) for (const s of skins) if (skinOk(s)) assert.ok(skinOk(gradeColor(s, {}, look)), `${look} ${s}`);
});

test("an archetype brings its look unless the spec has one", () => {
  const spec: RenderSpec = { version: 1, title: "", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 30, duration: 1, hasFootage: true, segments: [], captions: [], scenes: [], zooms: [], safe: { top: 0, bottom: 0, left: 0, right: 0 }, language: null };
  assert.deepEqual(applyArchetype({ ...spec }, "documentary").grade, { look: "moody_documentary" });
  assert.deepEqual(applyArchetype({ ...spec, grade: { look: "vintage_film" } }, "documentary").grade, { look: "vintage_film" });
  assert.equal(applyArchetype({ ...spec }, "essay").grade, undefined);
});

test("ffmpeg applies the look", { skip: !hasFfmpeg && "no ffmpeg" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "era-lut-"));
  const vf = lookFilter("vintage_film", dir)!;
  const out = path.join(dir, "o.png");
  execFileSync("ffmpeg", ["-nostdin", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=160x90:d=0.1", "-vf", vf, "-frames:v", "1", out]);
  assert.ok(fs.statSync(out).size > 100);
});
