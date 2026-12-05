import type { PaymentReason } from "./payments/types.ts";
import { paidWelcome } from "../email/welcome.ts";

/**
 * Customer emails about their plan: a welcome after the first payment, renewal
 * reminders, failed payments, a missing payment method and cancellation. Plain text with facts only, and no
 * promises about credits or refunds (those policies are the owner's to set).
 * Each notice has a dedupe key, and the ledger sends a key at most once, so
 * repeated webhooks or sweeps never send it twice.
 */

export type NoticeKind = "welcome" | "renewal_reminder" | "payment_failed" | "payment_method_needed" | "plan_cancelled";
export type Notice = {
  kind: NoticeKind;
  key: string;
  subject: string;
  text: string;
  details: Record<string, unknown>;
  /** Optional HTML body and sender (the welcome email); the others are plain text from EMAIL_FROM. */
  html?: string;
  from?: string;
  replyTo?: string;
};

/** Options passed to the email sender alongside the plain-text body. */
export type EmailOptions = { html?: string; from?: string; replyTo?: string };

/** The UTC calendar day of a timestamp (dedupe keys and emails use UTC). */
const utcDay = (iso: string) => new Date(iso).toISOString().slice(0, 10);

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export function formatMoney(cents: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

const plan = (name: string | null) => (name ? `Era ${name} plan` : "Era plan");
const body = (...paragraphs: (string | null | false)[]) => `${paragraphs.filter(Boolean).join("\n\n")}\n\nEra AI`;

/**
 * After the first payment for a subscription goes through: one welcome per
 * subscription, however many times the payment is delivered.
 */
export function planWelcome(o: { provider: string; subscriptionRef: string; planName: string | null; appUrl: string; from: string; replyTo: string }): Notice {
  const w = paidWelcome({ planName: o.planName, appUrl: o.appUrl });
  return {
    kind: "welcome",
    key: `welcome:${o.provider}:${o.subscriptionRef}`,
    subject: w.subject,
    text: w.text,
    html: w.html,
    from: o.from,
    replyTo: o.replyTo,
    details: { provider: o.provider, subscription: o.subscriptionRef },
  };
}

/**
 * Before an automatic renewal. `charge` is the provider's amount due when it sent
 * one, otherwise the configured plan price (worded as the plan price, since tax
 * may be added at payment).
 */
export function renewalReminder(o: {
  provider: string;
  subscriptionRef: string;
  planName: string | null;
  renewsAt: string;
  charge: { source: "provider"; cents: number; currency: string } | { source: "plan"; cents: number; interval: "month" | "year" | null } | null;
  billingUrl: string;
}): Notice {
  const charge =
    o.charge?.source === "provider"
      ? `The amount due is ${formatMoney(o.charge.cents, o.charge.currency)}, charged automatically to your saved payment method.`
      : o.charge?.source === "plan"
        ? `The plan price is ${formatMoney(o.charge.cents)}${o.charge.interval ? ` per ${o.charge.interval}` : ""}, charged automatically to your saved payment method.`
        : "It's charged automatically to your saved payment method.";
  return {
    kind: "renewal_reminder",
    key: `renewal_reminder:${o.provider}:${o.subscriptionRef}:${utcDay(o.renewsAt)}`,
    subject: `Your ${plan(o.planName)} renews on ${formatDate(o.renewsAt)}`,
    text: body(
      `Your ${plan(o.planName)} renews automatically on ${formatDate(o.renewsAt)}.`,
      charge,
      "Your new allowance is added once that payment goes through.",
      `To cancel, or to change your payment method, go to ${o.billingUrl}`,
    ),
    details: { provider: o.provider, subscription: o.subscriptionRef, renews_at: o.renewsAt },
  };
}

/**
 * A failed renewal or upgrade payment. One email when it first fails and one when
 * the provider stops retrying, however many attempts happen in between. Failed
 * first payments aren't emailed: the customer is on the checkout page and sees it.
 */
export function paymentFailedNotice(o: {
  provider: string;
  paymentRef: string;
  reason: Exclude<PaymentReason, "initial">;
  final: boolean;
  nextRetryAt: string | null;
  planName: string | null;
  billingUrl: string;
}): Notice {
  const key = `payment_failed:${o.provider}:${o.paymentRef}:${o.final ? "final" : "first"}`;
  const details = { provider: o.provider, payment: o.paymentRef, reason: o.reason, final: o.final };
  if (o.reason === "plan_change") {
    return {
      kind: "payment_failed",
      key,
      details,
      subject: "Your plan upgrade payment didn't go through",
      text: body(
        "The payment for your plan upgrade didn't go through, so no extra allowance was added.",
        `You can update your payment method and try again at ${o.billingUrl}`,
      ),
    };
  }
  if (o.final) {
    return {
      kind: "payment_failed",
      key,
      details,
      subject: `We couldn't take the payment for your ${plan(o.planName)}`,
      text: body(
        `We couldn't take the renewal payment for your ${plan(o.planName)}, and we won't try again automatically.`,
        "Nothing new is added to your allowance until a payment succeeds.",
        `To continue your plan, update your payment method or choose a plan again at ${o.billingUrl}`,
      ),
    };
  }
  return {
    kind: "payment_failed",
    key,
    details,
    subject: `Your payment for your ${plan(o.planName)} didn't go through`,
    text: body(
      `We tried to charge your saved payment method for your ${plan(o.planName)}, but the payment didn't go through.`,
      o.nextRetryAt && `We'll try again on ${formatDate(o.nextRetryAt)}.`,
      "Nothing new is added to your allowance until a payment succeeds.",
      `To avoid an interruption, update your payment method at ${o.billingUrl}`,
    ),
  };
}

/** The saved payment method was removed while the plan still renews. */
export function paymentMethodNeeded(o: { provider: string; subscriptionRef: string; planName: string | null; at: string; billingUrl: string }): Notice {
  return {
    kind: "payment_method_needed",
    key: `payment_method_needed:${o.provider}:${o.subscriptionRef}:${utcDay(o.at)}`,
    subject: `Add a payment method to keep your ${plan(o.planName)}`,
    text: body(
      `There's no saved payment method for your ${plan(o.planName)} any more, so its next renewal can't be charged.`,
      `Add one at ${o.billingUrl}`,
    ),
    details: { provider: o.provider, subscription: o.subscriptionRef },
  };
}

/** Cancellation confirmed: either set to end at the period's end, or ended. */
export function planCancelled(o: { provider: string; subscriptionRef: string; planName: string | null; endsAt: string | null; ended: boolean; billingUrl: string }): Notice {
  if (o.ended) {
    return {
      kind: "plan_cancelled",
      key: `plan_cancelled:${o.provider}:${o.subscriptionRef}:ended`,
      subject: `Your ${plan(o.planName)} has ended`,
      text: body(`Your ${plan(o.planName)} has ended and won't be charged again.`, `You can choose a plan again at any time at ${o.billingUrl}`),
      details: { provider: o.provider, subscription: o.subscriptionRef, ended: true },
    };
  }
  return {
    kind: "plan_cancelled",
    key: `plan_cancelled:${o.provider}:${o.subscriptionRef}:scheduled:${o.endsAt ? utcDay(o.endsAt) : "unknown"}`,
    subject: `Your ${plan(o.planName)} won't renew`,
    text: body(
      `Your ${plan(o.planName)} is cancelled and won't renew, so it won't be charged again.`,
      o.endsAt && `It stays active until ${formatDate(o.endsAt)}.`,
      `Your billing details are at ${o.billingUrl}`,
    ),
    details: { provider: o.provider, subscription: o.subscriptionRef, ends_at: o.endsAt },
  };
}
