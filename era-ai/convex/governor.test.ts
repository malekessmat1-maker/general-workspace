import { afterEach, describe, expect, test, vi } from "vitest";
import { ceiling, EST, fund, job, newUser, OPUS, rpc, setup, SONNET, type T } from "./test.helpers";

afterEach(() => {
  vi.useRealTimers();
});

/** Spends `usd` of the month (a finished job), for setting the governor up. */
async function spend(t: T, usd: number) {
  const call = rpc(t);
  const user = await newUser(t);
  await fund(t, user, 15);
  const r = await call("server_claude_start_job", job(user, { p_est: EST(usd) }));
  expect(r.ok).toBe(true);
  await call("server_claude_finish_job", { p_job_id: r.job.id, p_ok: true, p_cost_usd: usd });
}

describe("spend governor", () => {
  test("with no ceiling set every call is refused", async () => {
    const t = setup();
    const user = await newUser(t);
    await fund(t, user, 50);
    expect(await rpc(t)("server_claude_start_job", job(user))).toMatchObject({ ok: false, code: "high_demand", reason: "ceiling_not_set" });
  });

  test("a call that would pass the ceiling is refused; at 100% the mode is stopped", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-01T12:00:00Z")); // 30 days left: the daily cap is 1.5/30 of what is left
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 10);
    const user = await newUser(t);
    await fund(t, user, 50);
    // daily cap = 10 / 30 * 1.5 = 0.5 USD today
    expect((await call("server_claude_governor")).daily_cap_usd).toBe(0.5);
    expect(await call("server_claude_start_job", job(user, { p_est: EST(0.6) }))).toMatchObject({ ok: false, code: "high_demand", reason: "daily_cap" });
    const ok = await call("server_claude_start_job", job(user, { p_est: EST(0.5) }));
    expect(ok.ok).toBe(true);
    // today's reservations count: another 0.01 doesn't fit
    expect(await call("server_claude_start_job", job(user, { p_est: EST(0.01) }))).toMatchObject({ code: "high_demand", reason: "daily_cap" });
    await call("server_claude_finish_job", { p_job_id: ok.job.id, p_ok: true, p_cost_usd: 0.5 });
    // next day, with the whole month's ceiling nearly used
    vi.setSystemTime(new Date("2026-11-02T12:00:00Z"));
    const g = await call("server_claude_governor");
    expect(g.days_remaining).toBe(29);
    expect(g.daily_cap_usd).toBe(Math.round(((10 - 0.5) / 29) * 1.5 * 1e6) / 1e6);
    await call("server_claude_admin_set_ceiling", { p_value: 0.5, p_actor: "ops" });
    expect((await call("server_claude_governor")).mode).toBe("stopped");
    expect(await call("server_claude_start_job", job(user))).toMatchObject({ ok: false, code: "high_demand", reason: "ceiling_reached" });
  });

  test("low-balance mode (70%): top-model jobs queue, or move down a tier when allowed; queued jobs start once back to normal", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-01T12:00:00Z"));
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 1000);
    await spend(t, 0.05); // yesterday, so today's cap is about what is left of the month
    vi.setSystemTime(new Date("2026-11-02T12:00:00Z"));
    await call("server_claude_admin_set_ceiling", { p_value: 0.07, p_actor: "ops" }); // 0.05 / 0.07 ≈ 71%
    expect((await call("server_claude_governor")).mode).toBe("low_balance");
    const user = await newUser(t);
    await fund(t, user, 40);
    const queued = await call("server_claude_start_job", job(user, { p_model: OPUS, p_kind: "full_motion", p_est: EST(0.001) }));
    expect(queued.job).toMatchObject({ status: "queued", queued_reason: "low_balance", low_balance: true, credits_tenths: 15 });
    expect((await call("server_claude_governor")).reserved_usd).toBe(0); // queued jobs reserve nothing yet
    const down = await call("server_claude_start_job", job(user, { p_model: OPUS, p_kind: "full_motion", p_est: EST(0.001), p_allow_downgrade: true }));
    expect(down.job).toMatchObject({ status: "running", model: SONNET, routed_model: OPUS, credits_tenths: 10 });
    expect(await call("server_claude_claim_queued", { p_limit: 5 })).toEqual([]); // still low balance
    await call("server_claude_admin_set_ceiling", { p_value: 1000, p_actor: "ops" });
    const started = await call<{ id: string; status: string }[]>("server_claude_claim_queued", { p_limit: 5 });
    expect(started.map((j) => j.id)).toEqual([queued.job.id]);
    expect(started[0].status).toBe("running");
    const gov = await call("server_claude_governor");
    expect(gov.reserved_usd).toBeCloseTo(0.002, 6);
  });

  test("an operator can cancel a queued job, which refunds it", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 1000);
    await spend(t, 0.8);
    await call("server_claude_admin_set_ceiling", { p_value: 1, p_actor: "ops" });
    const user = await newUser(t);
    await fund(t, user, 15);
    const q = await call("server_claude_start_job", job(user, { p_model: OPUS, p_kind: "hybrid", p_est: EST(0.01) }));
    expect(q.job.status).toBe("queued");
    await expect(call("server_claude_admin_cancel_job", { p_job_id: q.job.id, p_actor: "ops", p_reason: "x" })).rejects.toThrow(/a reason is required/);
    const c = await call("server_claude_admin_cancel_job", { p_job_id: q.job.id, p_actor: "ops", p_reason: "customer asked" });
    expect(c.job).toMatchObject({ status: "cancelled", refunded: true });
    expect((await call("server_claude_wallet", { p_user_id: user })).balance_tenths).toBe(15);
  });

  test("bring-your-own-key jobs skip the governor but need a plan with BYOK and a saved key", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    expect(await call("server_claude_start_job", job(user, { p_byok: true }))).toMatchObject({ ok: false, code: "byok_unavailable" });
    expect(await call("server_claude_byok_save", { p_user_id: user, p_ciphertext: "x".repeat(60), p_hint: "ab12" })).toMatchObject({ ok: false, code: "plan_required" });
    await call("server_claude_grant_plan", { p_user_id: user, p_plan: "sequence", p_payment_ref: "in_byok", p_actor: "system:billing" });
    expect(await call("server_claude_byok_save", { p_user_id: user, p_ciphertext: "x".repeat(60), p_hint: "ab12" })).toEqual({ ok: true, hint: "ab12" });
    // no ceiling set at all, yet the BYOK job runs, free
    const r = await call("server_claude_start_job", job(user, { p_byok: true }));
    expect(r.job).toMatchObject({ status: "running", byok: true, credits_tenths: 0 });
    expect((await call("server_claude_byok_get", { p_user_id: user })).usable).toBe(true);
  });
});

describe("daily export limits", () => {
  test("by plan: no plan 3 a day; failed and cancelled exports don't count; BYOK exports don't count", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 1000);
    const user = await newUser(t);
    await fund(t, user, 200);
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await call("server_claude_start_job", job(user))).job.id);
    expect(await call("server_claude_start_job", job(user))).toMatchObject({ ok: false, code: "daily_export_limit", limit: 3 });
    await call("server_claude_finish_job", { p_job_id: ids[0], p_ok: false, p_cost_usd: 0 });
    expect((await call("server_claude_start_job", job(user))).ok).toBe(true);
    expect((await call("server_claude_wallet", { p_user_id: user })).exports_today).toBe(3);
    // Scene allows 5
    await call("server_claude_grant_plan", { p_user_id: user, p_plan: "scene", p_payment_ref: "in_scene", p_actor: "system:billing" });
    const w = await call("server_claude_wallet", { p_user_id: user });
    expect(w).toMatchObject({ plan: "scene", export_limit: 5 });
    expect((await call("server_claude_start_job", job(user))).ok).toBe(true);
    expect((await call("server_claude_start_job", job(user))).ok).toBe(true);
    expect(await call("server_claude_start_job", job(user))).toMatchObject({ code: "daily_export_limit", limit: 5 });
  });

  test("the limit resets at midnight UTC", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-10T23:59:00Z"));
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 1000);
    const user = await newUser(t);
    await fund(t, user, 100);
    for (let i = 0; i < 3; i++) expect((await call("server_claude_start_job", job(user))).ok).toBe(true);
    expect((await call("server_claude_start_job", job(user))).code).toBe("daily_export_limit");
    vi.setSystemTime(new Date("2026-11-11T00:00:01Z"));
    expect((await call("server_claude_start_job", job(user))).ok).toBe(true);
  });

  test("a past-due plan payment blocks new jobs and studio projects, but a retried request still finds its job", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 1000);
    const user = await newUser(t);
    await fund(t, user, 100);
    const first = await call("server_claude_start_job", job(user, { p_client_request_id: "req_before_block" }));
    await call("server_billing_upsert_subscription", {
      p_provider: "stripe", p_subscription_ref: "sub_PASTDUE", p_user_id: user, p_customer_ref: "cus_X", p_price_ref: "price_take", p_plan_id: "take", p_status: "past_due",
      p_current_period_end: null, p_cancel_at_period_end: false, p_ended_at: null, p_payment_method_status: "present", p_provider_updated_at: new Date().toISOString(),
    });
    expect(await call("server_claude_start_job", job(user))).toMatchObject({ ok: false, code: "payment_past_due" });
    expect((await call("server_claude_start_job", job(user, { p_client_request_id: "req_before_block" }))).job.id).toBe(first.job.id);
    expect(await call("server_create_project", { p_user_id: user, p_ref: "ERA-BLOCK1", p_mode: "edit", p_title: "T", p_prompt: "P", p_aspect: "9:16", p_duration: 30, p_credits: 10 }))
      .toEqual({ ok: false, error: "payment_past_due" });
    expect((await call("server_claude_wallet", { p_user_id: user })).payment_blocked).toBe(true);
  });
});
