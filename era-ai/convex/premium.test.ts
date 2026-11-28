import { describe, expect, test } from "vitest";
import { fund, newUser, rpc, setup, type T } from "./test.helpers";

const wallet = (t: T, user: string) => rpc(t)<{ balance_tenths: number; plan_tenths: number }>("server_claude_wallet", { p_user_id: user });
const history = (t: T, user: string) => rpc(t)<{ entry: string; delta_tenths: number; shot_id?: string }[]>("server_claude_history", { p_user_id: user, p_limit: 20 });

/** A shot request with defaults: Premium, 5 s (120 display credits = 30 tenths), $0.42 estimated, caps $10 / $30. */
const shot = (user: string, o: Record<string, unknown> = {}) => ({
  p_user_id: user, p_tier: "premium", p_model: "test/model", p_prompt: "A paper boat drifting down a rainy street", p_image_key: null, p_aspect: "9:16",
  p_duration_s: 5, p_cost_usd: 0.42, p_daily_cap_usd: 10, p_monthly_cap_usd: 30, p_client_request_id: null, ...o,
});
const done = (id: string, user: string) => ({ p_id: id, p_status: "succeeded", p_result_key: `results/${user}/shots/${id}.mp4`, p_result_bytes: 1234 });

describe("premium shots: charge, dedupe, limits, refund", () => {
  test("a shot charges its tier's price in one transaction with a 'shot' ledger row, priced from the tier and length", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 200);
    const r = await call("server_premium_start", shot(user));
    expect(r.ok).toBe(true);
    expect(r.shot).toMatchObject({ status: "preparing", tier: "premium", credits_tenths: 30, cost_micro: 420000, audio: false, user_id: user, refunded: false });
    expect(r.balance_tenths).toBe(170);
    const u = await call("server_premium_start", shot(user, { p_tier: "ultra", p_duration_s: 8, p_cost_usd: 1.2 }));
    expect(u.shot).toMatchObject({ credits_tenths: 80, audio: false }); // Ultra makes no sound since the Kling 4.0 switch (tiers.ts)
    expect((await wallet(t, user)).balance_tenths).toBe(90);
    const h = await history(t, user);
    expect(h.map((x) => [x.entry, x.delta_tenths])).toEqual([["shot", -80], ["shot", -30], ["adjust", 200]]);
    expect(h[1].shot_id).toBe(r.shot.id);
  });

  test("invalid tier / duration / aspect / prompt are refused before anything is written", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 100);
    await expect(call("server_premium_start", shot(user, { p_tier: "mega" }))).rejects.toThrow(/invalid tier/);
    await expect(call("server_premium_start", shot(user, { p_duration_s: 7 }))).rejects.toThrow(/invalid duration/);
    await expect(call("server_premium_start", shot(user, { p_tier: "ultra", p_duration_s: 8, p_aspect: "1:1" }))).rejects.toThrow(/invalid aspect/);
    await expect(call("server_premium_start", shot(user, { p_prompt: "x".repeat(1501) }))).rejects.toThrow(/invalid prompt/);
    await expect(call("server_premium_start", shot(user, { p_daily_cap_usd: Number.NaN }))).rejects.toThrow(/caps/);
    await expect(call("server_premium_start", shot(user, { p_image_key: "uploads/someone-else/a.jpg" }))).rejects.toThrow(/invalid image/);
    expect((await call("server_premium_start", shot(user, { p_image_key: `uploads/${user}/a.jpg` }))).ok).toBe(true);
    expect((await wallet(t, user)).balance_tenths).toBe(70);
  });

  test("a repeated client_request_id returns the shot it already made and charges once", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 100);
    const a = await call("server_premium_start", shot(user, { p_client_request_id: "shot_req_0001" }));
    const b = await call("server_premium_start", shot(user, { p_client_request_id: "shot_req_0001" }));
    expect(b.duplicate).toBe(true);
    expect(b.shot.id).toBe(a.shot.id);
    expect((await wallet(t, user)).balance_tenths).toBe(70);
  });

  test("not enough credits is refused and nothing is written", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 29);
    expect(await call("server_premium_start", shot(user))).toEqual({ ok: false, error: "insufficient_credits", balance_tenths: 29, required_tenths: 30 });
    expect(await call("server_premium_list", { p_user_id: user })).toEqual([]);
  });

  test("a past-due plan payment blocks new shots", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 100);
    await call("server_billing_upsert_subscription", {
      p_provider: "stripe", p_subscription_ref: "sub_SHOTS", p_user_id: user, p_customer_ref: "cus_S", p_price_ref: "price_seq", p_plan_id: "sequence", p_status: "past_due",
      p_current_period_end: null, p_cancel_at_period_end: false, p_ended_at: null, p_payment_method_status: "present", p_provider_updated_at: new Date().toISOString(),
    });
    expect(await call("server_premium_start", shot(user))).toEqual({ ok: false, error: "payment_past_due" });
  });

  test("unlimited accounts pay 0 and get no ledger row", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t, { unlimited: true });
    const r = await call("server_premium_start", shot(user, { p_tier: "ultra", p_duration_s: 8 }));
    expect(r.ok).toBe(true);
    expect(r.shot.credits_tenths).toBe(0);
    expect(r.balance_tenths).toBeNull();
    await call("server_premium_finish", { p_id: r.shot.id, p_status: "failed", p_error: "nope" });
    expect(await history(t, user)).toEqual([]);
  });

  test("at most 3 shots in flight per customer; a finished one frees a slot", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 500);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.push((await call("server_premium_start", shot(user))).shot.id);
    expect(await call("server_premium_start", shot(user))).toEqual({ ok: false, error: "too_many_in_flight", limit: 3 });
    await call("server_premium_finish", done(ids[0], user));
    expect((await call("server_premium_start", shot(user))).ok).toBe(true);
    // another customer isn't affected
    const other = await newUser(t);
    await fund(t, other, 100);
    expect((await call("server_premium_start", shot(other))).ok).toBe(true);
  });

  test("daily and monthly spend caps (estimated provider USD of shots that didn't fail) refuse with high_demand", async () => {
    const t = setup();
    const call = rpc(t);
    const a = await newUser(t);
    const b = await newUser(t);
    await fund(t, a, 1000);
    await fund(t, b, 1000);
    const first = await call("server_premium_start", shot(a, { p_cost_usd: 6, p_daily_cap_usd: 10 }));
    expect(first.ok).toBe(true);
    // the cap is across all customers
    expect(await call("server_premium_start", shot(b, { p_cost_usd: 5, p_daily_cap_usd: 10 }))).toEqual({ ok: false, error: "high_demand" });
    expect((await call("server_premium_start", shot(b, { p_cost_usd: 4, p_daily_cap_usd: 10 }))).ok).toBe(true);
    // a failed shot no longer counts
    await call("server_premium_finish", { p_id: first.shot.id, p_status: "failed", p_error: "x" });
    expect((await call("server_premium_start", shot(b, { p_cost_usd: 5, p_daily_cap_usd: 10 }))).ok).toBe(true);
    // the monthly cap includes earlier days of the month
    const yesterday = new Date();
    if (yesterday.getUTCDate() > 1) {
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      await t.run(async (ctx) => {
        const rows = await ctx.db.query("premium_shots").take(100);
        for (const r of rows) await ctx.db.patch("premium_shots", r._id, { created_at: yesterday.toISOString(), status: "succeeded" });
      });
      expect((await call("server_premium_start", shot(a, { p_cost_usd: 1, p_daily_cap_usd: 10, p_monthly_cap_usd: 30 }))).ok).toBe(true);
      expect(await call("server_premium_start", shot(a, { p_cost_usd: 1, p_daily_cap_usd: 10, p_monthly_cap_usd: 10 }))).toEqual({ ok: false, error: "high_demand" });
    }
    const spend = await call("server_premium_spend");
    expect(spend.today_count).toBeGreaterThan(0);
    expect(typeof spend.month_usd).toBe("number");
  });

  test("a failed shot is refunded exactly once (plan credits first); a finished one can't be finished again", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 40);
    const r = await call("server_premium_start", shot(user, { p_tier: "ultra", p_duration_s: 4 }));
    expect(r.shot.credits_tenths).toBe(40);
    expect((await wallet(t, user)).balance_tenths).toBe(0);
    await call("server_premium_submitted", { p_id: r.shot.id, p_provider_request_id: "req_1", p_status_url: "https://queue.fal.run/x/requests/req_1/status", p_response_url: "https://queue.fal.run/x/requests/req_1" });
    const f1 = await call("server_premium_finish", { p_id: r.shot.id, p_status: "failed", p_error: "provider refused" });
    const f2 = await call("server_premium_finish", { p_id: r.shot.id, p_status: "failed", p_error: "again" });
    expect(f1).toMatchObject({ status: "failed", refunded: true, error: "provider refused" });
    expect(f2).toMatchObject({ status: "failed", refunded: true, error: "provider refused" });
    expect(await call("server_premium_finish", done(r.shot.id, user))).toMatchObject({ status: "failed" });
    expect((await wallet(t, user)).balance_tenths).toBe(40);
    expect((await history(t, user)).map((h) => [h.entry, h.delta_tenths])).toEqual([["shot_refund", 40], ["shot", -40], ["adjust", 40]]);
  });

  test("submitted stores the provider's URLs; touch is a lease; success needs a key in the owner's shots folder", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 100);
    const r = await call("server_premium_start", shot(user));
    await expect(call("server_premium_submitted", { p_id: r.shot.id, p_provider_request_id: "req_9", p_status_url: "http://insecure/status" })).rejects.toThrow(/provider url/);
    const s = await call("server_premium_submitted", { p_id: r.shot.id, p_provider_request_id: "req_9", p_status_url: "https://queue.fal.run/app/requests/req_9/status", p_response_url: "https://queue.fal.run/app/requests/req_9" });
    expect(s).toMatchObject({ status: "running", provider_request_id: "req_9", status_url: "https://queue.fal.run/app/requests/req_9/status" });
    expect(await call("server_premium_touch", { p_id: r.shot.id, p_updated_at: s.updated_at })).toBe(true);
    expect(await call("server_premium_touch", { p_id: r.shot.id, p_updated_at: s.updated_at })).toBe(false);
    await expect(call("server_premium_finish", { ...done(r.shot.id, user), p_result_key: `results/${user}/renders/x.mp4` })).rejects.toThrow(/result key/);
    const ok = await call("server_premium_finish", done(r.shot.id, user));
    expect(ok).toMatchObject({ status: "succeeded", result_key: `results/${user}/shots/${r.shot.id}.mp4`, result_bytes: 1234, refunded: false });
    expect((await wallet(t, user)).balance_tenths).toBe(70);
  });

  test("reads are scoped to the owner", async () => {
    const t = setup();
    const call = rpc(t);
    const ana = await newUser(t);
    const ben = await newUser(t);
    await fund(t, ben, 100);
    const r = await call("server_premium_start", shot(ben));
    expect(await call("server_premium_get", { p_user_id: ana, p_id: r.shot.id })).toBeNull();
    expect(await call("server_premium_list", { p_user_id: ana })).toEqual([]);
    expect((await call("server_premium_get", { p_user_id: ben, p_id: r.shot.id })).id).toBe(r.shot.id);
    expect((await call("server_premium_list", { p_user_id: ben })).map((x: { id: string }) => x.id)).toEqual([r.shot.id]);
  });

  test("sweep: open lists unfinished shots oldest first; a cron token works once, only through the gateway", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 200);
    const a = await call("server_premium_start", shot(user));
    const b = await call("server_premium_start", shot(user));
    await call("server_premium_finish", done(b.shot.id, user));
    const open = await call<{ id: string }[]>("server_premium_open", { p_limit: 10 });
    expect(open.map((x) => x.id)).toEqual([a.shot.id]);
    const { internal } = await import("./_generated/api");
    expect(await t.query(internal.premiumSweep.pending, {})).toBe(true);
    const token = await t.mutation(internal.premiumSweep.issue, {});
    expect(token).toMatch(/^[a-f0-9]{48}$/);
    expect(await call("server_premium_sweep_claim", { p_sweep_token: "f".repeat(48) })).toBe(false);
    expect(await call("server_premium_sweep_claim", { p_sweep_token: token })).toBe(true);
    expect(await call("server_premium_sweep_claim", { p_sweep_token: token })).toBe(false);
    await call("server_premium_finish", { p_id: a.shot.id, p_status: "failed", p_error: "x" });
    expect(await t.query(internal.premiumSweep.pending, {})).toBe(false);
  });

  test("camera move and template: valid ids are stored, unknown ones refused, and neither changes the price", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 300);
    const plain = await call("server_premium_start", shot(user));
    const styled = await call("server_premium_start", shot(user, { p_preset: "drone_flyover", p_template: "cinematic_broll" }));
    expect(styled.ok).toBe(true);
    expect(styled.shot).toMatchObject({ preset: "drone_flyover", template: "cinematic_broll", credits_tenths: 30, cost_micro: 420000 });
    expect(styled.shot.credits_tenths).toBe(plain.shot.credits_tenths);
    expect(plain.shot).toMatchObject({ preset: null, template: null });
    // a template suggesting another tier doesn't change what this tier and length cost
    const ultra = await call("server_premium_start", shot(user, { p_tier: "ultra", p_duration_s: 8, p_preset: "orbit", p_template: "product_ad" }));
    expect(ultra.shot.credits_tenths).toBe(80);
    expect((await wallet(t, user)).balance_tenths).toBe(300 - 30 - 30 - 80);
    // older rows without the fields still read fine
    const got = await call("server_premium_get", { p_user_id: user, p_id: plain.shot.id });
    expect(got.id).toBe(plain.shot.id);
  });

  test("unknown camera moves or templates, or a prompt too long with the camera direction, are refused before anything is written", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 100);
    await expect(call("server_premium_start", shot(user, { p_preset: "barrel_roll" }))).rejects.toThrow(/invalid preset/);
    await expect(call("server_premium_start", shot(user, { p_template: "music_video" }))).rejects.toThrow(/invalid template/);
    await expect(call("server_premium_start", shot(user, { p_preset: "" }))).rejects.toThrow(/invalid preset/);
    await expect(call("server_premium_start", shot(user, { p_prompt: "x".repeat(1490), p_preset: "orbit" }))).rejects.toThrow(/invalid prompt/);
    expect((await call("server_premium_start", shot(user, { p_prompt: "x".repeat(1490) }))).ok).toBe(true);
    expect((await wallet(t, user)).balance_tenths).toBe(70);
    expect((await history(t, user)).filter((h) => h.entry === "shot")).toHaveLength(1);
  });
});
