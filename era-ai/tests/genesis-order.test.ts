import test from "node:test";
import assert from "node:assert/strict";
import { inOrder } from "../src/components/genesis/studio/order.ts";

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
