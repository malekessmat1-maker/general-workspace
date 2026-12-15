import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HDRI_LOOKS, hdriLook, hdriUrl, BUILT_IN_LIGHT } from "../src/lib/engines/anim/hdri.ts";
import { shFromEquirect } from "../src/lib/engines/anim/vrm-stage.ts";

const env = (w: number, h: number, at: (row: number) => number) => {
  const d = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([at(y), at(y), at(y), 1], (y * w + x) * 4);
  return d;
};

test("hdri: every look has a unique id, a customer name and a file under /packs/hdri", () => {
  assert.equal(new Set(HDRI_LOOKS.map((l) => l.id)).size, HDRI_LOOKS.length);
  for (const l of HDRI_LOOKS) {
    assert.match(l.id, /^[a-z0-9-]+$/);
    assert.ok(l.label && !/haven/i.test(l.label));
    assert.equal(hdriUrl(l), `/packs/hdri/${l.id}.hdr`);
  }
  assert.equal(hdriLook(BUILT_IN_LIGHT), null);
  assert.equal(hdriLook("nope"), null);
});

test("hdri: the pack script reads every look from the catalog", () => {
  const src = readFileSync(new URL("../src/lib/engines/anim/hdri.ts", import.meta.url), "utf8");
  const found = [...src.matchAll(/\{ id: "([a-z0-9-]+)", label: "[^"]*", source: "([a-z0-9_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(found, HDRI_LOOKS.map((l) => l.id));
});

test("hdri: an even light gives only the constant term; a bright sky lights from above", () => {
  const flat = shFromEquirect(env(64, 32, () => 2), 64, 32, 1);
  assert.ok(Math.abs(flat.coefficients[0]!.x - 2 * 0.282095 * 4 * Math.PI) < 0.02);
  for (let k = 1; k < 9; k++) assert.ok(Math.abs(flat.coefficients[k]!.x) < 0.02, `term ${k}`);
  const sky = shFromEquirect(env(64, 32, (y) => (y < 16 ? 3 : 0.2)), 64, 32, 1);
  assert.ok(sky.coefficients[1]!.x > 1, "light comes from above");
});

test("hdri: brightness ignores a small hot sun in the median", async () => {
  const { brightnessOf } = await import("../src/lib/engines/anim/vrm-stage.ts");
  const d = env(64, 32, () => 0.5);
  d.set([5000, 5000, 5000, 1], (16 * 64 + 32) * 4);
  const b = brightnessOf(d, 64, 32, 1);
  assert.ok(Math.abs(b.median - 0.5) < 1e-6);
  assert.ok(b.mean > 0.5);
});
