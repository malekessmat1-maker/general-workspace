import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_FRAMES, criticPrompt, criticTimes, sheetGrid, stamp } from "../src/lib/engines/critic.ts";

const spec = (duration: number, cuts: number[], scenes: [number, number][]) => ({
  duration, fps: 30, width: 1080, height: 1920, captions: [],
  segments: [0, ...cuts].map((c) => ({ startFrame: Math.round(c * 30) })),
  scenes: scenes.map(([start, end]) => ({ start, end })),
}) as never;

test("the moments looked at: the opening, after each cut, mid-graphic, then evenly; never too close, at most 16", () => {
  const t = criticTimes(spec(20, [5, 11], [[7, 9]]));
  assert.equal(t[0], 0.1);
  assert.ok(t.includes(5.2) && t.includes(11.2) && t.includes(8));
  for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] >= 0.5);
  const long = criticTimes(spec(600, Array.from({ length: 100 }, (_, i) => i * 6 + 3), []));
  assert.equal(long.length, MAX_FRAMES);
  assert.ok(long.every((x) => x <= 600));
});

test("sheets: four tall frames to a row, two wide ones; labels as m:ss.s", () => {
  assert.deepEqual(sheetGrid(4, 1080, 1920), { cols: 4, rows: 1 });
  assert.deepEqual(sheetGrid(4, 1920, 1080), { cols: 2, rows: 2 });
  assert.equal(stamp(65.25), "1:05.3");
});

test("the request names the frames' times, asks only for clear fixes, and allows no change", () => {
  const p = criticPrompt(spec(20, [], []), [0.1, 5.2], 1, "a coffee shop ad");
  assert.match(p, /0:00\.1, 0:05\.2/);
  assert.match(p, /covers the speaker's face/);
  assert.match(p, /return the plan unchanged/);
  assert.match(p, /coffee shop ad/);
});
