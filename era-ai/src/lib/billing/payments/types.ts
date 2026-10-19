/**
 * The payment-provider contract. Era's ledger never depends on a particular
 * provider: an adapter turns the provider's SIGNED webhooks into the normalized
 * events below and performs a few hosted actions (checkout, plan change,
 * cancellation, payment-method management). Card details are always entered on
 * the provider's own page or fields and never reach Era.
 *
 * Stripe (stripe.ts) is the provider Era sells plans through, once its keys are
 * set; the simulator (mock.ts) runs in tests and local development.
 */

/**
 * incomplete: the first payment isn't done yet · past_due: a renewal failed and the
 * provider is retrying · unpaid: retries ran out · canceled: ended after it had
 * started · expired: never started (the first payment wasn't completed in time).
 */
export type SubscriptionStatus = "incomplete" | "trialing" | "active" | "past_due" | "unpaid" | "paused" | "canceled" | "expired";

export const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = ["incomplete", "trialing", "active", "past_due", "unpaid", "paused", "canceled", "expired"];

/** Why a payment was taken. "plan_change" is the prorated charge for an upgrade Era requested. */
export type PaymentReason = "initial" | "renewal" | "plan_change";

type Base = {
  /** The provider's unique event id (Era stores and processes each one once). */
  id: string;
  /** When the provider made the change. For subscription events it orders updates: an older one is ignored. */
  occurredAt: string;
};

export type BillingEvent =
  | (Base & {
      kind: "subscription";
      subscription: {
        ref: string;
        customerRef: string | null;
        /** Era account id from the metadata Era attached at checkout (never from the browser). */
        userId: string | null;
        /** Plan id from the same metadata, as a cross-check. */
        planHint: string | null;
        priceRef: string | null;
        status: SubscriptionStatus;
        currentPeriodEnd: string | null;
        cancelAtPeriodEnd: boolean;
        endedAt: string | null;
        paymentMethod: "present" | "missing" | "unknown";
      };
    })
  /** Only for a payment the provider CONFIRMS as paid (never pending, authorized-only or scheduled). */
  | (Base & {
      kind: "payment_succeeded";
      payment: {
        ref: string;
        subscriptionRef: string;
        userId: string | null;
        planHint: string | null;
        reason: PaymentReason;
        currency: string;
        subtotalCents: number;
        discountCents: number;
        totalCents: number;
        testMode: boolean;
        paidAt: string;
      };
    })
  | (Base & {
      kind: "payment_failed";
      failure: {
        paymentRef: string;
        subscriptionRef: string;
        reason: PaymentReason;
        attempt: number;
        amountCents: number | null;
        currency: string | null;
        code: string | null;
        nextRetryAt: string | null;
        /** No more automatic retries. */
        final: boolean;
      };
    })
  | (Base & { kind: "payment_refunded"; refund: { paymentRef: string; refundedCents: number; full: boolean } })
  | (Base & { kind: "payment_disputed"; dispute: { paymentRef: string; status: "opened" | "won" | "lost"; amountCents: number | null } })
  | (Base & { kind: "renewal_upcoming"; renewal: { subscriptionRef: string; renewsAt: string; amountCents: number | null; currency: string | null } })
  | (Base & { kind: "payment_method_updated"; method: { subscriptionRef: string | null; customerRef: string | null; status: "present" | "missing" } });

/** A webhook whose signature (and timestamp) checked out. */
export type VerifiedWebhook = { events: BillingEvent[] };

/** What a provider must offer before Era can sell subscriptions through it. */
export type PaymentCapabilities = {
  /** Charges the customer's securely stored payment method every period after one initial authorization. */
  recurringStoredPaymentMethod: boolean;
  /** Card details are entered on the provider's page or fields and never sent to Era. */
  hostedPaymentEntry: boolean;
  /** Every webhook is signed and can be verified (with replay protection). */
  signedWebhooks: boolean;
  /** Webhooks for successful payments (initial, renewal, upgrade), with an id per payment. */
  paymentSucceededEvents: boolean;
  /** Webhooks for failed payments, with retry information. */
  paymentFailedEvents: boolean;
  /** Automatic retries of failed renewals (dunning). */
  failedPaymentRetries: boolean;
  /** Webhooks for subscription changes (status, period end, cancellation). */
  subscriptionEvents: boolean;
  /** Webhooks for full and partial refunds, tied to the original payment. */
  refundEvents: boolean;
  /** Webhooks for disputes / chargebacks. */
  disputeEvents: boolean;
  /** Customers can cancel (at period end) through the API or a hosted page. */
  cancellation: boolean;
  /** Customers can replace their stored payment method on a provider-hosted page. */
  paymentMethodUpdate: boolean;
  /** API requests accept idempotency keys. */
  idempotencyKeys: boolean;
  /** A test mode that never moves real money. */
  testMode: boolean;
  /** Optional: upgrades charged immediately with proration. Without it, Era doesn't offer upgrades. */
  immediateProratedUpgrade: boolean;
  /** Optional: a webhook before each renewal. Era also sends its own renewal reminders. */
  upcomingRenewalEvents: boolean;
};

export const REQUIRED_CAPABILITIES: readonly (keyof PaymentCapabilities)[] = [
  "recurringStoredPaymentMethod",
  "hostedPaymentEntry",
  "signedWebhooks",
  "paymentSucceededEvents",
  "paymentFailedEvents",
  "failedPaymentRetries",
  "subscriptionEvents",
  "refundEvents",
  "disputeEvents",
  "cancellation",
  "paymentMethodUpdate",
  "idempotencyKeys",
  "testMode",
];

export function checkCapabilities(c: PaymentCapabilities): { ok: boolean; missing: (keyof PaymentCapabilities)[] } {
  const missing = REQUIRED_CAPABILITIES.filter((k) => !c[k]);
  return { ok: missing.length === 0, missing };
}

/**
 * Thrown by an adapter when a request failed. `definite` means the provider
 * certainly did not act on it (it refused the request); otherwise the outcome is
 * unknown (timeout, network error, server error) and Era must not assume either way.
 */
export class ProviderRequestError extends Error {
  readonly definite: boolean;
  constructor(message: string, definite: boolean) {
    super(message);
    this.name = "ProviderRequestError";
    this.definite = definite;
  }
}

/** One provider's adapter. All calls run on the server with the provider's secret keys. */
export interface PaymentProvider {
  readonly name: string;
  readonly capabilities: PaymentCapabilities;
  /** Verifies the signature and timestamp; null when the delivery isn't authentic. */
  verifyWebhook(rawBody: string, headers: { get(name: string): string | null }, nowSeconds?: number): VerifiedWebhook | null;
  /** A provider-hosted page where the customer authorizes the first payment and a stored payment method. */
  startSubscription(input: { userId: string; email: string | null; customerRef?: string | null; planId: string; priceRef: string; successUrl: string; cancelUrl: string; idempotencyKey: string }): Promise<{ url: string }>;
  /** Moves the subscription to another price and charges the prorated difference now (when supported). */
  changePlan(input: { subscriptionRef: string; priceRef: string; idempotencyKey: string }): Promise<void>;
  /** Cancels at the end of the paid period; nothing is refunded automatically. */
  cancelAtPeriodEnd(input: { subscriptionRef: string; idempotencyKey: string }): Promise<void>;
  /** A provider-hosted page to update the payment method, see invoices or cancel. */
  manageUrl(input: { customerRef: string; returnUrl: string }): Promise<string>;
}
