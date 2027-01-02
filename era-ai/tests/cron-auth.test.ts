import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cronAuthorized } from "../src/lib/cron-auth.ts";

const req = (auth?: string) => new Request("https://era.test/api/social/due", { method: "POST", headers: auth ? { authorization: auth } : {} });

test("cron routes need the exact bearer secret", () => {
  const before = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal(cronAuthorized(req("Bearer ")), false, "no secret configured means nobody is authorised");
    process.env.CRON_SECRET = "s3cret-value";
    assert.equal(cronAuthorized(req()), false);
    assert.equal(cronAuthorized(req("Bearer wrong")), false);
    assert.equal(cronAuthorized(req("Bearer s3cret-valuex")), false);
    assert.equal(cronAuthorized(req("Bearer s3cret-value")), true);
  } finally {
    if (before === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = before;
  }
});

test("social due route is cron-gated and Convex sends the secret (SEC-03 L2)", () => {
  const route = readFileSync(new URL("../src/app/api/social/due/route.ts", import.meta.url), "utf8");
  assert.match(route, /if \(!cronAuthorized\(req\)\) return NextResponse\.json\(\{ error: "Not found" \}, \{ status: 404 \}\);/);
  const tick = readFileSync(new URL("../convex/socialDue.ts", import.meta.url), "utf8");
  assert.match(tick, /authorization: `Bearer \$\{secret\}`/);
});
