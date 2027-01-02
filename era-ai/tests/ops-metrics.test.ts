import { test } from "node:test";
import assert from "node:assert/strict";
import { addEvent, alertKind, alertText, emptyDay, mayAlert, percentile, spanMs, summarize, MAX_EVENTS_PER_DAY, type OpsEvent } from "../src/lib/ops/metrics-core.ts";

const ev = (p: Partial<OpsEvent>): OpsEvent => ({ at: "2026-11-21T10:00:00.000Z", step: "edit", job: "j1", ms: 1000, ok: true, ...p });

test("ops metrics: alerts on failures and slow steps only", () => {
  assert.equal(alertKind(ev({ ok: false, step: "render" })), "failed:render");
  assert.equal(alertKind(ev({ step: "edit", ms: 181_000 })), "slow:edit");
  assert.equal(alertKind(ev({ step: "transcribe", ms: 61_000 })), "slow:transcribe");
  assert.equal(alertKind(ev({ step: "transcribe", ms: 30_000 })), null);
  assert.equal(alertKind(ev({ step: "upload", ms: 999_999 })), null); // uploads depend on the customer's connection
});

test("ops metrics: one alert per kind per 30 minutes", () => {
  const now = Date.parse("2026-11-21T10:00:00.000Z");
  const rec = { ...emptyDay("2026-11-21"), alerts: { "failed:render": "2026-11-21T09:45:00.000Z" } };
  assert.equal(mayAlert(rec, "failed:render", now), false);
  assert.equal(mayAlert(rec, "failed:render", now + 16 * 60_000), true);
  assert.equal(mayAlert(rec, "slow:edit", now), true);
});

test("ops metrics: alert text carries ids and timings, nothing else", () => {
  const { subject, text } = alertText(ev({ ok: false, step: "plan", error: "Something went wrong", clips: 5 }), "failed:plan");
  assert.match(subject, /plan failed/);
  assert.match(text, /Job: j1/);
  assert.match(text, /Clips: 5/);
});

test("ops metrics: summary per step (avg/p90 over successes) and failures", () => {
  let rec = emptyDay("2026-11-21");
  for (const ms of [1000, 2000, 3000, 4000, 10_000]) rec = addEvent(rec, ev({ step: "transcribe", ms }));
  rec = addEvent(rec, ev({ step: "edit", ok: false, error: "boom" }));
  rec = addEvent(rec, ev({ step: "edit", ms: 50_000 }));
  const s = summarize(rec);
  const t = s.steps.find((x) => x.step === "transcribe")!;
  assert.equal(t.count, 5);
  assert.equal(t.avgMs, 4000);
  assert.equal(t.p90Ms, 10_000);
  assert.equal(s.edits, 2);
  assert.equal(s.failedEdits, 1);
  assert.equal(s.failures[0].error, "boom");
});

test("ops metrics: helpers", () => {
  assert.equal(percentile([], 90), null);
  assert.equal(percentile([5], 90), 5);
  assert.equal(spanMs("2026-11-21T10:00:00Z", "2026-11-21T10:00:05Z"), 5000);
  assert.equal(spanMs("2026-11-21T10:00:05Z", "2026-11-21T10:00:00Z"), null);
  assert.equal(spanMs(null, "2026-11-21T10:00:00Z"), null);
  let rec = emptyDay("d");
  for (let i = 0; i < MAX_EVENTS_PER_DAY + 3; i++) rec = { ...rec, events: [...rec.events, ev({ job: String(i) })] };
  rec = addEvent(rec, ev({ job: "last" }));
  assert.equal(rec.events.length, MAX_EVENTS_PER_DAY);
  assert.equal(rec.events.at(-1)!.job, "last");
});
