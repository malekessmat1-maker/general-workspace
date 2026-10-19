import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultRetention, retentionSchema, retentionSummary, retentionTechniques } from "../src/lib/retention.ts";
import { captionSpeed, captionWpm, clampCaptionSpeed, formatCaptionSpeed } from "../src/content/captions.ts";

test("retention plan: defaults, ordering and validation", () => {
  assert.equal(defaultRetention.pace, "fast");
  assert.deepEqual(defaultRetention.techniques, retentionTechniques.filter((t) => t.on).map((t) => t.id));
  const parsed = retentionSchema.parse({ pace: "aggressive", techniques: ["sfx", "hook", "sfx"] });
  assert.deepEqual(parsed.techniques, ["hook", "sfx"]); // canonical order, no duplicates
  assert.equal(retentionSchema.safeParse({ pace: "warp", techniques: [] }).success, false);
  assert.equal(retentionSchema.safeParse({ pace: "fast", techniques: ["teleport"] }).success, false);
});

test("retention summary names the pacing and every chosen technique", () => {
  const s = retentionSummary({ pace: "steady", techniques: ["hook", "zooms"] });
  assert.match(s, /Steady pacing: a visual change every 4–6 s/);
  assert.match(s, /• Hook first:/);
  assert.match(s, /• Punch-in zooms:/);
  assert.doesNotMatch(s, /Sound design/);
});

test("caption speed is clamped, stepped and described", () => {
  assert.equal(clampCaptionSpeed(9), captionSpeed.max);
  assert.equal(clampCaptionSpeed(0.1), captionSpeed.min);
  assert.equal(clampCaptionSpeed(Number.NaN), 1);
  assert.equal(clampCaptionSpeed(1.26), 1.25);
  assert.equal(formatCaptionSpeed(1.25), "1.25×");
  assert.equal(formatCaptionSpeed(2), "2×");
  assert.equal(captionWpm(1), 158);
  assert.equal(captionWpm(2), 316);
});
