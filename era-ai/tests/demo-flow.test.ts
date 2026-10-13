import { test } from "node:test";
import assert from "node:assert/strict";
import { composerExamples } from "../src/content/composer-examples.ts";
import { creditPacks, creditRates } from "../src/content/pricing.ts";
import { briefSchema, defaultBrief } from "../src/lib/brief.ts";
import { FREE_SIGNUP_CREDITS, OUTPUT_IDS, durationsFor, outputCredits, outputs } from "../src/lib/credits.ts";
import { DEFAULT_EDIT_PREFS, intentFromParams, intentOf, motionTypesFor, outputFor, prefsFor } from "../src/lib/intents.ts";
import {
  billingBasis,
  editRatePerMinute,
  estimateFor,
  freeAllowanceExamples,
  getExample,
  packSummary,
  priceExamples,
  shortfall,
  whatCreditsBuy,
} from "../src/lib/pricing-guide.ts";
import { durationInPrompt, lengthConflict } from "../src/lib/prompt-settings.ts";

/* ── Example prompts keep their words and settings in step ─────────────── */

test("every example with a length sets a length the prompt agrees with", () => {
  for (const [intent, list] of Object.entries(composerExamples)) {
    for (const ex of list) {
      if (!ex.duration) {
        assert.equal(intent, "edit", `${ex.text} should set a length`);
        continue;
      }
      const output = outputFor(intent as "idea" | "graphic");
      assert.ok(durationsFor(output).includes(ex.duration), `${ex.text}: ${ex.duration}s is not offered`);
      assert.equal(durationInPrompt(ex.text), ex.duration, ex.text);
      assert.equal(lengthConflict(ex.text, ex.duration, durationsFor(output)), null);
    }
  }
});

test("the reported bug: a 30-second example can no longer leave 15 s / 45 credits", () => {
  const ex = composerExamples.idea.find((e) => /30-second/.test(e.text))!;
  assert.equal(ex.duration, 30);
  assert.equal(outputCredits("motion", ex.duration!), 90);
  // and typing the same words with the control left at 15 s is flagged
  assert.deepEqual(lengthConflict(ex.text, 15, durationsFor("motion")), { mentioned: 30, offered: 30 });
});

test("conflicts the composer must surface", () => {
  assert.equal(durationInPrompt("about 5m views on this"), null);
  assert.deepEqual(lengthConflict("make it 20 seconds", 15, durationsFor("motion")), { mentioned: 20, offered: 15 });
  assert.deepEqual(lengthConflict("a one minute recap", 15, durationsFor("motion")), { mentioned: 60, offered: 60 });
  assert.equal(lengthConflict("no length here", 15, durationsFor("motion")), null);
});

test("starter examples for new accounts fit the free allowance", () => {
  const starters = composerExamples.idea.slice(0, 2).concat(composerExamples.graphic);
  for (const ex of starters) {
    const output = composerExamples.graphic.includes(ex) ? "graphic" : "motion";
    assert.ok(outputCredits(output, ex.duration!) <= FREE_SIGNUP_CREDITS, `${ex.text} costs more than ${FREE_SIGNUP_CREDITS}`);
  }
  // and what the allowance is said to cover really fits
  assert.ok(getExample("idea-15").credits + getExample("graphic-10").credits <= FREE_SIGNUP_CREDITS);
  assert.match(freeAllowanceExamples()[0], /15-second video .* 10-second graphic \(45 \+ 30 credits\)/);
  assert.ok(getExample("idea-30").credits > FREE_SIGNUP_CREDITS, "30 s is honestly shown as more than the allowance");
});

/* ── One source of pricing truth ───────────────────────────────────────── */

test("worked examples use the real rates", () => {
  for (const ex of priceExamples) assert.equal(ex.credits, outputCredits(ex.output, ex.seconds, ex.motion ?? "type1"), ex.id);
  assert.deepEqual(priceExamples.map((e) => [e.id, e.credits]), [
    ["idea-15", 45], ["idea-30", 90], ["graphic-10", 30], ["cut-3m", 60], ["director-1m", 50], ["retention-1m", 80],
  ]);
});

test("billing basis: ideas and graphics on output length, edits on input length", () => {
  assert.equal(billingBasis("motion"), "output");
  assert.equal(billingBasis("graphic"), "output");
  for (const o of ["director", "retention", "cut"] as const) assert.equal(billingBasis(o), "input");
  assert.equal(editRatePerMinute("cut"), creditRates.captions);
  assert.equal(editRatePerMinute("director", "type2"), creditRates.captions + creditRates.type2);
  assert.throws(() => editRatePerMinute("motion"));
});

test("pack summaries are computed from the rates, not hand-written", () => {
  const take = creditPacks.find((p) => p.id === "take")!;
  assert.equal(packSummary(take), "5 fifteen-second videos, or about 12 minutes of footage cut and captioned.");
  assert.match(whatCreditsBuy(250)[0], /^5 × 15-second videos/);
  for (const p of creditPacks) assert.ok(!/\d+[–-]\d+ videos/.test(p.blurb), `${p.id} blurb carries a vague video range`);
});

test("composer estimate uses the same motion precedence as the server", () => {
  const base = { durationSeconds: 15, footageSeconds: 60 };
  assert.equal(estimateFor({ ...base, output: "motion" }), 45);
  assert.equal(estimateFor({ ...base, output: "director" }), 50); // Pop-ups by default
  assert.equal(estimateFor({ ...base, output: "director", briefTypes: ["type3"] }), 80); // Style Test
  assert.equal(estimateFor({ ...base, output: "director", briefTypes: ["type3"], chosenTypes: ["type2"] }), 140); // composer wins
  assert.equal(estimateFor({ ...base, output: "cut", footageSeconds: 0 }), null); // no footage yet
});

/* ── Insufficient balance ──────────────────────────────────────────────── */

test("a positive but insufficient balance reports the exact shortfall", () => {
  assert.equal(shortfall(80, 90), 10);
  assert.equal(shortfall(80, 45), 0);
  assert.equal(shortfall(0, 10), 10);
});

/* ── Modes: new intentions map onto the existing outputs ───────────────── */

test("every existing output round-trips through intention + preferences", () => {
  for (const o of OUTPUT_IDS) {
    const intent = intentOf(o);
    assert.equal(outputFor(intent, prefsFor(o)), o, o);
  }
  assert.equal(outputFor("edit", DEFAULT_EDIT_PREFS), "director");
  assert.equal(outputFor("edit", { pacing: "natural", motion: "none" }), "cut");
  assert.equal(outputFor("edit", { pacing: "retention", motion: "type2" }), "retention");
  assert.deepEqual(motionTypesFor({ pacing: "natural", motion: "type3" }), ["type3"]);
  assert.equal(motionTypesFor({ pacing: "natural", motion: "style-test" }), undefined);
  assert.equal(motionTypesFor({ pacing: "retention", motion: "type1" }), undefined);
  assert.deepEqual(outputs.map((o) => o.id), [...OUTPUT_IDS]);
});

test("old /create links keep working; new ?intent= links work", () => {
  const p = (q: Record<string, string>) => intentFromParams(q, OUTPUT_IDS);
  assert.deepEqual(p({ output: "director" }), { intent: "edit", output: "director" });
  assert.deepEqual(p({ output: "retention" }), { intent: "edit", output: "retention" });
  assert.deepEqual(p({ output: "graphic" }), { intent: "graphic", output: "graphic" });
  assert.deepEqual(p({ mode: "edit" }), { intent: "edit", output: "director" });
  assert.deepEqual(p({ intent: "graphic" }), { intent: "graphic", output: "graphic" });
  assert.deepEqual(p({ output: "bogus" }), { intent: "idea", output: "motion" });
  assert.deepEqual(p({}), { intent: "idea", output: "motion" });
});

/* ── Style Test choices reach creation ─────────────────────────────────── */

test("a saved Style Test brief survives storage and drives the edit price", () => {
  const brief = { ...defaultBrief, captions: { ...defaultBrief.captions, speed: 1.5 }, motion: { ...defaultBrief.motion, types: ["type3" as const] , elements: ["icon-pops" as const] } };
  const restored = briefSchema.parse(JSON.parse(JSON.stringify(brief)));
  assert.equal(restored.captions.speed, 1.5);
  assert.deepEqual(restored.motion.types, ["type3"]);
  // in the composer, "From my Style Test" leaves pricing to the brief
  const chosen = motionTypesFor({ pacing: "natural", motion: "style-test" });
  assert.equal(estimateFor({ output: "director", durationSeconds: 15, footageSeconds: 60, chosenTypes: chosen, briefTypes: restored.motion.types }), creditRates.captions + creditRates.type3);
  // older saved briefs without a speed still load
  const legacy = JSON.parse(JSON.stringify(defaultBrief));
  delete legacy.captions.speed;
  assert.equal(briefSchema.parse(legacy).captions.speed, 1);
});
