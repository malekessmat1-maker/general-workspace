import { test } from "node:test";
import assert from "node:assert/strict";
import { captionAnimations, captionStyles } from "../src/content/captions.ts";

test("at least 14 caption animations, each with its own production spec", () => {
  assert.ok(captionAnimations.length >= 14, `${captionAnimations.length}`);
  assert.equal(new Set(captionAnimations.map((a) => a.id)).size, captionAnimations.length);
  assert.equal(new Set(captionAnimations.map((a) => a.name)).size, captionAnimations.length);
  assert.equal(new Set(captionAnimations.map((a) => a.timing)).size, captionAnimations.length);
});

test("caption styles are unique", () => {
  assert.equal(new Set(captionStyles.map((s) => s.id)).size, captionStyles.length);
});
