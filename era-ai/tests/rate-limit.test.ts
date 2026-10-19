import { test } from "node:test";
import assert from "node:assert/strict";
import { rateLimit } from "../src/lib/rate-limit.ts";

test("allows up to the limit, then blocks", () => {
  const key = `t-${Math.random()}`;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit(key, 3, 60_000).ok, true);
  const blocked = rateLimit(key, 3, 60_000);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfter > 0);
});
