import assert from "node:assert/strict";
import { test } from "node:test";
import { secondsLeft } from "../src/components/genesis/studio/left.ts";

test("the time left is measured, and not said before anything was measured", () => {
  const p = { since: 100, at: 110, done: 250, total: 1000 };
  assert.equal(secondsLeft(p, 110), 30);
  assert.equal(secondsLeft(p, 115), 25, "it goes on counting between two answers");
  assert.equal(secondsLeft(p, 200), 1, "never zero or less while frames are missing");
  for (const x of [null, { ...p, at: 102 }, { ...p, done: 10 }, { ...p, done: 0 }, { ...p, done: 1000 }, { ...p, total: null }, { ...p, at: undefined }]) assert.equal(secondsLeft(x, 110), null);
});
