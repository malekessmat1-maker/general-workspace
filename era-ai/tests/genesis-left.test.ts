import assert from "node:assert/strict";
import { test } from "node:test";
import { secondsLeft, STILL_AFTER, stillness } from "../src/components/genesis/studio/left.ts";

test("the time left is measured, and not said before anything was measured", () => {
  const p = { since: 100, at: 110, done: 250, total: 1000 };
  assert.equal(secondsLeft(p, 110), 30);
  assert.equal(secondsLeft(p, 115), 25, "it goes on counting between two answers");
  assert.equal(secondsLeft(p, 200), 1, "never zero or less while frames are missing");
  for (const x of [null, { ...p, at: 102 }, { ...p, done: 10 }, { ...p, done: 0 }, { ...p, done: 1000 }, { ...p, total: null }, { ...p, at: undefined }]) assert.equal(secondsLeft(x, 110), null);
});

test("a page on which nothing moves says why, how long that can take, and that it may be closed", () => {
  const queued = (ahead: number | null) => ({ job: { status: "queued", kind: "run" }, ahead, progress: null });
  assert.match(stillness(queued(1), 0), /when that job is done.+20 minutes or more.+close this page/);
  assert.match(stillness(queued(3), 0), /when those jobs are done/);
  assert.equal(stillness(queued(0), 0), "", "nobody is before them: it starts now");
  const at = (step: string, kind = "run") => ({ job: { status: "running", kind }, ahead: null, progress: { step, since: 100 } });
  assert.equal(stillness(at("planning"), 100 + STILL_AFTER - 1), "");
  assert.match(stillness(at("planning"), 100 + STILL_AFTER), /longest step.+20 or more.+close this page/);
  assert.equal(stillness(at("drawing"), 9000), "", "there the frames are counted");
  assert.equal(stillness(at("planning", "revise"), 9000), "");
  assert.equal(stillness({ job: null, ahead: null, progress: null }, 0), "");
});
