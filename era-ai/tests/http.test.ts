import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp } from "../src/lib/client-ip.ts";

/**
 * Regression for part-A finding 2 / part-B finding 4: the rate limiter's bucket key used to be the
 * client-settable `X-Forwarded-For` header, which Cloudflare only *appends* to — the leftmost entry is
 * whatever the client sent. `CF-Connecting-IP` is set by Cloudflare's edge from the real connection and
 * can't be spoofed by the client on this app's deployment target.
 */

const req = (headers: Record<string, string>) => new Request("https://era.example/api/x", { headers });

test("clientIp: cf-connecting-ip is trusted first and can't be overridden by a client-supplied X-Forwarded-For", () => {
  assert.equal(clientIp(req({ "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "6.6.6.6, 203.0.113.9" })), "203.0.113.9");
  // The old bypass: a random XFF per request used to give each request its own rate-limit bucket.
  // With cf-connecting-ip present, that header is now ignored entirely for the IP decision.
  assert.equal(clientIp(req({ "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": String(Math.random()) })), "203.0.113.9");
});

test("clientIp: falls back to X-Forwarded-For / X-Real-IP only when cf-connecting-ip is absent (local dev, non-Cloudflare)", () => {
  assert.equal(clientIp(req({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" })), "198.51.100.1");
  assert.equal(clientIp(req({ "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(clientIp(req({})), "unknown");
});
