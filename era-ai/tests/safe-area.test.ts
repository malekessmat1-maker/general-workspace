import assert from "node:assert/strict";
import { test } from "node:test";
import { PLATFORM_SAFE_AREAS, SAFE_AREAS, safeAreaFor } from "../src/lib/render/spec.ts";

test("vertical output keeps clear of each platform's buttons; other shapes keep their margins", () => {
  assert.deepEqual(safeAreaFor("9:16", "make it punchy"), PLATFORM_SAFE_AREAS.tiktok);
  assert.deepEqual(safeAreaFor("9:16", "for Instagram Reels"), PLATFORM_SAFE_AREAS.reels);
  assert.deepEqual(safeAreaFor("9:16", "a YouTube Shorts cut"), PLATFORM_SAFE_AREAS.shorts);
  assert.deepEqual(safeAreaFor("16:9", "for reels"), SAFE_AREAS["16:9"]);
  assert.ok(PLATFORM_SAFE_AREAS.tiktok.right > SAFE_AREAS["9:16"].right);
});
