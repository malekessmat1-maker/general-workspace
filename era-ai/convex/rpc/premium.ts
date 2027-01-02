import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { noteWaived, paysNothing } from "../lib/entitlement";
import { chargeInline, lockWallet, paymentBlocked } from "../lib/claude";
import { byRef, dayStart, fail, fromMicro, left, monthOf, nowIso, oN, oS, ownerKey, rowJson, S, toMicro, userByRef, utcDay } from "../lib/util";
import { MAX_SHOTS_IN_FLIGHT, MAX_SHOT_PROMPT_CHARS, SHOT_TIERS, composeShotPrompt, isShotPreset, isShotTemplate, isShotTier, shotTenths, validDuration } from "../../src/lib/premium/tiers.ts";

/**
 * Premium AI video shots (src/lib/premium/*). Mirrors the Epoch jobs (rpc/epoch.ts): the charge and the row are one
 * transaction, a repeated client_request_id returns the shot it already made, unlimited accounts pay 0, and a failed
 * shot is refunded exactly once (guarded by its ledger rows). The price is computed here from the tier and duration
 * (src/lib/premium/tiers.ts), never taken from the caller.
 *
 * Spend caps protect the prepaid provider balance: the estimated provider cost of every shot that hasn't failed, created
 * today / this calendar month (UTC), plus this one, must stay within the caps the Next.js server passes (Convex has no
 * access to its env). Over a cap the shot is refused with `high_demand`.
 */

type Shot = Doc<"premium_shots">;
const ASPECTS = ["9:16", "16:9", "1:1"];
const REQUEST_ID = /^[A-Za-z0-9_-]{8,80}$/;
const TERMINAL = (s: Shot["status"]) => s === "succeeded" || s === "failed";

async function spendSince(ctx: QueryCtx | MutationCtx, since: string) {
  const rows = await ctx.db.query("premium_shots").withIndex("by_created", (q) => q.gte("created_at", since)).take(20000);
  const live = rows.filter((r) => r.status !== "failed");
  return { micro: live.reduce((s, r) => s + r.cost_micro, 0), count: live.length, failed: rows.length - live.length };
}

const capOk = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1_000_000;

export const server_premium_start = internalMutation({
  args: {
    p_user_id: S, p_tier: S, p_model: S, p_prompt: S, p_image_key: oS, p_aspect: S, p_duration_s: v.number(), p_cost_usd: v.number(),
    p_daily_cap_usd: v.number(), p_monthly_cap_usd: v.number(), p_client_request_id: oS, p_preset: oS, p_template: oS,
  },
  handler: async (ctx, a) => {
    if (!isShotTier(a.p_tier)) fail("invalid tier", "22023");
    const tier = SHOT_TIERS[a.p_tier];
    if (!validDuration(tier.id, a.p_duration_s)) fail("invalid duration", "22023");
    if (!(tier.aspects as readonly string[]).includes(a.p_aspect) || !ASPECTS.includes(a.p_aspect)) fail("invalid aspect", "22023");
    if (a.p_model.length < 1 || a.p_model.length > 120) fail("invalid model", "22023");
    const prompt = a.p_prompt.trim();
    if (prompt.length < 1 || prompt.length > MAX_SHOT_PROMPT_CHARS) fail("invalid prompt", "22023");
    // camera move and template: ids from the same lists as the UI; they never change the price
    const preset = a.p_preset ?? null;
    const template = a.p_template ?? null;
    if (preset !== null && !isShotPreset(preset)) fail("invalid preset", "22023");
    if (template !== null && !isShotTemplate(template)) fail("invalid template", "22023");
    if (composeShotPrompt(prompt, preset).length > MAX_SHOT_PROMPT_CHARS) fail("invalid prompt", "22023");
    if (!Number.isFinite(a.p_cost_usd) || a.p_cost_usd < 0 || a.p_cost_usd > 100) fail("invalid cost", "22023");
    if (!capOk(a.p_daily_cap_usd) || !capOk(a.p_monthly_cap_usd)) fail("invalid spend caps", "22023");
    if (a.p_client_request_id != null && !REQUEST_ID.test(a.p_client_request_id)) fail("invalid request id", "23514");

    const profile = await userByRef(ctx, a.p_user_id);
    if (!profile) return { ok: false, error: "not_found" };
    if (a.p_client_request_id != null) {
      const dup = await ctx.db.query("premium_shots").withIndex("by_user_request", (q) => q.eq("user_id", profile._id).eq("client_request_id", a.p_client_request_id!)).unique();
      if (dup) return { ok: true, duplicate: true, shot: rowJson(dup) };
    }
    const image = a.p_image_key ?? null;
    if (image !== null) {
      const own = ownerKey(profile);
      if (image.includes("..") || image.length > 400 || !(image.startsWith(`uploads/${own}/`) || image.startsWith(`results/${own}/`))) fail("invalid image", "22023");
    }

    const price = shotTenths(tier.id, a.p_duration_s);
    const free = await paysNothing(ctx, profile);
    const charge = free ? 0 : price;
    if (charge > 0 && (await paymentBlocked(ctx, profile._id))) return { ok: false, error: "payment_past_due" };

    const recent = await ctx.db.query("premium_shots").withIndex("by_user_created", (q) => q.eq("user_id", profile._id)).order("desc").take(50);
    if (recent.filter((s) => !TERMINAL(s.status)).length >= MAX_SHOTS_IN_FLIGHT) return { ok: false, error: "too_many_in_flight", limit: MAX_SHOTS_IN_FLIGHT };

    const cost = toMicro(a.p_cost_usd);
    const day = utcDay();
    const [today, month] = await Promise.all([spendSince(ctx, dayStart(day)), spendSince(ctx, dayStart(monthOf(day)))]);
    if (today.micro + cost > toMicro(a.p_daily_cap_usd) || month.micro + cost > toMicro(a.p_monthly_cap_usd)) {
      console.warn(JSON.stringify({ evt: "premium_spend_cap", today_usd: fromMicro(today.micro), month_usd: fromMicro(month.micro) }));
      return { ok: false, error: "high_demand" };
    }

    const w = await lockWallet(ctx, profile._id);
    if (w.balance_tenths < charge) return { ok: false, error: "insufficient_credits", balance_tenths: w.balance_tenths, required_tenths: charge };

    const now = nowIso();
    const id = await ctx.db.insert("premium_shots", {
      user_id: profile._id, tier: tier.id, model: a.p_model, prompt, image_key: image, preset, template, aspect: a.p_aspect, duration_s: a.p_duration_s, audio: tier.audio,
      status: "preparing", provider_request_id: null, status_url: null, response_url: null, credits_tenths: charge, cost_micro: cost, refunded: false,
      result_key: null, result_bytes: null, error: null, client_request_id: a.p_client_request_id ?? null, created_at: now, updated_at: now, finished_at: null,
    });
    let after: number | null = null;
    if (charge > 0) {
      // Like an Epoch charge: plan credits are spent first.
      after = await chargeInline(ctx, w, charge);
      await ctx.db.insert("claude_credit_ledger", {
        user_id: profile._id, entry: "shot", delta_tenths: -charge, balance_after: after, job_id: null, plan: null, payment_ref: null, project_ref: null,
        epoch_job_id: null, shot_id: id, plan_part_tenths: Math.min(w.plan_tenths, charge), actor: "system", reason: `AI video shot (${tier.label}, ${a.p_duration_s} s)`, created_at: now, legacy_id: null,
      });
    }
    if (free) await noteWaived(ctx, profile, "shot", price, id);
    return { ok: true, shot: rowJson((await ctx.db.get(id))!), balance_tenths: free ? null : (after ?? w.balance_tenths) };
  },
});

const httpsUrl = (u: string) => u.length <= 2000 && /^https:\/\/[^\s]+$/.test(u);

/** The provider accepted the shot: its request id and the status / result URLs it returned (always used as given). */
export const server_premium_submitted = internalMutation({
  args: { p_id: S, p_provider_request_id: S, p_status_url: S, p_response_url: oS },
  handler: async (ctx, a) => {
    const s = await byRef(ctx, "premium_shots", a.p_id);
    if (!s || s.status !== "preparing") return null;
    if (a.p_provider_request_id.length < 1 || a.p_provider_request_id.length > 120) fail("invalid request id", "23514");
    if (!httpsUrl(a.p_status_url) || (a.p_response_url != null && !httpsUrl(a.p_response_url))) fail("invalid provider url", "23514");
    const taken = await ctx.db.query("premium_shots").withIndex("by_provider_request", (q) => q.eq("provider_request_id", a.p_provider_request_id)).first();
    if (taken && taken._id !== s._id) fail("provider request id already used", "23505");
    await ctx.db.patch("premium_shots", s._id, {
      status: "running", provider_request_id: a.p_provider_request_id, status_url: a.p_status_url, response_url: a.p_response_url ?? null, updated_at: nowIso(),
    });
    return rowJson((await ctx.db.get(s._id))!);
  },
});

/**
 * A lease for the polling fallback: moves updated_at forward only if nobody else did since `p_updated_at` was read, so
 * of several readers of a stale shot one asks the provider. True when this caller won.
 */
export const server_premium_touch = internalMutation({
  args: { p_id: S, p_updated_at: S },
  handler: async (ctx, a) => {
    const s = await byRef(ctx, "premium_shots", a.p_id);
    if (!s || TERMINAL(s.status) || s.updated_at !== a.p_updated_at) return false;
    await ctx.db.patch("premium_shots", s._id, { updated_at: nowIso() });
    return true;
  },
});

/** Finishes a shot once; a failed shot's charge is refunded once (in the kind of credits it was paid with), like epoch_gen_finish. */
async function finish(ctx: MutationCtx, id: Id<"premium_shots">, status: "succeeded" | "failed", resultKey: string | null, resultBytes: number | null, error: string | null) {
  let shot = await ctx.db.get(id);
  if (!shot) return null;
  if (TERMINAL(shot.status)) return shot; // already final: nothing changes
  if (status === "succeeded") {
    const owner = await ctx.db.get(shot.user_id);
    if (!resultKey || !owner || !resultKey.startsWith(`results/${ownerKey(owner)}/shots/`) || resultKey.includes("..") || resultKey.length > 400) fail("invalid result key", "23514");
    if (resultBytes != null && !(Number.isInteger(resultBytes) && resultBytes > 0)) fail("invalid result size", "23514");
  }
  const now = nowIso();
  await ctx.db.patch("premium_shots", id, {
    status, result_key: status === "succeeded" ? resultKey : null, result_bytes: status === "succeeded" ? (resultBytes ?? null) : null,
    error: status === "failed" ? left(error ?? "failed", 500) : null, finished_at: now, updated_at: now,
  });
  shot = (await ctx.db.get(id))!;
  const ledger = (entry: "shot" | "shot_refund") => ctx.db.query("claude_credit_ledger").withIndex("by_shot_entry", (q) => q.eq("shot_id", id).eq("entry", entry)).first();
  const paid = await ledger("shot");
  if (status === "failed" && shot.credits_tenths > 0 && !shot.refunded && paid && !(await ledger("shot_refund"))) {
    const w = await lockWallet(ctx, shot.user_id);
    const after = w.balance_tenths + shot.credits_tenths;
    await ctx.db.patch("claude_wallets", w._id, { balance_tenths: after, plan_tenths: Math.min(w.plan_tenths + (paid.plan_part_tenths ?? shot.credits_tenths), after), updated_at: now });
    await ctx.db.insert("claude_credit_ledger", {
      user_id: shot.user_id, entry: "shot_refund", delta_tenths: shot.credits_tenths, balance_after: after, job_id: null, plan: null, payment_ref: null, project_ref: null,
      epoch_job_id: null, shot_id: id, actor: "system", reason: "AI video shot failed", created_at: now, legacy_id: null,
    });
    await ctx.db.patch("premium_shots", id, { refunded: true });
    shot = (await ctx.db.get(id))!;
  }
  return shot;
}

export const server_premium_finish = internalMutation({
  args: { p_id: S, p_status: S, p_result_key: oS, p_result_bytes: oN, p_error: oS },
  handler: async (ctx, a) => {
    if (a.p_status !== "succeeded" && a.p_status !== "failed") fail("invalid status", "22023");
    const s = await byRef(ctx, "premium_shots", a.p_id);
    if (!s) return null;
    const done = await finish(ctx, s._id, a.p_status, a.p_result_key ?? null, a.p_result_bytes ?? null, a.p_error ?? null);
    return done ? rowJson(done) : null;
  },
});

/** Reads are scoped to the owner: another customer's shot reads as null / isn't listed. */
export const server_premium_get = internalQuery({
  args: { p_user_id: S, p_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const s = await byRef(ctx, "premium_shots", a.p_id);
    return u && s && s.user_id === u._id ? rowJson(s) : null;
  },
});

export const server_premium_list = internalQuery({
  args: { p_user_id: S, p_limit: oN },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const limit = Math.min(Math.max(Math.floor(a.p_limit ?? 20), 1), 50);
    const rows = await ctx.db.query("premium_shots").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(limit);
    return rows.map(rowJson);
  },
});

/** Admin summary: estimated provider spend today / this month (UTC) of shots that didn't fail, and what's in flight. */
export const server_premium_spend = internalQuery({
  args: {},
  handler: async (ctx) => {
    const day = utcDay();
    const [today, month] = await Promise.all([spendSince(ctx, dayStart(day)), spendSince(ctx, dayStart(monthOf(day)))]);
    const recent = await ctx.db.query("premium_shots").withIndex("by_created").order("desc").take(200);
    const errors = recent.filter((s) => s.status === "failed" && s.error).slice(0, 5).map((s) => s.error);
    return {
      day, month: monthOf(day),
      today_usd: fromMicro(today.micro), today_count: today.count, today_failed: today.failed,
      month_usd: fromMicro(month.micro), month_count: month.count, month_failed: month.failed,
      in_flight: recent.filter((s) => !TERMINAL(s.status)).length, recent_errors: errors,
    };
  },
});

/** The sweep route proves it was called by our own cron: a fresh token from premium_sweeps, usable once, 10 minutes. */
export const server_premium_sweep_claim = internalMutation({
  args: { p_sweep_token: S },
  handler: async (ctx, a) => {
    if (!/^[a-f0-9]{48}$/.test(a.p_sweep_token)) return false;
    const t = await ctx.db.query("premium_sweeps").withIndex("by_token", (q) => q.eq("token", a.p_sweep_token)).unique();
    if (!t || t.used || Date.now() - Date.parse(t.created_at) > 10 * 60_000) return false;
    await ctx.db.patch("premium_sweeps", t._id, { used: true });
    return true;
  },
});

/** Shots not finished yet, least recently updated first (for the background sweep). */
export const server_premium_open = internalQuery({
  args: { p_limit: oN },
  handler: async (ctx, a) => {
    const limit = Math.min(Math.max(Math.trunc(a.p_limit ?? 20), 1), 50);
    const out: Shot[] = [];
    for (const status of ["running", "preparing"] as const) {
      out.push(...(await ctx.db.query("premium_shots").withIndex("by_status_updated", (q) => q.eq("status", status)).order("asc").take(limit)));
    }
    return out.sort((x, y) => (x.updated_at < y.updated_at ? -1 : 1)).slice(0, limit).map(rowJson);
  },
});
