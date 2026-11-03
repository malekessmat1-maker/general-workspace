import { test } from "node:test";
import assert from "node:assert/strict";
import { creditPacks, findProduct, formatUsd, priority, savingsPercent, videosPerPack } from "../src/content/pricing.ts";

test("plans match the owner-approved prices and credits", () => {
  assert.deepEqual(
    creditPacks.map((p) => [p.priceCents / 100, p.credits]),
    [[20, 10], [40, 24], [100, 64], [300, 200], [800, 540]],
  );
});

test("priority is $4.99", () => {
  assert.equal(priority.priceCents, 499);
  assert.equal(formatUsd(priority.priceCents), "$4.99");
});

test("savings per credit versus Take", () => {
  assert.deepEqual(creditPacks.map(savingsPercent), [0, 16, 21, 25, 25]);
});

test("videos a month use 1.5 and 1 credit per video as the range", () => {
  assert.deepEqual(creditPacks.map((p) => videosPerPack(p.credits)), [[6, 10], [16, 24], [42, 64], [133, 200], [360, 540]]);
});

test("pricing copy has no export allowance; daily limits first; 4K only from Sequence", () => {
  for (const p of creditPacks) {
    for (const f of p.features) assert.doesNotMatch(f.text, /exports a month|unlimited exports/i, `${p.id}: ${f.text}`);
    assert.equal(p.features.some((f) => /bring your own|own (ai |api )?key/i.test(f.text)), false, p.id);
    for (const f of p.features) assert.doesNotMatch(f.text, /infographic|premium video models|up to 4k/i, `${p.id}: ${f.text}`);
    assert.equal(p.features[0].text, `Up to ${{ take: 3, scene: 5, sequence: 10, feature: 25, studio: 60 }[p.id]} exports a day`);
  }
  assert.ok(creditPacks[0].features.some((f) => f.text === "1080p exports"));
  assert.ok(creditPacks[2].features.some((f) => f.text === "1080p + 4K exports" && f.soon));
});

test("pricing matches the plan catalogue", async () => {
  const { plans } = await import("../src/content/plans.ts");
  assert.deepEqual(creditPacks.map((p) => [p.id, p.priceCents, p.credits]), plans.map((p) => [p.id, p.priceCents, p.credits]));
});

test("findProduct resolves known ids only", () => {
  assert.equal(findProduct("studio")?.priceCents, 80000);
  assert.equal(findProduct("priority")?.priceCents, 499);
  assert.equal(findProduct("free-money"), null);
});
