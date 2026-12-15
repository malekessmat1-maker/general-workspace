import { test } from "node:test";
import assert from "node:assert/strict";
import { gate, judge, vrmMetaAllows, type ManifestEntry } from "../src/lib/engines/anim/license.ts";
import { DURATION_LOCK_S, LIP_SYNC_MS, MIN_SHOT_S, cameraAngleOff, lockDuration, planScene } from "../src/lib/engines/anim/film.ts";

const sha = "a".repeat(64);
const entry = (over: Partial<ManifestEntry> = {}): ManifestEntry => ({ id: "ual1-walk", kind: "animation", spdx: "CC0-1.0", source: "https://quaternius.com/packs/universalanimationlibrary.html", author: "Quaternius", sha256: sha, ...over });

test("licence gate: allowed licences pass, credits are collected, it fails closed", () => {
  assert.equal(judge(entry()).ok, true);
  assert.equal(judge(entry({ id: "rb", spdx: "MIT", source: "https://github.com/microsoft/Microsoft-Rocketbox" })).ok, true);
  const by = judge(entry({ id: "100style", spdx: "CC-BY-4.0", attribution: "100STYLE dataset, Mason et al., CC BY 4.0" }));
  assert.equal(by.ok, true);
  assert.match(by.credit!, /100STYLE/);
  assert.equal(judge(entry({ spdx: "CC-BY-4.0" })).reason, "CC-BY-4.0 without its credit line");
  assert.equal(judge(entry({ spdx: "GPL-3.0" })).ok, false);
  assert.equal(judge(entry({ sha256: "" })).ok, false);
  assert.equal(judge(entry(), "b".repeat(64)).reason, "the file does not match its manifest hash");
  assert.equal(judge(null).ok, false);
  const g = gate(["ual1-walk", "missing"], [entry()]);
  assert.equal(g.ok, false);
  assert.deepEqual(g.blocked.map((b) => b.id), ["missing"]);
});

test("licence gate: every banned source is blocked whatever its licence says", () => {
  const banned: Partial<ManifestEntry>[] = [
    { source: "https://www.mixamo.com/#/?page=1" },
    { id: "vroid-preset-hair", source: "https://vroid.com/en/studio" , author: "VRoid Studio preset" },
    { source: "https://esotericsoftware.com/spine-runtimes" },
    { source: "https://www.live2d.com/en/" },
    { id: "quaternius-QAL-run" },
    { source: "https://github.com/ubisoft/ubisoft-laforge-animation-dataset", author: "LAFAN1" },
    { source: "https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset" },
    { source: "https://freesound.org/apiv2/search/text/" },
    { id: "hunyuan3d-body" },
    { spdx: "CC-BY-NC-4.0" },
    { author: "research only release" },
  ];
  for (const b of banned) assert.equal(judge(entry(b)).ok, false, JSON.stringify(b));
  // a bone named spine is not the Spine runtime
  assert.equal(judge(entry({ id: "rig-spine-bend" })).ok, true);
});

test("a customer's own VRM: only with commercial use and changes allowed", () => {
  assert.equal(vrmMetaAllows({ commercialUsage: "corporation", modification: "allowModification", avatarPermission: "everyone", licenseUrl: "https://vrm.dev/licenses/1.0/" }).ok, true);
  assert.equal(vrmMetaAllows({ commercialUsage: "personalNonProfit", licenseUrl: "x" }).ok, false);
  assert.equal(vrmMetaAllows({ commercialUsage: "corporation", modification: "prohibited", licenseUrl: "x" }).ok, false);
  assert.equal(vrmMetaAllows({ commercialUssageName: "Allow", licenseName: "CC0" }).ok, true);
  assert.equal(vrmMetaAllows({ commercialUssageName: "Allow", licenseName: "CC_BY_NC" }).ok, false);
  assert.equal(vrmMetaAllows(null).ok, false);
});

const scene = (seconds: number, lines: string[]) => ({
  id: "s1", look: "3d", aspect: "9:16", fps: 30, seconds,
  actors: [{ actorId: "a", assetId: "rb-f01", x: -0.8, z: 0, yawDeg: 90 }, { actorId: "b", assetId: "rb-m02", x: 0.8, z: 0, yawDeg: -90 }],
  lines: lines.map((text, i) => ({ lineId: `l${i + 1}`, actorId: i % 2 ? "b" : "a", targetActorId: i % 2 ? "a" : "b", text })),
});

test("duration lock: the film ends within ±2 s of the asked length, short or long", () => {
  const short = lockDuration(planScene(scene(20, ["Hi there.", "Hello."])).scene);
  assert.ok(Math.abs(short.seconds - 20) <= DURATION_LOCK_S);
  const long = Array.from({ length: 30 }, () => "We need to ship the new version before the end of the quarter, no excuses.");
  const l = lockDuration(planScene(scene(15, long)).scene);
  assert.ok(Math.abs(l.seconds - 15) <= DURATION_LOCK_S);
  assert.ok(l.dropped.length > 0);
  assert.ok(l.lines.every((x) => x.end <= 15 + DURATION_LOCK_S));
});

test("shots: an establishing wide, coverage on one side of the line, none under 1.2 s, no static frontal mugshot", () => {
  const p = planScene(scene(24, [
    "So, did you finish the pitch deck?",
    "Almost. I still need the numbers from finance, and then a final pass on the story.",
    "Perfect. Send it to me by Friday and we will present on Monday morning.",
    "Deal.",
  ]));
  assert.deepEqual(p.problems, []);
  assert.equal(p.shots[0].kind, "establish");
  assert.ok(p.shots.some((s) => s.kind === "ots" || s.kind === "single"));
  for (const s of p.shots) {
    assert.ok(s.durationFrames / 30 >= MIN_SHOT_S - 1e-9 || p.shots.length === 1);
    const off = cameraAngleOff(s, p.scene);
    if (off != null && /static/.test(s.moveType)) assert.ok(off >= 15, `${s.shotId} at ${off}°`);
  }
  // deterministic
  assert.deepEqual(planScene(scene(24, ["A line.", "Another line here."])).shots, planScene(scene(24, ["A line.", "Another line here."])).shots);
});

test("lip sync: every line's mouth is locked to its sound within 15 ms", () => {
  const p = planScene(scene(12, ["Maybe we should probably move the meeting to Monday.", "By the bay, people buy maps."]));
  for (const m of Object.values(p.mouths)) assert.ok(m.worstMs <= LIP_SYNC_MS, `${m.worstMs} ms`);
});
