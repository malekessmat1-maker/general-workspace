import assert from "node:assert/strict";
import { test } from "node:test";
import { allow } from "../src/lib/genesis/gateway.ts";
import { playing } from "../src/components/genesis/studio/playing.ts";

const none = { version: 2, finished: null, first: null, before: null, held: null };
const [early, preview, old] = ["media/early_v2.mp4", "media/preview_v2.mp4", "media/preview_v1.mp4"];

test("the finished film is what the page plays, without a word", () => {
  assert.deepEqual(playing({ ...none, finished: preview, before: old }), { uri: preview, says: null });
  assert.deepEqual(playing(none), { uri: null, says: null });
});

test("a film can be watched while it is still being checked, and the page says so", () => {
  const p = playing({ ...none, first: early });
  assert.equal(p.uri, early);
  assert.match(p.says ?? "", /first look.*still checking/i);
  assert.equal(playing({ ...none, first: early, before: old }).uri, early);
});

test("nobody is interrupted: the finished film waits for the next pause", () => {
  const p = playing({ ...none, finished: preview, held: early });
  assert.equal(p.uri, early);
  assert.match(p.says ?? "", /finished film is ready/i);
  assert.deepEqual(playing({ ...none, finished: preview, held: null }), { uri: preview, says: null });
  assert.equal(playing({ ...none, version: 3, before: preview, held: early }).uri, preview, "a first look of the version before says nothing about this one");
});

test("while a change is made the film from before stays on the page", () => {
  const p = playing({ ...none, before: old });
  assert.equal(p.uri, old);
  assert.match(p.says ?? "", /as it was.*new version/i);
});

test("the first look goes through the website like every other film of the customer", () => {
  assert.ok(allow("GET", ["projects", "proj_1", "media", "early_v1.mp4"], new URLSearchParams()));
  for (const name of ["early_v1.part", "early_v.mp4", "early_v1.mp4x", "late_v1.mp4"]) assert.equal(allow("GET", ["projects", "proj_1", "media", name], new URLSearchParams()), null, name);
});
