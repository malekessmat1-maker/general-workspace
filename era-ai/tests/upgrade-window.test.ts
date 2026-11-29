import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_HOURS_BEFORE_PERIOD_END_FOR_UPGRADE, tooCloseToRenewalForUpgrade } from "../src/lib/billing/upgrade-window.ts";

/**
 * Regression for part-B finding 2: a Stripe upgrade grants the full credit difference between plans,
 * funded by a prorated charge that rounds to pennies right before the period ends. Refusing upgrades in
 * that window closes the "pay almost nothing, get a month of extra credits, then cancel" abuse without
 * touching the economics of a normal mid-period upgrade.
 */

const HOUR = 3_600_000;

test("tooCloseToRenewalForUpgrade: refuses inside the window, allows outside it", () => {
  const now = Date.parse("2026-11-29T12:00:00.000Z");
  // Exactly the exploit scenario: a few minutes before renewal.
  assert.equal(tooCloseToRenewalForUpgrade(new Date(now + 5 * 60_000).toISOString(), now), true);
  assert.equal(tooCloseToRenewalForUpgrade(new Date(now + 1 * HOUR).toISOString(), now), true);
  assert.equal(tooCloseToRenewalForUpgrade(new Date(now + (MIN_HOURS_BEFORE_PERIOD_END_FOR_UPGRADE - 0.01) * HOUR).toISOString(), now), true);
  // Just outside the window, and a normal mid-period upgrade: allowed.
  assert.equal(tooCloseToRenewalForUpgrade(new Date(now + MIN_HOURS_BEFORE_PERIOD_END_FOR_UPGRADE * HOUR).toISOString(), now), false);
  assert.equal(tooCloseToRenewalForUpgrade(new Date(now + 15 * 24 * HOUR).toISOString(), now), false, "15 days left: a normal mid-period upgrade");
  // No subscription period on record, or one that already ended (should be caught elsewhere, but this
  // function itself must not block it): never refuses.
  assert.equal(tooCloseToRenewalForUpgrade(null, now), false);
  assert.equal(tooCloseToRenewalForUpgrade(new Date(now - HOUR).toISOString(), now), false, "already past period end");
});
