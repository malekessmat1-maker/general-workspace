#!/usr/bin/env node
// End-to-end check against a running LOCAL Convex backend (`npx convex dev --local` / anonymous): imports the fixture
// export twice with run.script.mjs, compares row counts, signs in as an imported customer with her Supabase password,
// calls RPCs through the gateway with the old uuids, and sends signed and forged webhooks to the HTTP actions.
//
//   CONVEX_URL=http://127.0.0.1:3210 CONVEX_SITE_URL=http://127.0.0.1:3211 ERA_MIGRATION_TOKEN=… ERA_SERVER_TOKEN=… \
//   STRIPE_WEBHOOK_SECRET=… EPOCH_WEBHOOK_SECRET=… node --experimental-strip-types convex/migrate/e2e.script.mjs
// (the same values must be set on the deployment with `npx convex env set`). Never point this at a real deployment.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { SONNET } from "../../src/lib/claude/models.ts";
import { run } from "./run.script.mjs";

const { CONVEX_URL: url, CONVEX_SITE_URL: site, ERA_MIGRATION_TOKEN: migration, ERA_SERVER_TOKEN: server, STRIPE_WEBHOOK_SECRET: stripe, EPOCH_WEBHOOK_SECRET: epoch } = process.env;
if (!url || !site || !migration || !server || !stripe || !epoch) throw new Error("set CONVEX_URL, CONVEX_SITE_URL, ERA_MIGRATION_TOKEN, ERA_SERVER_TOKEN, STRIPE_WEBHOOK_SECRET, EPOCH_WEBHOOK_SECRET");
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("e2e runs against a local backend only");

const client = new ConvexHttpClient(url);
const dir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const U1 = "11111111-1111-4111-8111-111111111111";
const call = (fn, args = {}) => client.mutation(anyApi.gateway.call, { token: server, fn, args });

async function counts() {
  const out = {};
  for (const table of ["users", "authAccounts", "projects", "orders", "api_keys", "claude_jobs", "claude_transcripts", "claude_credit_ledger", "billing_lots", "billing_ledger", "billing_reservation_lots", "epoch_jobs"]) {
    let n = 0, cursor = null, done = false;
    while (!done) ({ n: n, cursor, done } = await client.mutation(anyApi.migrate.import.countPage, { token: migration, table, cursor }).then((p) => ({ n: n + p.n, cursor: p.cursor, done: p.done })));
    out[table] = n;
  }
  return out;
}

const first = await run({ dir, url, token: migration, client, log: () => {} });
const afterFirst = await counts();
const second = await run({ dir, url, token: migration, client, log: () => {} });
const afterSecond = await counts();
assert.deepEqual(afterSecond, afterFirst, "a second import must not add rows");
assert.ok(Object.keys(second).every((k) => !/inserted/.test(k)), "a second import only patches");
console.log("import: counts", JSON.stringify(afterFirst));
console.log("import: first pass", Object.keys(first).length, "outcomes; second pass", JSON.stringify(Object.keys(second).filter((k) => !/patched$/.test(k))));

// old ids through the gateway
const wallet = await call("server_claude_wallet", { p_user_id: U1 });
assert.equal(wallet.balance_tenths, 85);
assert.deepEqual(await call("server_billing_check_invariants"), []);
console.log("gateway: wallet", wallet.balance_tenths, "tenths, invariants clean");
await assert.rejects(client.mutation(anyApi.gateway.call, { token: "wrong-token-000000000000", fn: "server_claude_wallet", args: { p_user_id: U1 } }), /forbidden/);

// concurrency on the real backend: 6 exports at once with credits for 2 → exactly 2 admitted, the rest refused, nothing lost
const U2 = crypto.randomUUID(); // a fresh customer each run (imported the same way as the fixtures)
await client.mutation(anyApi.migrate.import.importRowsWithToken, { source: "auth.users", token: migration, rows: [{ id: U2, email: `e2e-${U2}@example.test`, created_at: new Date().toISOString() }] });
await call("server_claude_admin_adjust", { p_user_id: U2, p_delta_tenths: 20, p_actor: "e2e", p_reason: "concurrency check" });
const results = await Promise.all(Array.from({ length: 6 }, () => call("server_claude_start_job", {
  p_user_id: U2, p_kind: "caption_only", p_job_type: "export", p_model: SONNET, p_est: { [SONNET]: 0.01 }, p_input: { prompt: "e2e" },
})));
const admitted = results.filter((r) => r.ok);
assert.equal(admitted.length, 2, JSON.stringify(results.map((r) => r.code ?? "ok")));
assert.ok(results.filter((r) => !r.ok).every((r) => r.code === "insufficient_credits"));
assert.equal((await call("server_claude_wallet", { p_user_id: U2 })).balance_tenths, 0);
for (const r of admitted) await call("server_claude_finish_job", { p_job_id: r.job.id, p_ok: false, p_cost_usd: 0 });
assert.equal((await call("server_claude_wallet", { p_user_id: U2 })).balance_tenths, 20);
console.log("concurrency: 6 parallel exports, 2 admitted, 4 refused, refunds restore the balance");

// sign in with the Supabase password (bcrypt), then again (now Scrypt)
const signIn = (password) => client.action(anyApi.auth.signIn, { provider: "password", params: { email: "ana@example.test", password, flow: "signIn" } });
assert.ok((await signIn("correct horse 1")).tokens?.token);
assert.ok((await signIn("correct horse 1")).tokens?.token);
await assert.rejects(signIn("not her password"));
console.log("auth: imported bcrypt password signs in, re-hashed, wrong password refused");

// webhooks over HTTP
const t = Math.floor(Date.now() / 1000);
const body = JSON.stringify({ id: "evt_e2e", type: "checkout.session.completed", data: { object: { id: `cs_e2e_${Date.now()}`, mode: "payment", amount_total: 1500, currency: "usd", payment_status: "paid", client_reference_id: U1, metadata: { product_id: "priority", credits: "0" } } } });
const stripeSig = (secret) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
const post = (path, b, headers) => fetch(`${site}${path}`, { method: "POST", body: b, headers: { "content-type": "application/json", ...headers } });
assert.equal((await post("/stripe/webhook", body, { "stripe-signature": stripeSig("whsec_forged00000000") })).status, 400);
assert.equal((await post("/stripe/webhook", body, { "stripe-signature": stripeSig(stripe) })).status, 200);
assert.equal((await post("/stripe/webhook", body, { "stripe-signature": stripeSig(stripe) })).status, 200);
console.log("webhooks: stripe forged → 400, signed → 200 (twice, recorded once)");
const raw = JSON.stringify({ id: `evt_e2e_epoch_${Date.now()}`, type: "job.succeeded", data: { id: "ep_job_1", result: { url: "x" } } });
const epochSig = (secret) => `t=${t},v1=${createHmac("sha256", Buffer.from(secret, "utf8")).update(`${t}.`).update(raw).digest("hex")}`;
assert.equal((await post("/epoch/webhook", raw, { "epoch-signature": epochSig("whsec_forged000000") })).status, 400);
const ok = await post("/epoch/webhook", raw, { "epoch-signature": epochSig(epoch) });
assert.equal(ok.status, 200);
assert.deepEqual(await ok.json(), { ok: true, duplicate: false, matched: true });
const job = (await call("server_epoch_gen_list", { p_user_id: U1 }))[0];
assert.equal(job.status, "succeeded");
console.log("webhooks: epoch forged → 400, signed → 200 and the imported Epoch job finished");
console.log("e2e: all checks passed");
