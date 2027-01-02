import { describe, expect, test } from "vitest";
import { internal } from "./_generated/api";
import { RPCS } from "./gateway";
import { ceiling, fund, idOf, job, newUser, rpc, setup, type T } from "./test.helpers";

const ADDRESS = "owner@example.test";

/** An account with a confirmed address that the ownership records name; no admin flag, so nothing here can come from it. */
async function makeOwner(t: T, o: { confirmed?: boolean; named?: boolean } = {}) {
  const user = await newUser(t, { email: ADDRESS });
  const id = await idOf(t, user);
  await t.run(async (ctx) => {
    if (o.confirmed !== false) await ctx.db.patch("users", id, { emailVerificationTime: Date.now() });
    if (o.named !== false) await ctx.db.insert("admin_emails", { email: ADDRESS });
  });
  return { user, id };
}
const grant = (t: T, email = ADDRESS) => t.mutation(internal.entitlements.grantOwner, { email });
const check = (t: T, email = ADDRESS) => t.query(internal.entitlements.checkOwner, { email });
const project = (user: string, ref: string) => ({ p_user_id: user, p_ref: ref, p_mode: "edit", p_title: "T", p_prompt: "P", p_aspect: "9:16", p_duration: 30, p_credits: 10 });
const speech = (user: string, key: string) => ({ p_user_id: user, p_kind: "speech", p_credits: 20, p_params: {}, p_client_request_id: key });
const wallet = (t: T, user: string) => rpc(t)("server_claude_wallet", { p_user_id: user });
const account = async (t: T, user: string) => {
  const id = await idOf(t, user);
  return t.run((ctx) => ctx.db.get(id));
};

describe("who gets it", () => {
  test("one confirmed account that the ownership records name; again changes nothing; it makes nobody an admin", async () => {
    const t = setup();
    const { user, id } = await makeOwner(t);
    const before = await account(t, user);
    expect(await grant(t)).toEqual({ ok: true, already: false, user_id: id });
    expect(await grant(t)).toEqual({ ok: true, already: true, user_id: id });
    expect(await check(t)).toEqual({ ok: true, user_id: id, unlimited: true, holders: 1, paid_balance_tenths: 0 });
    expect(await account(t, user)).toEqual(before);
    expect(JSON.stringify(await t.run((ctx) => ctx.db.query("account_entitlements").collect()))).not.toContain("@");
  });

  test("an unknown, unconfirmed, unnamed, doubled, aliased or foreign address gets nothing", async () => {
    let t = setup();
    expect(await grant(t)).toEqual({ ok: false, error: "no_account" });
    await makeOwner(t, { confirmed: false });
    expect(await grant(t)).toEqual({ ok: false, error: "address_not_confirmed" });
    t = setup();
    await makeOwner(t, { named: false });
    expect(await grant(t)).toEqual({ ok: false, error: "not_in_ownership_records" });
    t = setup();
    await makeOwner(t);
    for (const other of ["owner+a@example.test", "OWNER@example.test", "owner@other.test", "@example.test", " owner@example.test"]) expect(await grant(t, other)).toEqual({ ok: false, error: "no_account" });
    await newUser(t, { email: ADDRESS });
    expect(await grant(t)).toEqual({ ok: false, error: "more_than_one_account" });
    expect(await t.run((ctx) => ctx.db.query("account_entitlements").collect())).toEqual([]);
  });

  test("a later account with the same address does not have it, and cannot be given it beside the first", async () => {
    const t = setup();
    const { user, id } = await makeOwner(t);
    await grant(t);
    await t.run((ctx) => ctx.db.patch("users", id, { deleted_at: new Date().toISOString(), email: undefined, emailVerificationTime: undefined }));
    expect((await wallet(t, user)).unlimited).toBe(false);
    const again = await newUser(t, { email: ADDRESS });
    await t.run(async (ctx) => ctx.db.patch("users", (await ctx.db.query("users").withIndex("by_legacy_id", (q) => q.eq("legacy_id", again)).unique())!._id, { emailVerificationTime: Date.now() }));
    expect((await wallet(t, again)).unlimited).toBe(false);
    expect(await grant(t)).toEqual({ ok: false, error: "another_account_holds_it" });
    expect(await rpc(t)("server_create_project", project(again, "ERA-AGAIN1"))).toMatchObject({ ok: false, error: "insufficient_credits" });
  });

  test("the website cannot reach it", () => {
    expect(Object.keys(RPCS).filter((k) => /entitle.*(grant|owner)|grant.*owner/i.test(k))).toEqual([]);
  });

  test("taken back, the account pays again", async () => {
    const t = setup();
    const { user } = await makeOwner(t);
    await grant(t);
    expect(await t.mutation(internal.entitlements.revokeOwner, {})).toEqual({ revoked: 1 });
    expect(await rpc(t)("server_create_project", project(user, "ERA-BACK01"))).toMatchObject({ ok: false, error: "insufficient_credits" });
  });
});

describe("what it does", () => {
  test("with nothing in the wallet every kind of work starts, no balance or ledger moves, and its price is noted apart", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 100);
    const { user } = await makeOwner(t);
    const other = await newUser(t);
    await grant(t);
    for (const [who, free] of [[user, true], [other, false]] as const) {
      expect((await call("server_claude_start_job", job(who))).ok).toBe(free);
      expect((await call("server_create_project", project(who, free ? "ERA-FREE01" : "ERA-PAYS01"))).ok).toBe(free);
      expect((await call("server_epoch_gen_start", speech(who, "speech-0001"))).ok).toBe(free);
    }
    expect(await wallet(t, user)).toMatchObject({ balance_tenths: 0, unlimited: true });
    expect(await wallet(t, other)).toMatchObject({ balance_tenths: 0, unlimited: false });
    const noted = await t.run((ctx) => ctx.db.query("entitlement_usage").collect());
    expect(noted.map((n) => [n.feature, n.credits_tenths])).toEqual([["export", 10], ["project", 10], ["speech", 20]]);
    expect(await t.run((ctx) => ctx.db.query("claude_credit_ledger").collect())).toEqual([]);
  });

  test("a paid balance stays as it is; another customer pays as always, and a failed job gives back once", async () => {
    const t = setup();
    const call = rpc(t);
    const { user } = await makeOwner(t);
    const other = await newUser(t);
    await fund(t, user, 70);
    await fund(t, other, 70);
    await grant(t);
    for (const [who, after] of [[user, 70], [other, 50]] as const) {
      const first = await call("server_epoch_gen_start", speech(who, "speech-0002"));
      expect(await call("server_epoch_gen_start", speech(who, "speech-0002"))).toMatchObject({ ok: true, duplicate: true });
      expect((await wallet(t, who)).balance_tenths).toBe(after);
      for (let i = 0; i < 2; i++) await call("server_epoch_gen_finish", { p_id: first.job.id, p_status: "failed", p_error: "x", p_result: null });
      expect((await wallet(t, who)).balance_tenths).toBe(70);
    }
    expect((await t.run((ctx) => ctx.db.query("entitlement_usage").collect())).length).toBe(1);
  });

  test("a plan bought, and its payment taken back, move the balance as for anybody and leave the entitlement alone", async () => {
    const t = setup();
    const call = rpc(t);
    const { user } = await makeOwner(t);
    await grant(t);
    const plan = await call("server_claude_grant_plan", { p_user_id: user, p_plan: "scene", p_payment_ref: "pay_owner_1", p_actor: "test" });
    expect(plan).toBeTruthy();
    const bought = await wallet(t, user);
    expect(bought).toMatchObject({ unlimited: true, plan: "scene" });
    expect(bought.balance_tenths).toBeGreaterThan(0);
    expect(await call("server_create_project", project(user, "ERA-PLAN01"))).toMatchObject({ ok: true, charged_tenths: 0 });
    expect((await wallet(t, user)).balance_tenths).toBe(bought.balance_tenths);
    await call("server_claude_revoke_payment", { p_payment_ref: "pay_owner_1", p_actor: "test", p_reason: "test" });
    expect(await wallet(t, user)).toMatchObject({ unlimited: true, balance_tenths: 0 });
    expect(await call("server_create_project", project(user, "ERA-PLAN02"))).toMatchObject({ ok: true, charged_tenths: 0 });
  });

  test("no daily number of exports; the spend ceiling holds for the owner too", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 1000);
    const { user } = await makeOwner(t);
    await grant(t);
    const { export_limit } = await wallet(t, user);
    for (let i = 0; i <= export_limit; i++) expect((await call("server_claude_start_job", job(user, { p_est: { ...job(user).p_est, [job(user).p_model]: 0.001 } }))).ok).toBe(true);
    await ceiling(t, 0.01);
    expect(await call("server_claude_start_job", job(user))).toMatchObject({ ok: false, code: "high_demand" });
  });

  test("a job of the newer ledger sets nothing aside, keeps its usage and its limit, and settles", async () => {
    const t = setup();
    const call = rpc(t);
    await call("server_billing_admin_set_controls", { p_blocked: false, p_reason: "open for testing", p_actor: "ops" });
    const { user } = await makeOwner(t);
    const other = await newUser(t);
    await grant(t);
    const open = (who: string) => call("server_billing_open_operation", {
      p_user_id: who, p_client_request_id: "op-request-1", p_project_ref: null, p_parent_operation_id: null, p_kind: "generate", p_provider: "acme",
      p_cost_control: "provider_cap", p_max_generation: 30, p_max_export: 5, p_request: {}, p_actor: "test",
    });
    expect(await open(other)).toMatchObject({ ok: false, code: "insufficient_allowance" });
    const op = (await open(user)).operation;
    expect(op.reservations).toEqual([]);
    await call("server_billing_begin_submit", { p_operation_id: op.id, p_actor: "test" });
    await call("server_billing_submission_outcome", { p_operation_id: op.id, p_outcome: "accepted", p_provider_job_id: "pj_1", p_actor: "test" });
    const use = (unit: string, n: number) => call("server_billing_record_usage", { p_operation_id: op.id, p_unit: unit, p_mode: "cumulative", p_source: "acme", p_source_ref: "pj_1", p_quantity: n, p_final: true, p_actor: "test" });
    await use("generation", 21);
    await call("server_billing_set_terminal", { p_operation_id: op.id, p_status: "completed", p_result: {}, p_partial: null, p_actor: "test", p_provider_balance: null });
    expect(await call("server_billing_settle", { p_operation_id: op.id, p_actor: "test" })).toMatchObject({ ok: false, code: "missing_usage", unit: "export" });
    await use("export", 2);
    const done = await call("server_billing_settle", { p_operation_id: op.id, p_actor: "test" });
    expect(done).toMatchObject({ ok: true, cap_breach: false, settlement: { generation: { used: 21, excess: 0 }, export: { used: 2, excess: 0 } } });
    expect(await call("server_billing_check_invariants")).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("billing_ledger").collect())).toEqual([]);
  });
});
