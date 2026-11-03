// @vitest-environment node
// (reads the fixture files from disk)
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { exportJWK, exportPKCS8, generateKeyPair } from "jose";
import { beforeAll, describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import type { TableNames } from "./_generated/dataModel";
import { ORDER, SELF_REFERENCING } from "./migrate/import";
import { isBcrypt } from "./auth";
import schema from "./schema";
import { rpc, setup, type T } from "./test.helpers";

const FIXTURES = join(__dirname, "migrate", "fixtures");
const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const J1 = "aaaaaaaa-0000-4000-8000-000000000001";
const J2 = "aaaaaaaa-0000-4000-8000-000000000002";

beforeAll(async () => {
  const keys = await generateKeyPair("RS256", { extractable: true });
  process.env.JWT_PRIVATE_KEY = (await exportPKCS8(keys.privateKey)).trimEnd().replace(/\n/g, " ");
  process.env.JWKS = JSON.stringify({ keys: [{ use: "sig", ...(await exportJWK(keys.publicKey)) }] });
  process.env.CONVEX_SITE_URL = "https://test.convex.site";
});

/** What run.script.mjs does, through the internal mutation (same batches, same order, self references twice). */
async function importAll(t: T) {
  const out: Record<string, Record<string, number>> = {};
  for (const source of ORDER) {
    const file = join(FIXTURES, `${source}.jsonl`);
    if (!existsSync(file)) continue;
    const rows = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    for (let pass = 0; pass < (SELF_REFERENCING.includes(source) ? 2 : 1); pass++) {
      out[`${source}#${pass}`] = await t.mutation(internal.migrate.import.importRows, { source, rows });
    }
  }
  return out;
}
async function tableCounts(t: T) {
  return t.run(async (ctx) => {
    const n: Record<string, number> = {};
    for (const table of Object.keys(schema.tables) as TableNames[]) n[table] = (await ctx.db.query(table).collect()).length;
    return n;
  });
}

describe("Supabase import", () => {
  test("loads every fixture table, maps uuids to Convex ids, and keeps the old ids working at the RPC boundary", async () => {
    const t = setup();
    const first = await importAll(t);
    expect(first["public.claude_jobs#0"]).toEqual({ inserted_pending: 1, inserted: 1 }); // the revision came before its export
    expect(first["public.claude_jobs#1"]).toEqual({ patched: 2 });
    const call = rpc(t);

    const users = await t.run((ctx) => ctx.db.query("users").collect());
    expect(users.map((u) => [u.email, u.legacy_id, u.is_admin, u.unlimited]).sort()).toEqual([
      ["ana@example.test", U1, false, false],
      ["ben@example.test", U2, true, true],
    ]);
    const ana = users.find((u) => u.legacy_id === U1)!;
    expect(ana).toMatchObject({ full_name: "Ana Test", priority: true, stripe_customer_id: "cus_TEST1", epoch_mode: "shadow", epoch_features: ["dub", "voice"], created_at: "2026-10-01T10:00:00.123Z" });
    expect(ana.emailVerificationTime).toBe(Date.parse("2026-10-01T10:00:00.123Z"));

    // the wallet, the history and the jobs, through the old ids
    expect(await call("server_claude_wallet", { p_user_id: U1 })).toMatchObject({ balance_tenths: 85, plan_tenths: 75 });
    const history = await call<{ entry: string; job_id: string | null; epoch_job_id: string | null }[]>("server_claude_history", { p_user_id: U1 });
    expect(history.map((h) => h.entry)).toEqual(["adjust", "epoch", "charge", "grant"]);
    const exportJob = await call("server_claude_job", { p_job_id: J1, p_user_id: U1 });
    expect(exportJob).toMatchObject({ user_id: U1, est_cost_usd: 0.123456, cost_usd: 0.1, transcript_language: "en", preview_times: [1.5, 3], status: "succeeded" });
    expect(history.find((h) => h.entry === "charge")?.job_id).toBe(exportJob.id);
    const revision = await call("server_claude_job", { p_job_id: J2 });
    expect(revision.parent_job_id).toBe(exportJob.id);
    expect(await call("server_claude_thread", { p_user_id: U1, p_export_id: J1 })).toHaveLength(2);
    expect((await call("server_claude_job_transcript", { p_job_id: J1, p_user_id: U1 })).text).toBe("hello");
    expect((await call("server_claude_render_for_job", { p_plan_job_id: J1, p_user_id: U1 })).output_key).toBe(`results/${U1}/renders/13131313-0000-4000-8000-000000000001-1.mp4`);
    expect((await call("server_epoch_run", { p_job_id: J1 })).critique_score).toBe(7.5);
    expect((await call("server_epoch_gen_list", { p_user_id: U1, p_source_job_id: J1 }))[0]).toMatchObject({ kind: "dub", epoch_job_id: "ep_job_1", user_id: U1 });
    const october = await t.run((ctx) => ctx.db.query("claude_spend_months").withIndex("by_month", (q) => q.eq("month", "2026-10-01")).unique());
    expect(october?.month_spend_micro).toBe(12_345_678); // numeric(14,6) USD → exact micro-dollars
    expect(await call("server_api_entitled", { p_user_id: U1 })).toBe(true);
    expect((await call("server_list_projects_live", { p_user_id: U1, p_limit: 10 }))[0].ref).toBe("ERA-AAA111");

    // the billing ledger re-derives every balance after the import
    expect(await call("server_billing_check_invariants")).toEqual([]);
    const summary = await call("server_billing_summary", { p_user_id: U1 });
    expect(summary.generation).toEqual({ remaining: 95, reserved: 10, available: 85, shortfall: 0 });
    expect(summary.subscription).toMatchObject({ plan_id: "take", status: "active", ref: "sub_TEST1" });
    expect(summary.operations[0]).toMatchObject({ state: "running", project_ref: "ERA-AAA111" });
    expect((await call("server_billing_kashier_checkout", { p_order_id: "era-s-abcdefgh12" })).user_id).toBe(U2);
    expect(await call("server_billing_status")).toMatchObject({ submissions_blocked: true });
  });

  test("running it again changes nothing (idempotent); a re-hashed password is not put back", async () => {
    const t = setup();
    await importAll(t);
    const before = await tableCounts(t);
    // Ana signs in with her Supabase password: it verifies against bcrypt and is re-hashed
    const signedIn = await t.action(api.auth.signIn, { provider: "password", params: { email: "ana@example.test", password: "correct horse 1", flow: "signIn" } });
    expect(signedIn.tokens?.token).toBeTruthy();
    const secret = () => t.run(async (ctx) => (await ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", "ana@example.test")).unique())!.secret!);
    expect(isBcrypt(await secret())).toBe(false);
    const second = await importAll(t);
    expect(Object.values(second).every((c) => !("inserted" in c) && !("inserted_pending" in c))).toBe(true);
    const after = await tableCounts(t);
    expect({ ...after, authSessions: 0, authRefreshTokens: 0 }).toEqual({ ...before, authSessions: 0, authRefreshTokens: 0 });
    expect(isBcrypt(await secret())).toBe(false);
    expect(await rpc(t)("server_billing_check_invariants")).toEqual([]);
    // Ben never confirmed his email: he can't sign in until he does (as in Supabase), and his password is still the old one
    await expect(t.action(api.auth.signIn, { provider: "password", params: { email: "ben@example.test", password: "wrong", flow: "signIn" } })).rejects.toThrow();
  });

  test("a row whose parent table wasn't imported is refused, naming the problem", async () => {
    const t = setup();
    await expect(t.mutation(internal.migrate.import.importRows, { source: "public.claude_wallets", rows: [{ user_id: "99999999-9999-4999-8999-999999999999", balance_tenths: 1, plan_tenths: 0, updated_at: "2026-10-01T00:00:00Z" }] }))
      .rejects.toThrow(/has no imported users row/);
    await expect(t.mutation(internal.migrate.import.importRows, { source: "public.nope", rows: [{}] })).rejects.toThrow(/no import mapping/);
    // the token-gated entry is closed while ERA_MIGRATION_TOKEN is unset
    await expect(t.mutation(api.migrate.import.importRowsWithToken, { source: "private.admin_emails", rows: [], token: "x".repeat(30) })).rejects.toThrow(/forbidden/);
  });
});
