import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSeed, newSeed, palettePick, seedFloat, seedInt, seedPick } from "../src/lib/engines/seed.ts";
import { CURVE_NAMES, SPRING_NAMES, curvePoints, easing, exitFor, framesOf, isLinear, LINEAR, motionBudget, springConfig, springFacts } from "../src/lib/engines/motion/curves.ts";
import { KIT_CATALOG } from "../src/lib/engines/kit-catalog.ts";
import { kitScene } from "../src/lib/editor/templates.ts";
import { cleanTemplate } from "../src/lib/engines/kit.ts";
const P = { bg: "#000000", fg: "#ffffff", accent: "#ff0000" };

test("seed: fresh seeds differ, draws are stable for the same seed and question", () => {
  const a = newSeed(), b = newSeed();
  assert.match(a, /^[0-9A-HJKMNP-TV-Z]{12}$/);
  assert.notEqual(a, b);
  assert.equal(seedFloat(a, "x"), seedFloat(a, "x"));
  assert.ok(seedFloat(a, "x") >= 0 && seedFloat(a, "x") < 1);
  assert.ok(seedInt(a, "n", 5) >= 0 && seedInt(a, "n", 5) < 5);
  assert.equal(seedPick([], a, "k"), undefined);
  assert.equal(cleanSeed(" ab-c9 "), "ABC9");
});

test("seed: a template insert wears one of its own colour sets, not its default, and passes the render check", () => {
  const e = KIT_CATALOG.find((x) => x.palettes.length > 1)!;
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const s = kitScene(2, e, P, `S${i}`);
    const props = s.template!.props!;
    assert.ok(props, "seeded insert has props");
    assert.deepEqual(cleanTemplate(s.template), s.template, "props survive the render check");
    seen.add(JSON.stringify(props));
  }
  assert.ok(seen.size > 1, "different seeds give different colour sets");
  assert.deepEqual(kitScene(2, e, P).template, { id: e.id }, "no seed: defaults, as before");
  assert.equal(palettePick([], "A"), null);
});

test("curves: nine curves, five springs, no straight line among them", () => {
  assert.equal(CURVE_NAMES.length, 9);
  assert.equal(SPRING_NAMES.length, 5);
  assert.ok(isLinear(LINEAR));
  for (const n of CURVE_NAMES) {
    assert.ok(!isLinear(curvePoints(n)), n);
    const f = easing(n);
    assert.ok(Math.abs(f(0)) < 1e-6 && Math.abs(f(1) - 1) < 1e-6, n);
  }
  assert.deepEqual(curvePoints("nope"), curvePoints("easeOutCubic"));
  assert.deepEqual(springConfig("bouncy"), { stiffness: 100, damping: 10, mass: 1 });
  assert.ok(springFacts("criticalUI").overshoot < 1e-3);
  assert.ok(springFacts("bouncy").overshoot > 0.15);
});

test("curves: exits are half the entrance; the accent budget is capped at 10 %", () => {
  const enter = framesOf("emphasizedDecelerate", 30);
  assert.ok(enter >= 8 && enter <= 11);
  assert.deepEqual(exitFor(10), { frames: 5, curve: "emphasizedAccelerate" });
  const calm = [...Array(9)].map(() => ({ curve: "easeOutCubic" })).concat([{ curve: "easeOutBack" }]);
  assert.equal(motionBudget(calm).ok, true);
  const loud = [...Array(8)].map(() => ({ curve: "easeOutCubic" })).concat([{ curve: "easeOutBackStrong" }, { curve: "easeOutBackStrong" }]);
  assert.equal(motionBudget(loud).ok, false);
});
