import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, rateLimit } from "../src/lib/rate-limit.ts";

test("allows up to the limit, then blocks", () => {
  const key = `t-${Math.random()}`;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit(key, 3, 60_000).ok, true);
  const blocked = rateLimit(key, 3, 60_000);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfter > 0);
});

test("the address in front of the site comes first", () => {
  const from = (headers: Record<string, string>) => clientIp(new Request("https://era.example/", { headers }));
  assert.equal(from({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4, 203.0.113.7" }), "203.0.113.7");
  assert.equal(from({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" }), "198.51.100.2");
  assert.equal(from({}), "unknown");
});
