import { test } from "node:test";
import assert from "node:assert/strict";
import { planScene, withVoices, type AnimScene } from "../src/lib/engines/anim/film.ts";
import { shotView, stage2d, toScreen } from "../src/lib/engines/anim/stage2d.ts";

const raw = {
  id: "cafe", look: "2d", aspect: "9:16", fps: 30, seconds: 10,
  actors: [
    { actorId: "a", assetId: "rig-a", x: -0.6, z: 0, yawDeg: 40 },
    { actorId: "b", assetId: "rig-b", x: 0.6, z: 0.2, yawDeg: -40 },
  ],
  lines: [
    { lineId: "l1", actorId: "a", targetActorId: "b", text: "Did you bring the map we bought last summer" },
    { lineId: "l2", actorId: "b", targetActorId: "a", text: "Maybe. Possibly. It might be in the boot" },
  ],
};

test("stage2d: same plan, same frames; every frame has a view and both actors", () => {
  const plan = planScene(raw);
  const s1 = stage2d(plan), s2 = stage2d(planScene(raw));
  assert.equal(s1.frames, Math.round(plan.seconds * 30));
  for (const i of [0, 45, 120, s1.frames - 1]) assert.deepEqual(s1.at(i), s2.at(i));
  const f = s1.at(60);
  assert.equal(f.actors.length, 2);
  assert.ok(f.view.w > 0 && f.view.h > 0);
  assert.ok(Math.abs(f.view.w / f.view.h - 9 / 16) < 1e-9);
  // Out of range frames clamp.
  assert.equal(s1.at(-5).i, 0);
  assert.equal(s1.at(1e9).i, s1.frames - 1);
});

test("stage2d: the speaker's mouth moves, the listener's stays shut, both turn to each other and blink", () => {
  const plan = planScene(raw);
  const st = stage2d(plan);
  const l1 = plan.lines[0];
  let open = 0, other = 0, blinks = 0;
  for (let i = Math.ceil(l1.start * 30); i < Math.floor(l1.end * 30); i++) {
    const f = st.at(i);
    const a = f.actors.find((x) => x.actorId === "a")!, b = f.actors.find((x) => x.actorId === "b")!;
    assert.equal(a.speaking, true);
    open = Math.max(open, a.params.mouthOpen);
    other = Math.max(other, b.params.mouthOpen);
  }
  assert.ok(open > 0.2, `speaker opens (${open})`);
  assert.equal(other, 0);
  for (let i = 0; i < st.frames; i++) if (st.at(i).actors[0].params.eyeOpenL < 0.5) blinks++;
  assert.ok(blinks > 0, "they blink");
  const f = st.at(5);
  const a = f.actors.find((x) => x.actorId === "a")!, b = f.actors.find((x) => x.actorId === "b")!;
  assert.ok(a.params.headYaw > 5 && b.params.headYaw < -5, "a looks right to b, b left to a");
});

test("shotView: closer shots are tighter, wide shots stand on the floor, everyone fits", () => {
  const plan = planScene(raw);
  const wide = shotView(plan, null);
  assert.ok(wide.cy - wide.h / 2 <= 0.05, "the floor is in a wide shot");
  for (const a of plan.scene.actors) {
    const [x] = toScreen(wide, 1080, 1920, a.x, 0);
    assert.ok(x > 0 && x < 1080);
  }
  const cu = plan.shots.find((s) => s.shotSize === "CU" || s.shotSize === "MCU");
  if (cu) assert.ok(shotView(plan, cu).h < wide.h);
  assert.deepEqual(toScreen({ cx: 0, cy: 1, w: 1, h: 2 }, 100, 200, 0, 1), [50, 100]);
});

test("withVoices: lines take their voice's length in order and the words move with them", () => {
  const scene = raw as unknown as AnimScene;
  const voices = {
    l1: { duration: 2.5, words: [{ word: "Did", start: 0.05, end: 0.2 }, { word: "you", start: 0.25, end: 0.4 }] },
    l2: { duration: 3, words: [{ word: "Maybe.", start: 0, end: 0.5 }] },
  };
  const { scene: s, starts } = withVoices(scene, voices);
  assert.deepEqual(starts, { l1: 0.4, l2: 3.25 });
  assert.equal(s.lines[0].end, 2.9);
  assert.deepEqual(s.lines[1].words, [{ word: "Maybe.", t0: 3.25, t1: 3.75 }]);
  const plan = planScene(s);
  assert.equal(plan.lines[1].start, 3.25);
  // A missing voice leaves the scene as it was.
  assert.deepEqual(withVoices(scene, { l1: voices.l1 }).starts, {});
});

import { readScript, sceneFromScript } from "../src/lib/engines/anim/script.ts";

test("script: names become actors facing each other, lines go to the last other speaker", () => {
  const r = readScript("Maya: Did you bring the map?\n\nSam: It might be in the boot.\nmaya: Might?\nno colon here\nنور: مرحبا");
  assert.deepEqual(r.speakers, ["Maya", "Sam", "نور"]);
  assert.equal(r.lines.length, 4);
  assert.equal(r.lines[2].speaker, "Maya");
  assert.equal(r.problems.length, 1);
  const s = sceneFromScript(r, { id: "x", seconds: 12, aspect: "9:16", assetIds: { Maya: "m", Sam: "s", "نور": "n" } });
  assert.deepEqual(s.actors.map((a) => a.x), [-1.1, 0, 1.1]);
  assert.equal(s.actors[0].yawDeg, 35);
  assert.equal(s.actors[2].yawDeg, -35);
  assert.equal(s.lines[0].targetActorId, s.actors[1].actorId);
  assert.equal(s.lines[1].targetActorId, s.actors[0].actorId);
  assert.ok(planScene(s).shots.length > 0);
});

import { fovOf, stage3d } from "../src/lib/engines/anim/stage3d.ts";

test("stage3d: cameras come from the planned shots, deterministic, lenses as field of view", () => {
  const plan = planScene(raw);
  const a = stage3d(plan), b = stage3d(planScene(raw));
  for (const i of [0, 50, 150, a.frames - 1]) assert.deepEqual(a.at(i), b.at(i));
  const f = a.at(60);
  assert.equal(f.camera.position.length, 3);
  assert.ok(f.camera.position.every(Number.isFinite) && f.camera.target.every(Number.isFinite));
  assert.ok(Math.abs(fovOf(50) - 26.99) < 0.05);
  // Same faces as the 2D stage.
  assert.deepEqual(f.actors, stage2d(plan).at(60).actors);
});
