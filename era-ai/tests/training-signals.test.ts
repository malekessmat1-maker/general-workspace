import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultOnFor, fits, planSignal, plannerOf, trimmed, MAX_SIGNAL_BYTES } from "../src/lib/training/signals.ts";

const job = (over: Record<string, unknown> = {}) => ({
  id: "j1",
  job_type: "export",
  parent_job_id: null,
  kind: "caption_only",
  status: "succeeded",
  output: JSON.stringify({ cuts: [{ start: 0, end: 2 }] }),
  input: { prompt: "make it punchy", transcript: "hello world", media: { key: "uploads/u1/a.mp4" }, durationSeconds: 12 },
  ...over,
});

test("the setting starts on outside the EU/EEA, UK and Switzerland, and off for unknown countries", () => {
  assert.equal(defaultOnFor("US"), true);
  assert.equal(defaultOnFor("eg"), true);
  for (const c of ["DE", "FR", "GB", "IE", "NO", "CH", "IS"]) assert.equal(defaultOnFor(c), false, c);
  assert.equal(defaultOnFor(null), false);
  assert.equal(defaultOnFor("XX"), false);
  assert.equal(defaultOnFor("T1"), false);
});

test("each plan says which planner made it; hand edits are the customer's own", () => {
  assert.equal(plannerOf(job(), { epochUsed: true, tokensSpent: false }), "epoch");
  assert.equal(plannerOf(job(), { epochUsed: false, tokensSpent: true }), "claude");
  assert.equal(plannerOf(job({ byok: true }), { epochUsed: false, tokensSpent: false }), "claude");
  assert.equal(plannerOf(job(), { epochUsed: false, tokensSpent: false }), "unknown");
  assert.equal(plannerOf(job({ input: { manual: { from: "j0", spec: {} } } }), { epochUsed: false, tokensSpent: false }), "manual");
});

test("an export's plan carries the request; revisions and hand edits point back to their export", () => {
  const plan = planSignal(job(), "epoch", "tl_1")!;
  assert.equal(plan.kind, "plan");
  assert.equal(plan.export_id, "j1");
  assert.equal(plan.epoch_timeline_id, "tl_1");
  assert.deepEqual(plan.document.plan, { cuts: [{ start: 0, end: 2 }] });
  assert.equal(plan.document.footage_key, "uploads/u1/a.mp4");
  assert.equal(plan.document.transcript, "hello world");

  const rev = planSignal(job({ id: "j2", job_type: "revision", parent_job_id: "j1", input: { prompt: "shorter" } }), "epoch")!;
  assert.equal(rev.kind, "revision");
  assert.equal(rev.export_id, "j1");
  assert.equal(rev.document.prompt, "shorter");

  const hand = planSignal(job({ id: "j3", job_type: "revision", parent_job_id: "j1", input: { prompt: "Edited by hand", manual: { from: "j2", spec: { v: 1 } } } }), "manual")!;
  assert.equal(hand.kind, "manual");
  assert.equal(hand.planner, "manual");
  assert.deepEqual(hand.document.spec, { v: 1 });

  assert.equal(planSignal(job({ status: "failed" }), "epoch"), null);
  assert.equal(planSignal(job({ job_type: "analysis" }), "epoch"), null);
});

test("oversized signals lose the transcript first, then the plan, and still fit", () => {
  const big = planSignal(job({ input: { prompt: "p", transcript: "x".repeat(59_000) } }), "epoch")!;
  big.document.plan = { blob: "y".repeat(MAX_SIGNAL_BYTES) };
  const small = trimmed(big);
  assert.ok(fits(small));
  assert.equal(small.document.too_large, true);
  assert.equal("transcript" in small.document, false);
  const ok = planSignal(job(), "epoch")!;
  assert.equal(trimmed(ok), ok);
});
