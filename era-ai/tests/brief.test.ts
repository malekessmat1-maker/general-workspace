import { test } from "node:test";
import assert from "node:assert/strict";
import { briefSchema, creditsPerMinute, defaultBrief, motionRate, normaliseBrief, typeMissingElements } from "../src/lib/brief.ts";
import { editCredits, outputCredits } from "../src/lib/credits.ts";
import { creditRates } from "../src/content/pricing.ts";

const v1 = {
  version: 1,
  captions: { style: "punch", animation: "pop", textColor: "#FFFFFF", highlightColor: "#FF5A1F", size: "m", position: "bottom", wordsPerLine: "few" },
  motion: { type: "type3", elements: ["tracked-labels"], styleId: "documentary-ship-route" },
  palette: { id: "ember", colors: ["#FF5A1F", "#FFC857", "#12110F", "#F3F0E8"] },
  lookId: "floating-deck",
};

test("Type 1, Type 2 and Type 3 can be selected together and survive a save/load round trip", () => {
  const brief = normaliseBrief({ ...defaultBrief, motion: { types: ["type3", "type1", "type2"], elements: ["icon-pops", "kinetic-type", "split-screen"] } });
  assert.deepEqual(brief.motion.types, ["type1", "type2", "type3"]);
  const restored = briefSchema.parse(JSON.parse(JSON.stringify(brief)));
  assert.deepEqual(restored.motion.types, ["type1", "type2", "type3"]);
  assert.deepEqual(restored.motion.elements, ["icon-pops", "kinetic-type", "split-screen"]);
});

test("a brief needs at least one motion type, and an element for each selected type", () => {
  assert.equal(briefSchema.safeParse({ ...defaultBrief, motion: { types: [], elements: [] } }).success, false);
  assert.equal(typeMissingElements({ motion: { types: ["type1", "type2"], elements: ["icon-pops"] } }), "type2");
  assert.equal(typeMissingElements({ motion: { types: ["type1", "type2"], elements: ["icon-pops", "data-viz"] } }), null);
});

test("elements of a deselected type are dropped", () => {
  const brief = normaliseBrief({ ...defaultBrief, motion: { types: ["type1"], elements: ["icon-pops", "kinetic-type"] } });
  assert.deepEqual(brief.motion.elements, ["icon-pops"]);
});

test("version-1 briefs (single type, retired look, old style id) upgrade safely", () => {
  const parsed = briefSchema.parse(v1);
  assert.equal(parsed.version, 2);
  assert.deepEqual(parsed.motion.types, ["type3"]);
  assert.equal(parsed.lookId, "contact-sheet", "Floating Deck maps to its replacement");
  assert.equal(parsed.motion.styleId, "route-map", "old motion-style ids map to the template with the same composition");
});

test("unknown legacy ids fall back to Era's choice instead of failing", () => {
  const parsed = briefSchema.parse({ ...v1, lookId: "not-a-look", motion: { type: "type1", elements: ["icon-pops"], styleId: "characters-good-dog" } });
  assert.equal(parsed.lookId, undefined);
  assert.equal(parsed.motion.styleId, undefined);
});

test("combined motion types are priced at the most involved type, never added up", () => {
  assert.equal(motionRate(["type1"]), creditRates.type1);
  assert.equal(motionRate(["type1", "type3"]), creditRates.type3);
  assert.equal(motionRate(["type1", "type2", "type3"]), creditRates.type2);
  assert.equal(creditsPerMinute({ motion: { types: ["type1", "type3"], elements: [] } }), creditRates.captions + creditRates.type3);
  assert.equal(editCredits(60, ["type1", "type2"]), creditRates.captions + creditRates.type2);
  assert.equal(outputCredits("director", 120, ["type3", "type1"]), 2 * (creditRates.captions + creditRates.type3));
});
