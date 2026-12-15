import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { checkExport, stageB } from "../sandbox/render/src/qa.mjs";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const clean = { activeRatio: 1, blacks: [], freezes: [], leadingSilenceMs: 0, lufs: -14.1, lra: 4, truePeak: -1.6 };

test("stage B: a clean file passes; each fault is named", () => {
  assert.deepEqual(stageB(clean), []);
  const bad = stageB({ ...clean, activeRatio: 0.8, blacks: [{ start: 3, end: 4, seconds: 1 }], lufs: -20, truePeak: -0.2, leadingSilenceMs: 600 });
  assert.deepEqual(bad.map((v) => v.ruleId), ["QA_VIS_03", "QA_VIS_04", "QA_AUD_01", "QA_AUD_01", "QA_AUD_02"]);
  // A still hold the edit meant is not a freeze.
  assert.deepEqual(stageB({ ...clean, freezes: [{ start: 5, seconds: 3 }] }, { held: [5] }), []);
});

test("stage B measures a real file: black opening and late sound are caught", { skip: !hasFfmpeg && "no ffmpeg" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "era-qa-"));
  const file = path.join(dir, "t.mp4");
  execFileSync("ffmpeg", ["-nostdin", "-loglevel", "error", "-y",
    "-f", "lavfi", "-i", "testsrc2=s=320x180:r=30:d=3",
    "-f", "lavfi", "-i", "sine=f=440:d=3",
    "-filter_complex", "[0:v]drawbox=c=black:t=fill:enable='lt(t,1)'[v];[1:a]volume=enable='lt(t,0.5)':volume=0[a]",
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-c:a", "aac", "-shortest", file]);
  const r = await checkExport({ ffmpeg: "ffmpeg", file, width: 320, height: 180 });
  assert.ok(r);
  assert.ok(r.facts.blacks.length >= 1, JSON.stringify(r.facts));
  assert.ok(r.facts.leadingSilenceMs >= 400, JSON.stringify(r.facts));
  assert.ok(r.facts.lufs != null);
  const ids = r.violations.map((v) => v.ruleId);
  assert.ok(ids.includes("QA_VIS_04") && ids.includes("QA_AUD_02"), ids.join());
});
