import "server-only";
import { site } from "@/content/site";
import { notifyOps } from "@/lib/notify";
import { saveResult } from "@/lib/storage/results";
import { serverRpc } from "@/lib/supabase/server";
import { fileLinkSecret, providerMode, siteUrl } from "@/lib/video/config";
import { signFileLink } from "@/lib/video/links";
import { MOTIONVID_RESOLUTIONS, type MotionvidResolution } from "@/lib/video/motionvid";
import { billingSpendingDecision, cappedRiskConfig, MAX_SAFETY_MARGIN_PERCENT, withMargin, type SpendingDecision } from "./capabilities";
import { sendCustomerEmail } from "./customer-email";
import { createCappedMockProvider } from "./mock-provider";
import { createMotionvidBillable, MOTIONVID_FLAT_ESTIMATE_GRAPHIC, MOTIONVID_MIN_CREDITS_MULTI_SCENE } from "./motionvid-billable";
import { createOrchestrator, type Orchestrator } from "./orchestrator";
import { selectPaymentProvider, type ProviderSelection } from "./payments/registry";
import { ProviderRequestError } from "./payments/types";
import { planById, resolvePlans, upgradesFrom, type ResolvedPlan } from "./plans";
import type { BillableProvider } from "./provider";
import type { Rpc } from "./rpc";
import { parseNoticeDays, retryPendingEvents, sendRenewalReminders, type EventDeps } from "./subscription-events";

/**
 * Server wiring for billing: plans from trusted configuration, the ledger's
 * token-gated database functions, the selected payment provider's adapter
 * (none is selected yet) and the job runner. Nothing here is reachable from the
 * browser except through the API routes, which check the signed-in user first.
 */

const rpc: Rpc = (fn, args) => serverRpc(fn, args);

export const billingPlans = (): ResolvedPlan[] => resolvePlans(process.env);

/** The payment provider plans are sold through, or why there is none. */
export const paymentSelection = (): ProviderSelection => selectPaymentProvider(process.env);

/** What the browser may know about a plan (no provider price ids). */
export type PublicPlan = Pick<ResolvedPlan, "id" | "name" | "priceCents" | "interval" | "generationCredits" | "exportMinutes" | "generationRolloverLimit" | "exportRolloverMinutes" | "ready">;
export const publicPlan = (p: ResolvedPlan): PublicPlan => ({
  id: p.id, name: p.name, priceCents: p.priceCents, interval: p.interval, generationCredits: p.generationCredits,
  exportMinutes: p.exportMinutes, generationRolloverLimit: p.generationRolloverLimit, exportRolloverMinutes: p.exportRolloverMinutes, ready: p.ready,
});

/** Test-mode payments grant nothing unless this is explicitly switched on (for an approved test). */
export const acceptTestPayments = () => process.env.BILLING_ACCEPT_TEST_PAYMENTS === "true";

const billingUrl = () => `${site.url}/settings?tab=billing`;

export function billingEventDeps(): EventDeps {
  return {
    rpc,
    plans: billingPlans(),
    acceptTestPayments: acceptTestPayments(),
    renewalNoticeDays: parseNoticeDays(process.env.BILLING_RENEWAL_NOTICE_DAYS),
    billingUrl: billingUrl(),
    notify: (subject, body) => notifyOps(subject, body, "billing"),
    email: sendCustomerEmail,
  };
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
export type BillingSubscription = {
  plan_id: string | null; status: string; current_period_end: string | null; cancel_at_period_end: boolean; ended_at: string | null;
  payment_method_status: "present" | "missing" | "unknown"; last_payment_failed_at: string | null; provider: string; ref: string; customer_ref: string | null;
};
export type BillingSummary = {
  generation: Balance;
  export: Balance;
  frozen: boolean;
  frozen_reason: string | null;
  submissions_blocked: boolean;
  subscription: BillingSubscription | null;
  period: { seq: number; plan_id: string; starts_at: string; generation_allowance: number; export_allowance: number; generation_carried_in: number; export_carried_in: number } | null;
  operations: BillingOperation[];
};
export type BillingDraft = { id: string; kind: string; provider: string; reason: string; max_generation: number; max_export: number; request: Record<string, unknown>; created_at: string };

/** The summary without the provider's ids (subscription and customer references stay on the server). */
export function publicSummary(s: BillingSummary | null) {
  if (!s) return null;
  const sub = s.subscription;
  return {
    ...s,
    subscription: sub && {
      plan_id: sub.plan_id, status: sub.status, current_period_end: sub.current_period_end, cancel_at_period_end: sub.cancel_at_period_end,
      ended_at: sub.ended_at, payment_method_status: sub.payment_method_status, last_payment_failed_at: sub.last_payment_failed_at,
    },
  };
}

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
 * Billable provider adapters (to send, follow, cancel and settle jobs):
 *  - Motionvid, whenever VIDEO_PROVIDER=motionvid with its key and the link secret, so jobs
 *    already sent are still followed, cancelled and settled after capped risk is switched
 *    off. Whether NEW work may be sent is decided separately by `billingSpending`
 *    (capped-risk mode on, a daily limit and storage for the finished videos).
 *  - the capped simulator, only outside production when VIDEO_PROVIDER=mock.
 */
let mock: BillableProvider | null = null;
let motionvid: { key: string; provider: BillableProvider } | null = null;
function billableProviders(): Record<string, BillableProvider> {
  const mode = providerMode();
  if (mode === "motionvid") {
    const capped = cappedRiskConfig(process.env);
    const apiKey = process.env.MOTIONVID_API_KEY ?? "";
    const secret = fileLinkSecret();
    if (!apiKey || !secret) return {};
    // With capped risk off nothing new is sent; the margin only shapes set-asides of new work.
    const marginPercent = capped.on ? capped.marginPercent : MAX_SAFETY_MARGIN_PERCENT;
    const resolution = (MOTIONVID_RESOLUTIONS as readonly string[]).includes(process.env.MOTIONVID_RESOLUTION ?? "") ? (process.env.MOTIONVID_RESOLUTION as MotionvidResolution) : "1080p";
    const key = [apiKey.length, marginPercent, resolution, process.env.MOTIONVID_API_BASE_URL ?? "", Boolean(process.env.MOTIONVID_WEBHOOK_SECRET)].join("|");
    if (motionvid?.key !== key) {
      const base = siteUrl();
      motionvid = {
        key,
        provider: createMotionvidBillable({
          apiKey,
          marginPercent,
          resolution,
          baseUrl: process.env.MOTIONVID_API_BASE_URL || undefined,
          webhookUrl: process.env.MOTIONVID_WEBHOOK_SECRET ? `${base}/api/webhooks/video` : null,
          imageUrl(ref) {
            // Valid long enough for Motionvid to copy it when the job starts.
            const token = signFileLink(secret, ref.key, Math.floor(Date.now() / 1000) + 6 * 3600);
            const ext = ref.contentType === "image/png" ? "png" : ref.contentType === "image/webp" ? "webp" : "jpg";
            return `${base}/api/media/${token}/reference.${ext}`;
          },
        }),
      };
    }
    return { motionvid: motionvid.provider };
  }
  if (process.env.VERCEL_ENV === "production" || mode !== "mock") return {};
  mock ??= createCappedMockProvider({ sampleUrl: `${(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "")}/samples/compound.mp4` });
  return { mock };
}

/**
 * The billing engine's spending decision (capped-risk Motionvid included when switched on).
 * On Vercel a finished Motionvid video can only be kept with Blob storage, so without it
 * nothing new is sent.
 */
const billingSpending = (provider: string, operation: Parameters<typeof billingSpendingDecision>[1]): SpendingDecision => {
  if (provider === "motionvid" && process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN) {
    return { ok: false, code: "spending_path_disabled", reason: "Blob storage is not connected, so finished videos can't be stored." };
  }
  return billingSpendingDecision(provider, operation, process.env);
};

/**
 * The provider the chat makes videos with on the billing engine, or null when the
 * chat stays on the old studio-credit path: the ledger must be installed and a
 * billable provider must be allowed to start new videos.
 */
/** Whether new chat videos may go to a billable provider, from configuration alone (no database call). */
export function chatEngineConfigured(): boolean {
  const providers = billableProviders();
  const name = providers.motionvid ? "motionvid" : providers.mock ? "mock" : null;
  return Boolean(name && billingSpending(name, "generate").ok);
}

export async function chatEngine(): Promise<{ provider: string; minimum: { motion: number; graphic: number; export: number } } | null> {
  const providers = billableProviders();
  const name = providers.motionvid ? "motionvid" : providers.mock ? "mock" : null;
  if (!name || !billingSpending(name, "generate").ok) return null;
  if (!(await billingReady())) return null;
  const decision = billingSpending(name, "generate");
  const margin = decision.ok && decision.control.kind === "estimate_margin" ? decision.control.marginPercent : 0;
  // The least a new video needs available: what is set aside before it is sent (export: the
  // shortest video's quarter-minute plus the margin).
  const minimum =
    name === "motionvid"
      ? { motion: withMargin(MOTIONVID_MIN_CREDITS_MULTI_SCENE, margin), graphic: withMargin(MOTIONVID_FLAT_ESTIMATE_GRAPHIC, margin), export: withMargin(1, margin) }
      : { motion: 1, graphic: 1, export: 1 };
  return { provider: name, minimum };
}

/** A provider webhook for a billing-engine job: re-read it now (settle and deliver without waiting for the sweep). */
export async function refreshBillingJob(provider: string, providerJobId: string): Promise<boolean> {
  const op = await rpc<{ id: string } | null>("server_billing_operation_by_job", { p_provider: provider, p_provider_job_id: providerJobId }).catch(() => null);
  if (!op) return false;
  await getOrchestrator().refresh(op.id);
  return true;
}

export function getOrchestrator(): Orchestrator {
  return createOrchestrator({
    rpc,
    providers: billableProviders(),
    spending: billingSpending,
    notify: (subject, body) => notifyOps(subject, body, "billing"),
    async saveArtifact(key, artifact) {
      const res = await fetch(artifact.url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(240_000) });
      if (!res.ok || !res.body) return null;
      return saveResult(key, res.body, "video/mp4");
    },
  });
}

/** Background work: retry stored payment events, send due renewal reminders, then follow billable jobs. */
export async function billingSweep() {
  if (!(await billingReady())) return { skipped: "billing schema not installed" };
  const deps = billingEventDeps();
  const events = await retryPendingEvents(deps);
  const reminders = await sendRenewalReminders(deps);
  const jobs = await getOrchestrator().sweep();
  return { events, reminders, jobs };
}

// ── Subscriptions (through the selected payment provider) ───────────────────

export type PlanActionResult = { ok: true; url?: string } | { ok: false; status: number; code: string; message: string };

/** A subscription that still renews or can recover: a second plan can't be bought next to it. */
const LIVE = ["trialing", "active", "past_due", "unpaid", "paused"];

const httpsUrl = (url: string) => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

/** What the signed-in customer can do with their plan right now. */
export function planActions(sub: BillingSubscription | null) {
  const { provider } = paymentSelection();
  const ours = Boolean(provider && sub && sub.provider === provider.name);
  return {
    /** Buy a plan (no live subscription yet). */
    subscribe: Boolean(provider) && !(sub && LIVE.includes(sub.status)),
    upgrade: ours && Boolean(provider?.capabilities.immediateProratedUpgrade) && ["active", "trialing"].includes(sub!.status) && !sub!.cancel_at_period_end,
    cancel: ours && LIVE.includes(sub!.status) && !sub!.cancel_at_period_end,
    /** Update the payment method, see invoices (on the provider's own page). */
    manage: ours && Boolean(sub!.customer_ref),
  };
}

/**
 * A provider-hosted checkout for a ready plan, where the customer authorizes the
 * first payment and a stored payment method (card details never reach Era).
 * Credits are granted only when the provider confirms the payment by webhook.
 */
export async function startPlanCheckout(user: { id: string; email: string | null }, planId: string, origin: string): Promise<PlanActionResult> {
  const plan = planById(billingPlans(), planId);
  if (!plan?.ready || !plan.priceRef) return { ok: false, status: 409, code: "plan_unavailable", message: "This plan isn't available yet." };
  const { provider } = paymentSelection();
  if (!provider) return { ok: false, status: 503, code: "payments_unconfigured", message: "Plans aren't on sale yet." };
  if (!(await billingReady())) return { ok: false, status: 503, code: "billing_not_ready", message: "Plans aren't on sale yet." };
  const sub = (await getBillingSummary(user.id))?.subscription;
  if (sub && LIVE.includes(sub.status)) {
    return { ok: false, status: 409, code: "already_subscribed", message: "You already have a plan. Choose an upgrade instead." };
  }
  try {
    const { url } = await provider.startSubscription({
      userId: user.id,
      email: user.email,
      planId: plan.id,
      priceRef: plan.priceRef,
      successUrl: `${origin}/settings?tab=billing&checkout=plan`,
      cancelUrl: `${origin}/pricing`,
      // Repeated clicks within ten minutes get the same checkout, never a second one.
      idempotencyKey: `subscribe:${user.id}:${plan.id}:${Math.floor(Date.now() / 600_000)}`,
    });
    if (!httpsUrl(url)) throw new Error("checkout URL isn't https");
    return { ok: true, url };
  } catch (err) {
    console.error("[billing] checkout failed:", (err as Error).message);
    return { ok: false, status: 502, code: "checkout_failed", message: "We couldn't start checkout. Please try again in a moment." };
  }
}

/**
 * Upgrade: Era records the request first, then asks the provider to switch the
 * price and charge the prorated difference now. Credits for the difference are
 * granted only when that payment is confirmed (webhook).
 */
export async function requestUpgrade(user: { id: string }, planId: string): Promise<PlanActionResult> {
  const plans = billingPlans();
  const sub = (await getBillingSummary(user.id))?.subscription ?? null;
  const { provider } = paymentSelection();
  if (!sub || !provider || !planActions(sub).upgrade) {
    return { ok: false, status: 409, code: "upgrade_unavailable", message: "Upgrades need an active plan that isn't set to end." };
  }
  const target = planById(plans, planId);
  if (!target?.ready || !target.priceRef || !upgradesFrom(plans, sub.plan_id).some((p) => p.id === target.id)) {
    return { ok: false, status: 409, code: "not_an_upgrade", message: "That plan isn't an available upgrade." };
  }
  const change = await rpc<{ ok: boolean; change_id?: string }>("server_billing_request_plan_change", {
    p_user_id: user.id, p_provider: sub.provider, p_subscription_ref: sub.ref, p_to_plan_id: target.id, p_actor: `user:${user.id}`,
  });
  if (!change.ok || !change.change_id) return { ok: false, status: 409, code: "subscription_not_found", message: "We couldn't find your plan." };
  try {
    await provider.changePlan({ subscriptionRef: sub.ref, priceRef: target.priceRef, idempotencyKey: `plan_change:${change.change_id}` });
  } catch (err) {
    if (err instanceof ProviderRequestError && err.definite) {
      await rpc("server_billing_fail_plan_change", { p_change_id: change.change_id, p_detail: `The provider refused it: ${err.message}` });
      return { ok: false, status: 502, code: "upgrade_failed", message: "The upgrade didn't go through. You haven't been charged." };
    }
    // We can't tell whether the provider applied it. The request stays open so a real upgrade payment still matches.
    return { ok: false, status: 502, code: "upgrade_unknown", message: "We couldn't confirm the upgrade. Check your email for a receipt before trying again." };
  }
  return { ok: true };
}

/** Cancels at the end of the paid period. Nothing is refunded automatically; the webhook confirms it. */
export async function cancelPlan(user: { id: string }): Promise<PlanActionResult> {
  const sub = (await getBillingSummary(user.id))?.subscription ?? null;
  if (!sub || !LIVE.includes(sub.status)) return { ok: false, status: 409, code: "no_plan", message: "You don't have a plan to cancel." };
  if (sub.cancel_at_period_end) return { ok: true };
  const { provider } = paymentSelection();
  if (!provider || !planActions(sub).cancel) {
    return { ok: false, status: 503, code: "cancel_unavailable", message: `We can't cancel online right now. Email ${site.contactEmail} and we'll cancel it for you.` };
  }
  try {
    await provider.cancelAtPeriodEnd({ subscriptionRef: sub.ref, idempotencyKey: `cancel:${sub.ref}:${sub.current_period_end ?? "none"}` });
  } catch (err) {
    console.error("[billing] cancel failed:", (err as Error).message);
    return { ok: false, status: 502, code: "cancel_failed", message: `We couldn't cancel just now. Please try again, or email ${site.contactEmail}.` };
  }
  return { ok: true };
}

/** A fresh link to the provider's own page for the payment method and invoices. */
export async function paymentManagementUrl(userId: string, returnUrl: string): Promise<string | null> {
  const sub = (await getBillingSummary(userId))?.subscription ?? null;
  const { provider } = paymentSelection();
  if (!sub?.customer_ref || !provider || !planActions(sub).manage) return null;
  try {
    const url = await provider.manageUrl({ customerRef: sub.customer_ref, returnUrl });
    return httpsUrl(url) ? url : null;
  } catch (err) {
    console.error("[billing] manage link failed:", (err as Error).message);
    return null;
  }
}
