import { test } from "node:test";
import assert from "node:assert/strict";
import { creditPacks, findProduct, formatUsd, per100, priority, savingsPercent } from "../src/content/pricing.ts";

test("credit packs match the client brief", () => {
  assert.deepEqual(
    creditPacks.map((p) => [p.priceCents / 100, p.credits]),
    [[20, 250], [40, 600], [100, 1500], [300, 5000], [800, 16000]],
  );
});

test("priority is $4.99", () => {
  assert.equal(priority.priceCents, 499);
  assert.equal(formatUsd(priority.priceCents), "$4.99");
});

test("savings and per-100 pricing", () => {
  assert.deepEqual(creditPacks.map(savingsPercent), [0, 16, 16, 25, 37]);
  assert.equal(per100(creditPacks[0]), "$8");
  assert.equal(per100(creditPacks[4]), "$5");
});

test("findProduct resolves known ids only", () => {
  assert.equal(findProduct("studio")?.priceCents, 80000);
  assert.equal(findProduct("priority")?.priceCents, 499);
  assert.equal(findProduct("free-money"), null);
});
