import { test } from "node:test";
import assert from "node:assert/strict";
import { CALM, calmZooms } from "../src/lib/engines/camera.ts";

const fps = 30;
const s = (sec: number) => Math.round(sec * fps);

test("calm camera: punch-ins at most 112 %, 7 s apart", () => {
  const zooms = [0, 2, 4, 9, 13, 20].map((t) => ({ startF: s(t), endF: s(t + 1.5), scale: 1.3 }));
  const kept = calmZooms(zooms, fps);
  assert.deepEqual(kept.map((z) => z.startF / fps), [0, 9, 20]);
  for (const z of kept) assert.ok(z.scale <= CALM.punch);
  for (let i = 1; i < kept.length; i++) assert.ok(kept[i].startF - kept[i - 1].endF >= CALM.cooldown * fps);
});

test("calm camera: never two clips running, at most a fifth of the clips", () => {
  const clips = Array.from({ length: 10 }, (_, i) => ({ inF: s(i * 8), outF: s(i * 8 + 8) }));
  const zooms = clips.map((c) => ({ startF: c.inF + 30, endF: c.inF + 90, scale: 1.1 }));
  const kept = calmZooms(zooms, fps, clips);
  assert.equal(kept.length, 2);
  const at = kept.map((z) => clips.findIndex((c) => c.inF <= z.startF && z.startF < c.outF));
  assert.ok(at[1] - at[0] >= 2);
});

test("calm camera: a gentle zoom stays as it was", () => {
  assert.deepEqual(calmZooms([{ startF: 0, endF: 60, scale: 1.05 }], fps), [{ startF: 0, endF: 60, scale: 1.05 }]);
});
