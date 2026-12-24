import assert from "node:assert/strict";
import { test } from "node:test";
import { waker } from "../src/components/genesis/studio/awake.ts";

/** A machine that answers after `wakes` ms, on a clock of its own. */
function machine(wakes: number) {
  let t = 0;
  let knocks = 0;
  const said: boolean[] = [];
  const w = waker(async () => (knocks++, (t += 20_000) >= wakes), { now: () => t, sleep: async (ms) => void (t += ms) });
  w.listen(() => said.push(w.isWaking()));
  return { w, said, knocks: () => knocks, pass: (ms: number) => void (t += ms), at: () => t };
}

test("a sleeping editor is waited for, and the page says so meanwhile", async () => {
  const m = machine(70_000);
  assert.ok(m.w.mayBeAsleep());
  const [a, b, c] = await Promise.all([m.w.ready(), m.w.ready(), m.w.ready()]);
  assert.ok(a && b && c);
  assert.equal(m.knocks(), 4); // three calls wait together: they do not knock three times
  assert.deepEqual(m.said, [true, false]);
  assert.ok(!m.w.mayBeAsleep());
  m.pass(300_000);
  assert.ok(m.w.mayBeAsleep());
});

test("an editor that answers at once is not said to be waking", async () => {
  const m = machine(0);
  assert.ok(await m.w.ready());
  assert.deepEqual(m.said, []);
});

test("after two minutes it is a fault, until it answers again", async () => {
  const m = machine(Infinity);
  assert.equal(await m.w.ready(), false);
  assert.ok(m.at() <= 140_000);
  assert.ok(!m.w.mayBeAsleep() && !m.w.isWaking());
  m.w.answered();
  m.pass(300_000);
  assert.ok(m.w.mayBeAsleep());
});
