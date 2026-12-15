import { test } from "node:test";
import assert from "node:assert/strict";
import { isRtl, safeZoneFractions, zoneFor } from "../src/lib/engines/safezones.ts";

test("safezones: the brief picks the platform and the ad profile", () => {
  assert.equal(zoneFor("9:16", "a tiktok about coffee"), "tiktok_organic");
  assert.equal(zoneFor("9:16", "Instagram reels ad for our shoes"), "reels_ad");
  assert.equal(zoneFor("9:16", "youtube shorts"), "shorts_organic");
  assert.equal(zoneFor("9:16", "a sponsored post"), "universal_paid_9x16");
  assert.equal(zoneFor("9:16", "إعلان لمطعم"), "universal_paid_9x16");
  assert.equal(zoneFor("9:16", null), "universal_organic_9x16");
  assert.equal(zoneFor("16:9", "tiktok"), "title_safe_16x9");
});

test("safezones: measured margins as fractions, caption floor, never tighter than Era's own", () => {
  const s = safeZoneFractions({ aspect: "9:16", width: 1080, height: 1920, prompt: "tiktok" });
  assert.deepEqual(s, { top: 0.0677, bottom: 0.2083, left: 0.0407, right: 0.1296 }); // 130/1920, floor 400/1920, 44/1080, 140/1080
  const floor = { top: 0.12, bottom: 0.2, left: 0.06, right: 0.14 };
  const f = safeZoneFractions({ aspect: "9:16", width: 1080, height: 1920, prompt: "tiktok", floor });
  assert.deepEqual(f, { top: 0.12, bottom: 0.2083, left: 0.06, right: 0.14 });
  // Same fractions at 720p: margins scale with the frame.
  assert.deepEqual(safeZoneFractions({ aspect: "9:16", width: 720, height: 1280, prompt: "tiktok" }), s);
  const ad = safeZoneFractions({ aspect: "9:16", width: 1080, height: 1920, prompt: "tiktok ad" });
  assert.ok(ad.bottom > 0.34 && ad.right >= 300 / 1080 - 1e-4, "the ad keeps clear of the button column and the caption floor at 1248");
});

test("safezones: Arabic mirrors the action column to the left", () => {
  assert.equal(isRtl("ar"), true);
  assert.equal(isRtl("en"), false);
  const floor = { top: 0.12, bottom: 0.2, left: 0.06, right: 0.14 };
  const ar = safeZoneFractions({ aspect: "9:16", width: 1080, height: 1920, prompt: "tiktok", language: "ar", floor });
  assert.equal(ar.left, 0.14);
  assert.equal(ar.right, 0.06);
});
