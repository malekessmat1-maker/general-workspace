import { test } from "node:test";
import assert from "node:assert/strict";
import { creditPacks, maxResolutionFor } from "../src/content/pricing.ts";

test("Starter exports in 1080p; every larger pack unlocks 4K", () => {
  assert.equal(creditPacks[0].name, "Starter");
  assert.equal(creditPacks[0].maxResolution, "1080p");
  for (const p of creditPacks.slice(1)) assert.equal(p.maxResolution, "4k", p.name);
});

test("resolution entitlement follows purchases", () => {
  assert.equal(maxResolutionFor([]), "1080p");
  assert.equal(maxResolutionFor(["take"]), "1080p");
  assert.equal(maxResolutionFor(["take", "priority"]), "1080p");
  assert.equal(maxResolutionFor(["scene"]), "4k");
  assert.equal(maxResolutionFor([], true), "4k");
});
