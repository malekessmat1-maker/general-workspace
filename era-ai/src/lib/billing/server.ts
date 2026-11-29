import "server-only";
import { site } from "@/content/site";
import { convexSiteUrl, onConvex } from "@/lib/backend";
import { notifyOps } from "@/lib/notify";
import { serverRpc } from "@/lib/supabase/server";
import { sendCustomerEmail } from "./customer-email";
import type { KashierProvider } from "./kashier-billing";
import { configuredProvider, selectPaymentProvider, type ProviderRuntime, type ProviderSelection } from "./payments/registry";
import { ProviderRequestError } from "./payments/types";
import { planById, resolvePlans, upgradesFrom, type ResolvedPlan } from "./plans";
import type { Rpc } from "./rpc";
import { parseNoticeDays, retryPendingEvents, sendRenewalReminders, type EventDeps } from "./subscription-events";
import { tooCloseToRenewalForUpgrade } from "./upgrade-window";

/**
 * Server wiring for billing: plans from trusted configuration, the ledger's
 * token-gated database functions and the selected payment provider's adapter
 * (Stripe, once its keys are set). Nothing here is reachable from the
 * browser except through the API routes, which check the signed-in user first.
 */

const rpc: Rpc = (fn, args) => serverRpc(fn, args);

export const billingPlans = (): ResolvedPlan[] => resolvePlans(process.env);

/** The payment provider plans are sold through, or why there is none. */
const runtime: ProviderRuntime = {
  kashier: () => ({
    deps: billingEventDeps(),
    siteUrl: site.url,
    // On Convex, Kashier reports straight to the deployment's HTTP action (the Next.js route would only forward it).
    webhookUrl: onConvex() && convexSiteUrl() ? `${convexSiteUrl()}/kashier/webhook` : undefined,
  }),
};

export const paymentSelection = (): ProviderSelection => selectPaymentProvider(process.env, runtime);

/** The provider a subscription was bought at, while its keys are still set (it may no longer sell new plans). */
export const providerFor = (name: string | null | undefined) => (name ? configuredProvider(process.env, name, runtime) : null);

/** Kashier, when configured: its webhook and the renewal cron use it. */
export const kashierProvider = () => providerFor("kashier") as KashierProvider | null;

/** What the browser may know about a plan (no provider price ids). */
export type PublicPlan = Pick<ResolvedPlan, "id" | "name" | "priceCents" | "interval" | "credits" | "blurb" | "recommended" | "ready">;
export const publicPlan = (p: ResolvedPlan): PublicPlan => ({
  id: p.id, name: p.name, priceCents: p.priceCents, interval: p.interval, credits: p.credits, blurb: p.blurb, recommended: p.recommended, ready: p.ready,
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

/** Background work: retry stored payment events and send due renewal reminders. */
export async function billingSweep() {
  if (!(await billingReady())) return { skipped: "billing schema not installed" };
  const deps = billingEventDeps();
  const events = await retryPendingEvents(deps);
  const reminders = await sendRenewalReminders(deps);
  return { events, reminders };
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
  const own = providerFor(sub?.provider);
  const ours = Boolean(own && sub);
  const kashier = own?.name === "kashier";
  return {
    /** Buy a plan (no live subscription yet). */
    subscribe: Boolean(provider) && !(sub && LIVE.includes(sub.status)),
    upgrade: ours && provider?.name === own!.name && Boolean(own!.capabilities.immediateProratedUpgrade) && ["active", "trialing"].includes(sub!.status) && !sub!.cancel_at_period_end,
    cancel: ours && LIVE.includes(sub!.status) && !sub!.cancel_at_period_end,
    /**
     * Stripe: the Customer Portal (payment method, invoices). Kashier has no such page: a plan whose
     * renewal is unpaid gets "update card and pay" instead.
     */
    manage: ours && (kashier ? ["past_due", "unpaid"].includes(sub!.status) : Boolean(sub!.customer_ref)),
    manageKind: kashier ? ("update_card" as const) : ("portal" as const),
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
      // Re-subscribing reuses the customer Stripe already has, instead of creating a second one.
      customerRef: provider.name === "stripe" && sub?.provider === "stripe" ? sub.customer_ref : null,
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
  const provider = providerFor(sub?.provider);
  if (!sub || !provider || !planActions(sub).upgrade) {
    return { ok: false, status: 409, code: "upgrade_unavailable", message: "Upgrades need an active plan that isn't set to end." };
  }
  const target = planById(plans, planId);
  if (!target?.ready || !target.priceRef || !upgradesFrom(plans, sub.plan_id).some((p) => p.id === target.id)) {
    return { ok: false, status: 409, code: "not_an_upgrade", message: "That plan isn't an available upgrade." };
  }
  if (tooCloseToRenewalForUpgrade(sub.current_period_end)) {
    return { ok: false, status: 409, code: "upgrade_too_close_to_renewal", message: "Your plan renews within a day, so upgrading now would cost almost nothing for a full month of the new plan's credits. It'll upgrade automatically at renewal — or wait until then to upgrade sooner for the new price." };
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
  const provider = providerFor(sub.provider);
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

/**
 * Stripe: a fresh Customer Portal link (payment method, invoices, cancel). Kashier: a hosted checkout
 * that pays the unpaid renewal and saves the new card.
 */
export async function paymentManagementUrl(user: { id: string; email: string | null }, returnUrl: string): Promise<string | null> {
  const sub = (await getBillingSummary(user.id))?.subscription ?? null;
  const provider = providerFor(sub?.provider);
  if (!sub || !provider || !planActions(sub).manage) return null;
  try {
    const url =
      provider.name === "kashier"
        ? (await (provider as KashierProvider).recoveryCheckout({ userId: user.id, email: user.email, subscriptionRef: sub.ref, returnUrl })).url
        : sub.customer_ref
          ? await provider.manageUrl({ customerRef: sub.customer_ref, returnUrl })
          : null;
    return url && httpsUrl(url) ? url : null;
  } catch (err) {
    console.error("[billing] manage link failed:", (err as Error).message);
    return null;
  }
}
