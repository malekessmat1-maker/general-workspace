import test from "node:test";
import assert from "node:assert/strict";
import { inOrder, oneAtATime } from "../src/components/genesis/studio/order.ts";

test("a slow answer never replaces a newer one", () => {
  const order = inOrder();
  const slow = order(), quick = order();
  assert.equal(quick(), true);
  assert.equal(slow(), false); // "still working", asked before the film was there
  assert.equal(order()(), true);
});

test("answers in the right order all count", () => {
  const order = inOrder();
  const a = order(), b = order();
  assert.deepEqual([a(), b()], [true, true]);
});

test("asked again only when the last answer is here, or has taken too long", async () => {
  let clock = 0, asked = 0;
  const answers: (() => void)[] = [];
  const again = oneAtATime(() => { asked++; return new Promise<void>((done) => answers.push(done)); }, 5000, () => clock);
  assert.equal(again(), true);
  clock = 1000;
  assert.equal(again(), false); // a busy engine: no second question in front of the first
  answers[0]();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(again(), true);
  clock = 6500; // a lost answer does not stop the page for ever
  assert.equal(again(), true);
  answers[1](); // the lost one comes after all: the newest is still waited for
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(again(), false);
  assert.equal(asked, 3);
});
