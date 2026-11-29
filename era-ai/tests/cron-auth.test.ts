import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { convexAuthorized, cronAuthorized } from "../src/lib/cron-auth.ts";

const ENV_KEYS = ["CRON_SECRET", "ERA_SERVER_TOKEN"] as const;
const saved: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

const req = (auth?: string) => new Request("https://era.example/api/x", { headers: auth ? { authorization: auth } : {} });

test("cronAuthorized: fails closed when CRON_SECRET is unset; exact bearer match otherwise", () => {
  delete process.env.CRON_SECRET;
  assert.equal(cronAuthorized(req("Bearer anything")), false);
  process.env.CRON_SECRET = "cron-secret-0123456789";
  assert.equal(cronAuthorized(req("Bearer cron-secret-0123456789")), true);
  assert.equal(cronAuthorized(req("Bearer wrong")), false);
  assert.equal(cronAuthorized(req()), false);
});

test("convexAuthorized: regression for part-C C-5 — /api/social/due now needs Bearer $ERA_SERVER_TOKEN", () => {
  delete process.env.ERA_SERVER_TOKEN;
  assert.equal(convexAuthorized(req("Bearer anything")), false, "fails closed when unset");
  process.env.ERA_SERVER_TOKEN = "era-server-token-0123456789abcdef";
  assert.equal(convexAuthorized(req("Bearer era-server-token-0123456789abcdef")), true);
  assert.equal(convexAuthorized(req("Bearer wrong-token")), false, "an unauthenticated caller is refused");
  assert.equal(convexAuthorized(req()), false, "no header at all is refused");
  process.env.ERA_SERVER_TOKEN = "short"; // below the 16-char floor
  assert.equal(convexAuthorized(req("Bearer short")), false, "a too-short token never authorizes");
});
