import "server-only";
import { checkoutUrl, planChangeBody, planCheckoutBody } from "@/lib/lemonsqueezy-core";
import { lemonSqueezyApi, lemonSqueezyApiConfigured, lemonSqueezyStoreId } from "@/lib/lemonsqueezy";
import { notifyOps } from "@/lib/notify";
import { saveResult } from "@/lib/storage/results";
import { serverRpc } from "@/lib/supabase/server";
import { providerMode } from "@/lib/video/config";
import { spendingDecision } from "./capabilities";
import { createCappedMockProvider } from "./mock-provider";
import { createOrchestrator, type Orchestrator } from "./orchestrator";
import { retryPendingEvents, type EventDeps, type Rpc } from "./payment-events";
import { planById, resolvePlans, upgradesFrom, type ResolvedPlan } from "./plans";
import type { BillableProvider } from "./provider";

/**
 * Server wiring for billing: plans from trusted configuration, the ledger's
 * token-gated database functions, Lemon Squeezy calls and the job runner.
 * Nothing here is reachable from the browser except through the API routes,
 * which check the signed-in user first.
 */

const rpc: Rpc = (fn, args) => serverRpc(fn, args);

export const billingPlans = (): ResolvedPlan[] => resolvePlans(process.env);

/** What the browser may know about a plan (no variant ids). */
export type PublicPlan = Pick<ResolvedPlan, "id" | "name" | "priceCents" | "interval" | "generationCredits" | "exportMinutes" | "generationRolloverLimit" | "exportRolloverMinutes" | "ready">;
export const publicPlan = (p: ResolvedPlan): PublicPlan => ({
  id: p.id, name: p.name, priceCents: p.priceCents, interval: p.interval, generationCredits: p.generationCredits,
  exportMinutes: p.exportMinutes, generationRolloverLimit: p.generationRolloverLimit, exportRolloverMinutes: p.exportRolloverMinutes, ready: p.ready,
});

/** Test-mode payments grant nothing unless this is explicitly switched on (for an approved live test). */
export const acceptTestPayments = () => process.env.BILLING_ACCEPT_TEST_PAYMENTS === "true";

export function billingEventDeps(): EventDeps {
  return { rpc, plans: billingPlans(), acceptTestPayments: acceptTestPayments(), notify: (subject, body) => notifyOps(subject, body, "billing") };
}

/** Is the billing schema installed? (The migration is applied only with the owner's approval.) */
export async function billingReady(): Promise<boolean> {
  try {
    await rpc("server_billing_status", {});
    return true;
  } catch {
    return false;
  }
}

export type Balance = { remaining: number; reserved: number; available: number; shortfall: number };
export type BillingOperation = {
  id: string; kind: string; state: string; project_ref: string | null; max_generation: number; max_export: number;
  stop_reason: string | null; has_result: boolean; has_partial: boolean; created_at: string; updated_at: string;
};
export type BillingSummary = {
  generation: Balance;
  export: Balance;
  frozen: boolean;
  frozen_reason: string | null;
  submissions_blocked: boolean;
  subscription: { plan_id: string | null; status: string; renews_at: string | null; ends_at: string | null; payment_processor: string | null; provider: string; ref: string } | null;
  period: { seq: number; plan_id: string; starts_at: string; generation_allowance: number; export_allowance: number; generation_carried_in: number; export_carried_in: number } | null;
  operations: BillingOperation[];
};
export type BillingDraft = { id: string; kind: string; provider: string; reason: string; max_generation: number; max_export: number; request: Record<string, unknown>; created_at: string };

export async function getBillingSummary(userId: string): Promise<BillingSummary | null> {
  try {
    return await rpc<BillingSummary>("server_billing_summary", { p_user_id: userId });
  } catch {
    return null;
  }
}

export async function getDrafts(userId: string): Promise<BillingDraft[]> {
  try {
    return await rpc<BillingDraft[]>("server_billing_drafts", { p_user_id: userId });
  } catch {
    return [];
  }
}

/**
 * Providers Era may spend allowance on. None in production: Motionvid has no
 * enforceable maximum cost (capabilities.ts). The capped simulator is offered
 * only outside production when VIDEO_PROVIDER=mock.
 */
let mock: BillableProvider | null = null;
function billableProviders(): Record<string, BillableProvider> {
  if (process.env.VERCEL_ENV === "production" || providerMode() !== "mock") return {};
  mock ??= createCappedMockProvider({ sampleUrl: `${(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "")}/samples/compound.mp4` });
  return { mock };
}

export function getOrchestrator(): Orchestrator {
  return createOrchestrator({
    rpc,
    providers: billableProviders(),
    spending: spendingDecision,
    notify: (subject, body) => notifyOps(subject, body, "billing"),
    async saveArtifact(key, artifact) {
      const res = await fetch(artifact.url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(240_000) });
      if (!res.ok || !res.body) return null;
      return saveResult(key, res.body, "video/mp4");
    },
  });
}

/** Background work: retry stored payment events, then follow billable jobs. */
export async function billingSweep() {
  if (!(await billingReady())) return { skipped: "billing schema not installed" };
  const events = await retryPendingEvents(billingEventDeps());
  const jobs = await getOrchestrator().sweep();
  return { events, jobs };
}

// ── Subscriptions (Lemon Squeezy) ───────────────────────────────────────────

export type PlanActionResult = { ok: true; url?: string; overlay?: boolean } | { ok: false; status: number; code: string; message: string };

const ACTIVE = ["active", "on_trial", "past_due", "paused", "cancelled"];

/** A checkout for a ready plan. Grants happen only when the paid invoice arrives by webhook. */
export async function startPlanCheckout(user: { id: string; email: string | null }, planId: string, origin: string): Promise<PlanActionResult> {
  const plan = planById(billingPlans(), planId);
  if (!plan?.ready || !plan.variantId) return { ok: false, status: 409, code: "plan_unavailable", message: "This plan isn't available yet." };
  if (!lemonSqueezyApiConfigured()) return { ok: false, status: 503, code: "payments_unconfigured", message: "Online checkout isn't connected yet." };
  if (!(await billingReady())) return { ok: false, status: 503, code: "billing_not_ready", message: "Plans aren't open yet." };
  const summary = await getBillingSummary(user.id);
  if (summary?.subscription && ACTIVE.includes(summary.subscription.status) && summary.subscription.status !== "cancelled") {
    return { ok: false, status: 409, code: "already_subscribed", message: "You already have a plan. Choose an upgrade instead." };
  }
  const redirect = `${origin}/settings?tab=billing&checkout=plan`;
  const { res, json } = await lemonSqueezyApi("/checkouts", {
    method: "POST",
    body: planCheckoutBody({ storeId: lemonSqueezyStoreId(), variantId: plan.variantId, userId: user.id, planId: plan.id, email: user.email, redirectUrl: redirect, expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString() }),
  });
  const url = checkoutUrl(json);
  if (!res.ok || !url) return { ok: false, status: 502, code: "checkout_failed", message: "We couldn't start checkout. Please try again in a moment." };
  return { ok: true, url, overlay: true };
}

/**
 * Upgrade: Era records the request first, then asks Lemon Squeezy to switch the
 * variant and charge the prorated difference now. Credits for the difference are
 * granted only when that invoice is paid (webhook). PayPal-paid subscriptions
 * can't be changed through the API (Lemon Squeezy docs), so they're refused here.
 */
export async function requestUpgrade(user: { id: string }, planId: string): Promise<PlanActionResult> {
  const plans = billingPlans();
  const summary = await getBillingSummary(user.id);
  const sub = summary?.subscription;
  if (!sub || !["active", "on_trial"].includes(sub.status)) return { ok: false, status: 409, code: "no_active_plan", message: "Upgrades need an active plan." };
  if (sub.payment_processor === "paypal") return { ok: false, status: 409, code: "paypal_portal_only", message: "Plans paid with PayPal can only be changed by our team for now. Email us and we'll help." };
  const target = planById(plans, planId);
  if (!target?.ready || !target.variantId || !upgradesFrom(plans, sub.plan_id).some((p) => p.id === target.id)) {
    return { ok: false, status: 409, code: "not_an_upgrade", message: "That plan isn't an available upgrade." };
  }
  const change = await rpc<{ ok: boolean; change_id?: string }>("server_billing_request_plan_change", {
    p_user_id: user.id, p_provider: sub.provider, p_subscription_ref: sub.ref, p_to_plan_id: target.id, p_actor: `user:${user.id}`,
  });
  if (!change.ok || !change.change_id) return { ok: false, status: 409, code: "subscription_not_found", message: "We couldn't find your plan." };
  let res: Response;
  try {
    ({ res } = await lemonSqueezyApi(`/subscriptions/${encodeURIComponent(sub.ref)}`, { method: "PATCH", body: planChangeBody(sub.ref, target.variantId) }));
  } catch {
    // We can't tell whether Lemon Squeezy applied it. The request stays open so a real upgrade invoice still matches.
    return { ok: false, status: 502, code: "upgrade_unknown", message: "We couldn't confirm the upgrade. Check your email for a receipt before trying again." };
  }
  if (!res.ok) {
    await rpc("server_billing_fail_plan_change", { p_change_id: change.change_id, p_detail: `Lemon Squeezy answered ${res.status}` });
    return { ok: false, status: 502, code: "upgrade_failed", message: "The upgrade didn't go through. You haven't been charged." };
  }
  return { ok: true };
}

/** A fresh link to Lemon Squeezy's customer portal (payment method, invoices, cancel or resume). */
export async function customerPortalUrl(userId: string): Promise<string | null> {
  const sub = (await getBillingSummary(userId))?.subscription;
  if (!sub) return null;
  const { res, json } = await lemonSqueezyApi(`/subscriptions/${encodeURIComponent(sub.ref)}`, { method: "GET" });
  if (!res.ok) return null;
  const urls = (json as { data?: { attributes?: { urls?: Record<string, unknown> } } }).data?.attributes?.urls ?? {};
  const url = urls.customer_portal ?? urls.update_payment_method;
  if (typeof url !== "string") return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "lemonsqueezy.com" || u.hostname.endsWith(".lemonsqueezy.com")) ? url : null;
  } catch {
    return null;
  }
}
