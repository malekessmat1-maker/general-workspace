import { test } from "node:test";
import assert from "node:assert/strict";
import { findTimes, precisionInstruction, scopeFromMessage, stamp } from "../src/lib/precision.ts";
import { editSchema, savedEditBody } from "../src/lib/saved-edit.ts";

test("precision: a single time becomes a short locked window", () => {
  const s = scopeFromMessage("Keep everything the same, but replace the animation at 00:34 with a cleaner graph.", 60);
  assert.deepEqual(s, { start: 32, end: 36, from: "message" });
});

test("precision: ranges, seconds and hours are read as written", () => {
  assert.deepEqual(scopeFromMessage("from 0:30 to 0:41.5 make the captions bigger", 90), { start: 30, end: 41.5, from: "message" });
  assert.deepEqual(scopeFromMessage("change 1:05-1:10", 90), { start: 65, end: 70, from: "message" });
  assert.deepEqual(scopeFromMessage("at 12s swap the b-roll", 90), { start: 10, end: 14, from: "message" });
  assert.deepEqual(findTimes("1:02:03 and 00:05 and 7 seconds"), [3723, 5, 7]);
  assert.equal(scopeFromMessage("make it pop more", 90), null);
  assert.equal(scopeFromMessage("at 00:75 fix it", 90), null); // not a real time
});

test("precision: scopes are clamped to the video", () => {
  assert.deepEqual(scopeFromMessage("at 00:01", 30), { start: 0, end: 3, from: "message" });
  assert.deepEqual(scopeFromMessage("at 00:59", 30), { start: 26, end: 30, from: "message" });
});

test("precision: the instruction locks everything outside the range", () => {
  const text = precisionInstruction({ request: "replace the animation with a cleaner graph", scope: { start: 32, end: 36, from: "message" }, total: 60 });
  assert.match(text, /change only 00:32–00:36\./);
  assert.match(text, /LOCKED: 00:00–00:32 and 00:36–01:00\./);
  assert.match(text, /Do not regenerate/);
  const mapped = precisionInstruction({ request: "x", scope: { start: 10, end: 14, from: "message" }, total: 40, source: { start: 18, end: 22 } });
  assert.match(mapped, /\(00:18–00:22 in the original file\)/);
  assert.equal(stamp(34.5), "00:34.5");
  assert.equal(stamp(3723), "1:02:03");
});

test("saved edits: valid cuts pass, broken ones are refused", () => {
  const edit = { clips: [{ id: "c1", in: 0, out: 4 }, { id: "c2", in: 6, out: 9 }], texts: [{ id: "t1", text: "Hi", start: 1, end: 2, position: "top" }] };
  assert.ok(editSchema.safeParse(edit).success);
  assert.equal(editSchema.safeParse({ ...edit, clips: [{ id: "c", in: 5, out: 2 }] }).success, false);
  assert.equal(editSchema.safeParse({ ...edit, clips: [] }).success, false);
  assert.ok(savedEditBody.safeParse({ source: "delivery", edit }).success);
  assert.equal(savedEditBody.safeParse({ source: "../../etc", edit }).success, false);
});
