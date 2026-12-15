import { test } from "node:test";
import assert from "node:assert/strict";
import { ARCHETYPE_IDS as RUSHES_IDS } from "../src/lib/engines/rushes/edit/archetypes.js";
import { ARCHETYPE_IDS, isArchetypeId } from "../src/lib/engines/archetype-ids.ts";
import { applyArchetype, punchCap, archetype } from "../src/lib/engines/archetype.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const spec = (): RenderSpec => ({
  version: 1, title: "t", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 300, duration: 10,
  hasFootage: true,
  segments: [{ srcIn: 0, srcOut: 5, frames: 150, startFrame: 0, zoom: 1.3 }, { srcIn: 5, srcOut: 10, frames: 150, startFrame: 150, zoom: 1 }],
  captions: [{ start: 0, end: 2, text: "hi", style: "clean_pop", words: [] }, { start: 2, end: 4, text: "yo", style: "vu_blue", words: [] }],
  scenes: [{ start: 1, end: 2, type: "text", keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: true, transitionType: "glitch", fullFrame: false, detail: "" }],
  zooms: [{ start: 0, end: 5, scale: 1.3 }],
  sfx: Array.from({ length: 10 }, (_, i) => ({ at: i, sound: "pop" as const })),
  transitions: [{ at: 5, kind: "glitch" }, { at: 6, kind: "dip_black" }],
  safe: { top: 0, bottom: 0, left: 0, right: 0 }, language: "en",
});

test("archetype ids stay in step with the Rushes archetypes", () => {
  assert.deepEqual([...ARCHETYPE_IDS], RUSHES_IDS);
  assert.equal(isArchetypeId("lofi"), true);
  assert.equal(isArchetypeId("arch-lofi"), false);
});

test("documentary: calm ceiling, no glitch, few effects, quiet captions; VU captions stay", () => {
  const out = applyArchetype(spec(), "documentary");
  assert.equal(out.archetype, "documentary");
  assert.equal(out.segments[0].zoom, 1.12);
  assert.equal(out.zooms[0].scale, 1.12);
  assert.equal(out.scenes[0].transitionType, "dissolve");
  assert.deepEqual(out.transitions?.map((t) => t.kind), ["dip_black"]);
  assert.equal(out.sfx?.length, 2);
  assert.equal(out.captions[0].style, "minimal");
  assert.equal(out.captions[1].style, "vu_blue");
});

test("mrbeast keeps its glitches and a 125 % punch; an unknown id changes nothing", () => {
  const out = applyArchetype(spec(), "mrbeast");
  assert.equal(punchCap(archetype("mrbeast")!), 1.25);
  assert.equal(out.segments[0].zoom, 1.25);
  assert.equal(out.scenes[0].transitionType, "glitch");
  const s = spec();
  assert.equal(applyArchetype(s, "nope"), s);
});
