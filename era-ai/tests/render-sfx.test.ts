import { test } from "node:test";
import assert from "node:assert/strict";
import type { RenderScene } from "../sandbox/render/src/types.ts";
import { soundCues } from "../src/lib/render/spec.ts";
import { askedCategories, fallbackSound, PACKS, SFX_SOUNDS, SfxPicker } from "../src/lib/render/sfx.ts";

const BASE = "https://epoch.example";
const scene = (start: number, type: RenderScene["type"], extra: Partial<RenderScene> = {}): RenderScene => ({
  start, end: start + 1, type, keywords: [], icons: [], palette: { bg: "#000000", fg: "#ffffff", accent: "#ff0000" },
  transition: false, fullFrame: false, detail: "", ...extra,
});

test("the SFX library is wide and every pack's families exist in it", () => {
  assert.ok(SFX_SOUNDS.length >= 300);
  const cats = new Set(SFX_SOUNDS.map((s) => s.category));
  for (const [id, pack] of Object.entries(PACKS)) {
    for (const moment of ["cover", "text", "card", "money", "cta", "build"] as const) {
      assert.ok(pack[moment].some((c) => cats.has(c)), `${id}.${moment}`);
    }
  }
  assert.ok(SFX_SOUNDS.every((s) => s.anchorMs >= 0 && s.anchorMs <= s.durationMs));
});

test("the picker is seeded, varied and never repeats a file back to back", () => {
  const a = new SfxPicker("edit-1", "high");
  const b = new SfxPicker("edit-1", "high");
  const seqA = Array.from({ length: 8 }, () => a.pick(["hit"])!.id);
  const seqB = Array.from({ length: 8 }, () => b.pick(["hit"])!.id);
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((id, i) => i === 0 || id !== seqA[i - 1]));
  assert.ok(new Set(seqA).size >= 5);
  const riser = new SfxPicker("x").pick(["riser"], 1700);
  assert.ok(riser && riser.anchorMs <= 1700);
});

test("with Epoch's base URL, cues are real recordings whose moment lands on the cut", () => {
  const scenes = [
    scene(1, "graphic", { transition: true }),
    scene(3, "text", { detail: "We made $40k in sales" }),
    scene(5, "graphic"),
    scene(7, "text", { sfx: "record scratch" }),
    scene(9, "text", { detail: "Follow for part 2" }),
  ];
  const cues = soundCues(scenes, 12, { pack: "whoosh_hit", base: BASE, seed: "t" });
  assert.equal(cues.length, 5);
  for (const c of cues) {
    assert.ok(c.url?.startsWith(`${BASE}/v1/library/sfx/`), String(c.url));
    const s = SFX_SOUNDS.find((x) => x.id === c.id)!;
    const moment = c.at + s.anchorMs / 1000;
    assert.ok(scenes.some((sc) => Math.abs(sc.start - moment) < 0.002) || c.at === 0, `${c.id} at ${c.at}`);
  }
  const cat = (i: number) => SFX_SOUNDS.find((x) => x.id === cues[i].id)!.category;
  assert.ok(["whoosh", "whoosh_fast"].includes(cat(0)));
  assert.ok(["cash_register", "coin"].includes(cat(1)));
  assert.equal(cat(3), "record_scratch");
  assert.equal(cat(4), "notification");
  assert.deepEqual(soundCues(scenes, 12, { pack: "whoosh_hit", base: BASE, seed: "t" }), cues);
});

test("without a base URL the synthesized sounds play as before", () => {
  const cues = soundCues([scene(1, "text"), scene(2, "graphic")], 5, { pack: "whoosh_hit" });
  assert.deepEqual(cues, [{ at: 1, sound: "hit" }, { at: 2, sound: "pop" }]);
});

test("packs change the families, a glitch transition gets a glitch, asks map to categories", () => {
  const cin = soundCues([scene(2, "text")], 5, { pack: "cinematic_risers", base: BASE, seed: "c" });
  assert.ok(["boom", "braam", "sub_drop"].includes(SFX_SOUNDS.find((x) => x.id === cin[0].id)!.category));
  const gl = soundCues([scene(2, "graphic", { transition: true, transitionType: "glitch" })], 5, { pack: "ui_pops", base: BASE, seed: "g" });
  assert.equal(SFX_SOUNDS.find((x) => x.id === gl[0].id)!.category, "glitch");
  assert.deepEqual(askedCategories("Ka-ching!"), ["cash_register"]);
  assert.equal(askedCategories("something odd"), null);
  assert.equal(fallbackSound("whoosh_slow"), "whoosh");
  assert.equal(fallbackSound("impact"), "hit");
  assert.equal(fallbackSound("notification"), "pop");
});
