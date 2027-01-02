import { test } from "node:test";
import assert from "node:assert/strict";
import { ARM_REST, armPose, handsAt, planGestures } from "../src/lib/engines/anim/gesture.ts";
import { planScene } from "../src/lib/engines/anim/film.ts";
import { stage2d } from "../src/lib/engines/anim/stage2d.ts";

test("gestures: points on 'you / this', shapes on 'everything', strokes land before the word", () => {
  const words = [{ word: "Honestly", t0: 0.5, t1: 0.9 }, { word: "you", t0: 1.0, t1: 1.2 }, { word: "need", t0: 1.3, t1: 1.5 }, { word: "everything", t0: 2.4, t1: 2.9 }];
  const ev = planGestures(words, { seed: 3 });
  assert.deepEqual(ev.map((e) => [e.type, e.word]), [["deictic", "you"], ["iconic", "everything"]]);
  for (const e of ev) {
    const w = words.find((x) => x.word === e.word)!;
    assert.ok(e.stroke < w.t0 && e.prep < e.stroke && e.retract > e.hold);
  }
  const mid = handsAt(ev, ev[0].stroke + 0.05);
  assert.ok(mid.right > 0.5 && mid.left === 0 && mid.kind === "deictic");
  assert.deepEqual(handsAt(ev, 0), { left: 0, right: 0, kind: null });
  assert.deepEqual(planGestures([], {}), []);
});

test("gestures: arm poses lift, bring forward and bend from rest, mirrored left and right", () => {
  assert.deepEqual(armPose("left", null, 1), ARM_REST.left);
  const l = armPose("left", "beat", 1), r = armPose("right", "beat", 1);
  assert.ok(l.upper[2] > ARM_REST.left.upper[2] && r.upper[2] < ARM_REST.right.upper[2], "lifted");
  assert.ok(l.upper[0] < 0 && r.upper[0] < 0, "forward on both sides");
  assert.equal(l.upper[2] + r.upper[2], 0, "mirrored");
  assert.equal(l.lower[1] + r.lower[1], 0, "elbows mirrored");
});

test("stage: actors carry hand weights while speaking and rest otherwise, the same every take", () => {
  const plan = planScene({ id: "g", look: "3d", aspect: "9:16", fps: 30, seconds: 5, actors: [{ actorId: "a", assetId: "s", x: 0 }],
    lines: [{ lineId: "l1", actorId: "a", text: "Honestly you should see this, it changes everything" }] });
  const a = stage2d(plan), b = stage2d(plan);
  const ks = Array.from({ length: a.frames }, (_, i) => a.at(i).actors[0].hands);
  assert.ok(ks.some((h) => h.right > 0.4 || h.left > 0.4), "some gesture");
  assert.deepEqual(a.at(0).actors[0].hands, { left: 0, right: 0, kind: null });
  assert.deepEqual(ks, Array.from({ length: b.frames }, (_, i) => b.at(i).actors[0].hands));
});
