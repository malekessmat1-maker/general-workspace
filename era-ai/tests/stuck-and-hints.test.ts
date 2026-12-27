import { test } from "node:test";
import assert from "node:assert/strict";
import { expireStuckTranscripts, isStuckPlanning, isStuckTranscript, STUCK_PLAN_ERROR, STUCK_TRANSCRIPT_ERROR, PLAN_GIVE_UP_MS, TRANSCRIBE_GIVE_UP_MS } from "../src/lib/claude/stuck.ts";

const now = Date.parse("2026-11-07T14:00:00Z");
const row = (over: Record<string, unknown>) =>
  ({ id: "j", status: "running", transcript_status: "pending", created_at: new Date(now - TRANSCRIBE_GIVE_UP_MS - 1000).toISOString(), ...over }) as never;

test("a transcription past the give-up time is stuck; a fresh one or a finished one isn't", () => {
  assert.equal(isStuckTranscript(row({}), now), true);
  assert.equal(isStuckTranscript(row({ created_at: new Date(now - 60_000).toISOString() }), now), false);
  assert.equal(isStuckTranscript(row({ transcript_status: "done" }), now), false);
  assert.equal(isStuckTranscript(row({ status: "succeeded" }), now), false);
});

test("stuck jobs are failed (refunded) with a plain message; others are left alone; errors keep the row", async () => {
  const calls: string[] = [];
  const out = await expireStuckTranscripts(
    [row({ id: "a" }), row({ id: "b", transcript_status: "done", created_at: new Date(now - 60_000).toISOString() })],
    async (j: { id: string }, why) => { calls.push(`${j.id}:${why}`); return { ...j, status: "failed", error: why } as never; },
    now,
  );
  assert.deepEqual(calls, [`a:${STUCK_TRANSCRIPT_ERROR}`]);
  assert.equal((out[0] as { status: string }).status, "failed");
  assert.equal((out[1] as { status: string }).status, "running");
  const kept = await expireStuckTranscripts([row({ id: "c" })], async () => { throw new Error("db"); }, now);
  assert.equal((kept[0] as { status: string }).status, "running");
  const r = row({});
  assert.equal((await expireStuckTranscripts([r], null, now))[0], r);
});

test("the chat shows the customer's words, not the settings Era adds for VIVI", async () => {
  const { cleanPromptText } = await import("../src/lib/chat/prompt-text.ts");
  const hints =
    "B-roll: no by default (prefer code-driven Studio vector motion graphics)\nSFX slot: whoosh_hit\n\nFormat: 9:16\n\n" +
    "B-roll: no by default (again)\nSFX slot: whoosh_hit";
  assert.equal(cleanPromptText(`I want motion graphics, dynamic rich captions\n\n${hints}`), "I want motion graphics, dynamic rich captions");
  assert.equal(cleanPromptText("Cut the dead air.\n\nERA DNA — fast cuts"), "Cut the dead air.");
  assert.equal(cleanPromptText("Two lines\nof my own\n\nand a second paragraph"), "Two lines\nof my own\n\nand a second paragraph");
});

test("a job whose transcript arrived but whose plan never landed is closed too, with its own message", async () => {
  const planAge = new Date(now - PLAN_GIVE_UP_MS - 1000).toISOString();
  assert.equal(isStuckPlanning(row({ transcript_status: "done", created_at: planAge }), now), true);
  assert.equal(isStuckPlanning(row({ transcript_status: "done", created_at: new Date(now - 60_000).toISOString() }), now), false);
  assert.equal(isStuckPlanning(row({ transcript_status: "done", status: "succeeded" }), now), false);
  const calls: string[] = [];
  await expireStuckTranscripts([row({ id: "p", transcript_status: "done", created_at: planAge })], async (j: { id: string }, why) => { calls.push(`${j.id}:${why}`); return j as never; }, now);
  assert.deepEqual(calls, [`p:${STUCK_PLAN_ERROR}`]);
});

test("the give-up times are minutes, not most of an hour, and planning allows for the transcription before it", () => {
  assert.ok(TRANSCRIBE_GIVE_UP_MS <= 10 * 60_000);
  assert.ok(PLAN_GIVE_UP_MS >= TRANSCRIBE_GIVE_UP_MS && PLAN_GIVE_UP_MS <= 15 * 60_000);
});
