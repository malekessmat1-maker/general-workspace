import { describe, expect, test } from "vitest";
import { ceiling, fund, idOf, job, newUser, rpc, setup } from "./test.helpers";

describe("deleting a chat or an account", () => {
  test("a chat's prompts, plans and transcripts go; the rows stay as shells; it is no longer listed", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 20);
    const ex = (await call("server_claude_start_job", job(user))).job;
    expect(await call("server_claude_chat_remove", { p_user_id: user, p_export_id: ex.id })).toEqual({ ok: false, code: "in_progress" });
    await call("server_claude_finish_job", { p_job_id: ex.id, p_ok: true, p_cost_usd: 0.01 });
    const rev = (await call("server_claude_start_job", job(user, { p_job_type: "revision", p_parent_job_id: ex.id }))).job;
    await call("server_claude_finish_job", { p_job_id: rev.id, p_ok: true, p_cost_usd: 0.01 });
    const other = await newUser(t);
    expect(await call("server_claude_chat_remove", { p_user_id: other, p_export_id: ex.id })).toEqual({ ok: false, code: "not_found" });
    expect(await call("server_claude_chat_remove", { p_user_id: user, p_export_id: ex.id })).toEqual({ ok: true, keys: [] });
    expect(await call("server_claude_job", { p_job_id: ex.id, p_user_id: user })).toBeNull();
    expect(await call("server_claude_thread", { p_user_id: user, p_export_id: ex.id })).toBeNull();
    expect(await call("server_claude_chats", { p_user_id: user })).toEqual([]);
    const rows = await t.run((ctx) => ctx.db.query("claude_jobs").collect());
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r).toMatchObject({ input: { removed: true }, output: null });
    expect(await call("server_claude_chat_remove", { p_user_id: user, p_export_id: ex.id })).toEqual({ ok: false, code: "not_found" });
  });

  test("an account: refused while subscribed; then sign-ins, sessions, name and email go", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t, { email: "gone@example.test" });
    const id = await idOf(t, user);
    await ceiling(t, 100);
    await fund(t, user, 20);
    const ex = (await call("server_claude_start_job", job(user))).job;
    await call("server_claude_finish_job", { p_job_id: ex.id, p_ok: true, p_cost_usd: 0.01 });
    const now = new Date().toISOString();
    const sub = await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", { userId: id, provider: "password", providerAccountId: "gone@example.test", secret: "x" });
      const s = await ctx.db.insert("authSessions", { userId: id, expirationTime: Date.now() + 1e6 });
      await ctx.db.insert("authRefreshTokens", { sessionId: s, expirationTime: Date.now() + 1e6 });
      return ctx.db.insert("billing_subscriptions", {
        provider: "stripe", provider_subscription_id: "sub_1", user_id: id, customer_ref: null, price_ref: null, plan_id: null, status: "active",
        current_period_end: null, cancel_at_period_end: false, ended_at: null, payment_method_status: "present", payment_method_updated_at: null,
        last_payment_failed_at: null, provider_updated_at: now, created_at: now, updated_at: now, legacy_id: null,
      });
    });
    expect(await call("server_account_remove", { p_user_id: user })).toEqual({ ok: false, code: "subscription_active" });
    await t.run((ctx) => ctx.db.patch("billing_subscriptions", sub, { status: "canceled", ended_at: now }));
    expect(await call("server_account_remove", { p_user_id: user })).toMatchObject({ ok: true });
    const left = await t.run(async (ctx) => ({
      user: await ctx.db.get("users", id),
      accounts: await ctx.db.query("authAccounts").collect(),
      sessions: await ctx.db.query("authSessions").collect(),
      tokens: await ctx.db.query("authRefreshTokens").collect(),
      jobs: await ctx.db.query("claude_jobs").collect(),
    }));
    expect(left.user?.email).toBeUndefined();
    expect(left.user?.deleted_at).toBeTruthy();
    expect([left.accounts, left.sessions, left.tokens]).toEqual([[], [], []]);
    expect(left.jobs[0]).toMatchObject({ input: { removed: true } });
    expect(await call("server_account_remove", { p_user_id: user })).toEqual({ ok: false, code: "not_found" });
  });
});
