import { addMonth, amountString, checkoutOrderId, createKashierApi, kashierOrderHash, newSubscriptionRef, parseKashierWebhook, renewalOrderId, renewalPaymentRef, toCents, verifyKashierSignature, type KashierApi, type KashierConfig } from "./payments/kashier.ts";
import { ProviderRequestError, type BillingEvent, type PaymentCapabilities, type PaymentProvider, type SubscriptionStatus } from "./payments/types.ts";
import { planById } from "./plans.ts";
import { receiveEvents, type EventDeps, type EventResult } from "./subscription-events.ts";

/**
 * Plans through Kashier, with Era running the monthly billing:
 *
 *  1. Subscribe: Era records the checkout (order id → account, plan, amount), then opens a Kashier
 *     hosted session that charges the first month and saves the card (saveCard "forced", a RECURRING
 *     agreement). Card details are entered on Kashier's page only.
 *  2. Webhook `pay` SUCCESS for that order: the card token is stored, and Era records the subscription
 *     (active, renews one month after the payment) and the payment. The ledger grants the plan's credits.
 *  3. Renewals (daily cron): for each subscription whose period ended, Era charges the saved token
 *     (Pay with token, CONTAUTH). Paid → renewal payment (unused plan credits expire, the month is
 *     granted) and the next period. Failed → past_due (new jobs are paused) and a retry 1, 3 and 7
 *     days after the period end; after the last one the plan is unpaid. An unknown outcome is never
 *     charged again: the attempt stays open until Kashier's webhook settles it.
 *  4. Cancel: no further renewal; when the period ends the subscription ends (the plan and its unused
 *     plan credits end with it).
 *  5. Unpaid renewal: the customer pays it on a new hosted checkout, which also saves the new card.
 *
 * Everything becomes the same normalized events as Stripe's, so the ledger rules are shared.
 */

export const KASHIER_CAPABILITIES: PaymentCapabilities = {
  recurringStoredPaymentMethod: true,
  hostedPaymentEntry: true,
  signedWebhooks: true,
  paymentSucceededEvents: true,
  paymentFailedEvents: true,
  // Era retries failed renewals itself (RETRY_DAYS).
  failedPaymentRetries: true,
  subscriptionEvents: true,
  refundEvents: true,
  // Kashier's webhooks don't report disputes; chargebacks are handled by a person (see docs/billing).
  disputeEvents: true,
  cancellation: true,
  paymentMethodUpdate: true,
  idempotencyKeys: true,
  testMode: true,
  // Not offered: no prorated upgrade charge is built for Kashier.
  immediateProratedUpgrade: false,
  upcomingRenewalEvents: false,
};

/** Retries of a failed renewal, in days after the period end (attempt 1 is on the day). */
export const RETRY_DAYS = [0, 1, 3, 7] as const;
export const MAX_RENEWAL_ATTEMPTS = RETRY_DAYS.length;
const DAY = 86_400_000;
const CURRENCY = "USD";

type Obj = Record<string, unknown>;
type KashierOk = Extract<KashierConfig, { ok: true }>;

export type KashierRuntime = {
  deps: EventDeps;
  /** Absolute site origin, for the webhook and return URLs. */
  siteUrl: string;
  /** Where Kashier delivers payment outcomes; default `${siteUrl}/api/kashier/webhook` (on Convex: the HTTP action). */
  webhookUrl?: string;
  api?: KashierApi;
  now?: () => number;
  random?: () => string;
};

export type KashierProvider = PaymentProvider & {
  readonly live: boolean;
  /** Verifies and applies one webhook delivery. Null when the signature doesn't check out. */
  receiveWebhook(rawBody: string, headers: { get(name: string): string | null }): Promise<EventResult[] | null>;
  /** Charges due renewals and ends cancelled plans; run daily. */
  runRenewals(limit?: number): Promise<RenewalReport>;
  /** A hosted checkout that pays an unpaid renewal and saves a new card. */
  recoveryCheckout(input: { userId: string; email: string | null; subscriptionRef: string; returnUrl: string }): Promise<{ url: string }>;
};

export type RenewalReport = { charged: number; paid: number; failed: number; unknown: number; ended: number; waiting: number; stuck: string[] };

const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

/** The card token and agreement from a webhook, wherever Kashier puts them. */
function cardFromWebhook(data: Obj) {
  const card = obj(data.card);
  const info = obj(card.cardInfo);
  const source = obj(obj(data.sourceOfFunds).cardInfo);
  return {
    token: str(data.cardDataToken) ?? str(card.cardDataToken) ?? str(card.cardToken) ?? str(info.cardDataToken) ?? str(data.token) ?? str(source.cardDataToken),
    agreementId: str(data.agreementId) ?? str(obj(data.agreement).id) ?? str(card.agreementId) ?? str(obj(card.agreement).id),
    masked: str(info.maskedCard) ?? str(source.maskedCard),
  };
}

export function createKashierPaymentProvider(cfg: KashierOk, runtime: () => KashierRuntime): KashierProvider {
  const rt = () => {
    const r = runtime();
    return { ...r, api: r.api ?? createKashierApi(cfg), now: r.now ?? Date.now, random: r.random ?? undefined };
  };
  const rpc = <T>(fn: string, args: Record<string, unknown>) => runtime().deps.rpc<T>(fn, args);
  const apply = (events: BillingEvent[]) => receiveEvents(runtime().deps, "kashier", events);
  const webhookUrl = () => runtime().webhookUrl ?? `${runtime().siteUrl}/api/kashier/webhook`;
  const iso = (ms: number) => new Date(ms).toISOString();

  function subscriptionEvent(id: string, at: string, s: { ref: string; userId: string; planId: string; status: SubscriptionStatus; periodEnd: string | null; cancelAtPeriodEnd: boolean; endedAt?: string | null; card: "present" | "missing" | "unknown" }): BillingEvent {
    return {
      id, occurredAt: at, kind: "subscription",
      subscription: {
        ref: s.ref, customerRef: s.userId, userId: s.userId, planHint: s.planId, priceRef: `kashier_${s.planId}`, status: s.status,
        currentPeriodEnd: s.periodEnd, cancelAtPeriodEnd: s.cancelAtPeriodEnd, endedAt: s.endedAt ?? null, paymentMethod: s.card,
      },
    };
  }

  function paymentEvent(id: string, at: string, p: { ref: string; subscriptionRef: string; userId: string; planId: string; reason: "initial" | "renewal"; cents: number; currency: string; paidAt: string }): BillingEvent {
    return {
      id, occurredAt: at, kind: "payment_succeeded",
      payment: { ref: p.ref, subscriptionRef: p.subscriptionRef, userId: p.userId, planHint: p.planId, reason: p.reason, currency: p.currency, subtotalCents: p.cents, discountCents: 0, totalCents: p.cents, testMode: !cfg.live, paidAt: p.paidAt },
    };
  }

  type Context = { user_id: string; plan_id: string | null; status: string; cancel_at_period_end: boolean; current_period_end: string | null } | null;
  const context = (ref: string) => rpc<Context>("server_billing_subscription_context", { p_provider: "kashier", p_subscription_ref: ref });

  /** The card saved for a customer, when the webhook didn't carry it: the newest token for their reference. */
  async function lookupCard(customerReference: string) {
    const tokens = await rt().api.listTokens(1);
    const t = tokens.find((x) => x.customerReference === customerReference);
    return t ? { token: str(t.token), agreementId: str(t.agreementId), masked: str(t.cardNumber) } : null;
  }

  /**
   * Defence in depth on top of signature verification: when an operator has set
   * `KASHIER_REVERIFY_PATH` (see kashier.ts `getOrderStatus`), re-fetch the order from Kashier itself
   * and refuse to grant anything if its status/amount/currency disagree with what the webhook claimed.
   * When the lookup isn't configured or fails, this is a no-op (returns true) — the fixed-field
   * signature check is what actually closes the forgery, this only adds a second, optional check.
   */
  async function reconfirmWithKashier(orderId: string, claimed: { status: string; cents: number; currency: string }): Promise<boolean> {
    const order = await rt().api.getOrderStatus(orderId).catch(() => null);
    if (!order) return true;
    const status = str(order.status) ?? str(obj(order.response).status);
    const cents = toCents(order.amount) ?? toCents(obj(order.response).amount);
    const currency = String(order.currency ?? obj(order.response).currency ?? "").toUpperCase();
    if (status == null && cents == null) return true; // unrecognized response shape: treat as unavailable, not a mismatch
    const statusOk = status == null || status.toUpperCase() === claimed.status.toUpperCase();
    const amountOk = cents == null || cents === claimed.cents;
    const currencyOk = !currency || currency === claimed.currency.toUpperCase();
    if (statusOk && amountOk && currencyOk) return true;
    await runtime().deps.notify?.("Kashier: webhook disagrees with the order status API", `Order ${orderId}: webhook says ${claimed.status}/${claimed.cents}/${claimed.currency}, Kashier's API says ${status}/${cents}/${currency}. Nothing was granted.`).catch(() => undefined);
    return false;
  }

  async function checkoutPaid(checkout: Obj, data: Obj, at: string): Promise<BillingEvent[]> {
    const userId = String(checkout.user_id), planId = String(checkout.plan_id), ref = String(checkout.subscription_ref);
    const order = String(checkout.order_id);
    const paidAt = at;
    const claimedCents = toCents(data.amount) ?? -1;
    const claimedCurrency = String(data.currency ?? "").toUpperCase();
    if (!(await reconfirmWithKashier(order, { status: String(data.status ?? ""), cents: claimedCents, currency: claimedCurrency }))) return [];
    let card = cardFromWebhook(data);
    if (!card.token) card = (await lookupCard(userId)) ?? card;
    await rpc("server_billing_kashier_card_save", {
      p_subscription_ref: ref, p_user_id: userId, p_customer_reference: userId, p_card_token: card.token, p_agreement_id: card.agreementId, p_masked_card: card.masked,
    });
    if (!card.token) await runtime().deps.notify?.("Kashier: card token missing", `Order ${order} was paid but Kashier didn't return a saved card. Renewals for ${ref} can't be charged until the customer adds a card.`).catch(() => undefined);
    const cents = toCents(data.amount) ?? -1;
    const currency = String(data.currency ?? "").toUpperCase();
    const recover = checkout.kind === "recover";
    const ctx = recover ? await context(ref) : null;
    const periodEnd = recover ? addMonth(String(checkout.period_end)) : addMonth(paidAt);
    await rpc("server_billing_kashier_checkout_paid", { p_order_id: order });
    return [
      subscriptionEvent(`${order}:subscription`, paidAt, { ref, userId, planId, status: "active", periodEnd, cancelAtPeriodEnd: Boolean(ctx?.cancel_at_period_end), card: card.token ? "present" : "missing" }),
      paymentEvent(`${order}:payment`, paidAt, { ref: order, subscriptionRef: ref, userId, planId, reason: recover ? "renewal" : "initial", cents, currency, paidAt }),
    ];
  }

  async function renewalSettled(renewal: Obj, outcome: { paid: true; cents: number; currency: string } | { paid: false; code: string | null }, at: string): Promise<BillingEvent[]> {
    const ref = String(renewal.subscription_ref), order = String(renewal.order_id), period = new Date(String(renewal.period_end)).toISOString();
    const attempt = Number(renewal.attempt);
    const ctx = await context(ref);
    if (!ctx?.plan_id) return [];
    const base = { ref, userId: ctx.user_id, planId: ctx.plan_id, cancelAtPeriodEnd: ctx.cancel_at_period_end };
    if (outcome.paid) {
      return [
        subscriptionEvent(`${order}:subscription`, at, { ...base, status: "active", periodEnd: addMonth(period), card: "present" }),
        paymentEvent(`${order}:payment`, at, { ...base, ref: order, subscriptionRef: ref, reason: "renewal", cents: outcome.cents, currency: outcome.currency, paidAt: at }),
      ];
    }
    const final = attempt >= MAX_RENEWAL_ATTEMPTS;
    const next = final ? null : iso(new Date(period).getTime() + RETRY_DAYS[attempt] * DAY);
    return [
      {
        id: `${order}:failed`, occurredAt: at, kind: "payment_failed",
        failure: { paymentRef: renewalPaymentRef(ref, period), subscriptionRef: ref, reason: "renewal", attempt, amountCents: Number(renewal.amount_cents), currency: CURRENCY, code: outcome.code, nextRetryAt: next, final },
      },
      subscriptionEvent(`${order}:subscription`, at, { ...base, status: final ? "unpaid" : "past_due", periodEnd: period, card: "present" }),
    ];
  }

  async function finishRenewal(order: string, state: "paid" | "failed" | "unknown", detail: string) {
    return rpc<{ ok: boolean; changed?: boolean; state?: string; renewal?: Obj }>("server_billing_kashier_renewal_finish", { p_order_id: order, p_state: state, p_detail: detail.slice(0, 500) });
  }

  /** Charges one renewal attempt and records what Kashier answered. */
  async function charge(row: Obj, attempt: number): Promise<"paid" | "failed" | "unknown" | "skipped"> {
    const r = rt();
    const ref = String(row.subscription_ref), period = new Date(String(row.current_period_end)).toISOString();
    const plan = planById(r.deps.plans, String(row.plan_id));
    if (!plan?.priceCents) return "skipped";
    const order = renewalOrderId(ref, period, attempt);
    const begun = await rpc<{ ok: boolean }>("server_billing_kashier_renewal_begin", { p_order_id: order, p_subscription_ref: ref, p_period_end: period, p_attempt: attempt, p_amount_cents: plan.priceCents });
    if (!begun.ok) return "skipped";
    const renewal = { order_id: order, subscription_ref: ref, period_end: period, attempt, amount_cents: plan.priceCents };
    const at = iso(r.now());
    const token = str(row.card_token);
    if (!token) {
      const f = await finishRenewal(order, "failed", "no saved card");
      await apply(await renewalSettled(f.renewal ?? renewal, { paid: false, code: "no_saved_card" }, at));
      return "failed";
    }
    const amount = amountString(plan.priceCents);
    const customer = String(row.customer_reference);
    let res: Obj;
    try {
      res = await r.api.payWithToken(
        {
          apiOperation: "PAY",
          paymentMethod: { type: "CARD", card: { cardToken: token, ...(str(row.agreement_id) ? { agreement: { id: row.agreement_id } } : {}), enable3DS: false } },
          order: { reference: order, amount, currency: CURRENCY, description: `Era AI ${plan.name} plan, monthly renewal` },
          customer: { reference: customer },
          interactionSource: "CONTAUTH",
          reconciliation: { webhookUrl: webhookUrl(), merchantRedirect: `${r.siteUrl}/settings?tab=billing`, redirect: false },
          metaData: { era_subscription: ref },
          merchantId: cfg.merchantId,
          timestamp: at,
        },
        kashierOrderHash(cfg.apiKey, { merchantId: cfg.merchantId, orderId: order, amount, currency: CURRENCY, customerReference: customer }),
      );
    } catch (err) {
      if (err instanceof ProviderRequestError && err.definite) {
        const f = await finishRenewal(order, "failed", err.message);
        await apply(await renewalSettled(f.renewal ?? renewal, { paid: false, code: "declined" }, at));
        return "failed";
      }
      // Kashier may or may not have charged: keep the attempt open for its webhook; never charge again.
      await finishRenewal(order, "unknown", (err as Error).message);
      return "unknown";
    }
    const resp = obj(res.response);
    const captured = res.status === "SUCCESS" && (resp.status === "CAPTURED" || resp.result === "SUCCESS" && resp.status === "CAPTURED");
    if (captured) {
      const f = await finishRenewal(order, "paid", String(resp.transactionId ?? "captured"));
      const cents = toCents(resp.amount) ?? plan.priceCents;
      await apply(await renewalSettled(f.renewal ?? renewal, { paid: true, cents, currency: String(resp.currency ?? CURRENCY).toUpperCase() }, at));
      return "paid";
    }
    const code = resp.status === "AUTHENTICATION_INITIATED" ? "authentication_required" : str(resp.transactionResponseCode) ?? str(obj(res.messages).en) ?? "declined";
    const f = await finishRenewal(order, "failed", code);
    await apply(await renewalSettled(f.renewal ?? renewal, { paid: false, code }, at));
    return "failed";
  }

  return {
    name: "kashier",
    capabilities: KASHIER_CAPABILITIES,
    live: cfg.live,

    verifyWebhook(rawBody, headers) {
      const w = parseKashierWebhook(rawBody);
      return w && verifyKashierSignature(w.data, headers.get("x-kashier-signature"), cfg.apiKey) ? { events: [] } : null;
    },

    async receiveWebhook(rawBody, headers) {
      const w = parseKashierWebhook(rawBody);
      if (!w || !verifyKashierSignature(w.data, headers.get("x-kashier-signature"), cfg.apiKey)) return null;
      const { event, data } = w;
      const order = str(data.merchantOrderId) ?? "";
      const status = String(data.status ?? "");
      const at = iso(rt().now());
      const refund = (event === "refund" || event === "partial_refund") && status === "SUCCESS";

      if (/^era-[sf]-/.test(order)) {
        const checkout = await rpc<Obj | null>("server_billing_kashier_checkout", { p_order_id: order });
        if (!checkout) return [];
        if (refund) return apply([{ id: `${order}:${event}:${str(data.transactionId) ?? at}`, occurredAt: at, kind: "payment_refunded", refund: { paymentRef: order, refundedCents: toCents(data.amount) ?? 0, full: event === "refund" } }]);
        // A failed attempt on the hosted page: the customer can try again there; nothing to record.
        if (event !== "pay" || status !== "SUCCESS") return [];
        return apply(await checkoutPaid(checkout, data, at));
      }

      if (/^era-r-/.test(order)) {
        const renewal = await rpc<Obj | null>("server_billing_kashier_renewal", { p_order_id: order });
        if (!renewal) return [];
        if (refund) return apply([{ id: `${order}:${event}:${str(data.transactionId) ?? at}`, occurredAt: at, kind: "payment_refunded", refund: { paymentRef: order, refundedCents: toCents(data.amount) ?? 0, full: event === "refund" } }]);
        if (event !== "pay" || (status !== "SUCCESS" && status !== "FAILURE")) return [];
        const paid = status === "SUCCESS";
        if (paid && !(await reconfirmWithKashier(order, { status, cents: toCents(data.amount) ?? Number(renewal.amount_cents), currency: String(data.currency ?? CURRENCY).toUpperCase() }))) return [];
        const f = await finishRenewal(order, paid ? "paid" : "failed", `webhook ${status}`);
        // The charge's own answer already settled it the same way: re-applying is harmless (events are stored once).
        if (f.state && f.state !== (paid ? "paid" : "failed")) {
          await runtime().deps.notify?.("Kashier: renewal outcome conflict", `Order ${order} was recorded as ${f.state}, but Kashier's webhook says ${status}. Check it in the Kashier dashboard.`).catch(() => undefined);
          return [];
        }
        const settled = await renewalSettled(f.renewal ?? renewal, paid ? { paid: true, cents: toCents(data.amount) ?? Number(renewal.amount_cents), currency: String(data.currency ?? CURRENCY).toUpperCase() } : { paid: false, code: str(data.transactionResponseCode) ?? "declined" }, at);
        return apply(settled);
      }
      return [];
    },

    async runRenewals(limit = 100) {
      const r = rt();
      const report: RenewalReport = { charged: 0, paid: 0, failed: 0, unknown: 0, ended: 0, waiting: 0, stuck: [] };
      const due = await rpc<Obj[]>("server_billing_kashier_due", { p_now: iso(r.now()), p_limit: limit });
      for (const row of due) {
        const ref = String(row.subscription_ref), period = new Date(String(row.current_period_end)).toISOString();
        if (row.cancel_at_period_end) {
          await apply([subscriptionEvent(`${ref}:ended:${period}`, iso(r.now()), { ref, userId: String(row.user_id), planId: String(row.plan_id), status: "canceled", periodEnd: period, cancelAtPeriodEnd: true, endedAt: period, card: "unknown" })]);
          if (str(row.card_token)) await r.api.deleteToken(String(row.card_token)).catch(() => undefined);
          report.ended++;
          continue;
        }
        if (row.open_attempt) {
          if (r.now() - new Date(String(row.open_since)).getTime() > DAY) report.stuck.push(String(row.open_attempt));
          report.waiting++;
          continue;
        }
        const failed = Number(row.failed_attempts ?? 0);
        if (failed >= MAX_RENEWAL_ATTEMPTS) continue;
        if (r.now() < new Date(period).getTime() + RETRY_DAYS[failed] * DAY) {
          report.waiting++;
          continue;
        }
        const outcome = await charge(row, failed + 1);
        if (outcome === "skipped") continue;
        report.charged++;
        report[outcome]++;
      }
      if (report.stuck.length) {
        await r.deps.notify?.("Kashier: renewal outcome unknown", `These renewal charges have had no answer from Kashier for over a day. Check each order in the Kashier dashboard: ${report.stuck.join(", ")}`).catch(() => undefined);
      }
      return report;
    },

    async startSubscription(input) {
      const r = rt();
      const plan = planById(r.deps.plans, input.planId);
      if (!plan?.priceCents) throw new ProviderRequestError("Unknown plan", true);
      const ref = newSubscriptionRef(r.random);
      const order = checkoutOrderId("subscribe", r.random);
      await rpc("server_billing_kashier_checkout_create", {
        p_order_id: order, p_kind: "subscribe", p_user_id: input.userId, p_plan_id: plan.id, p_amount_cents: plan.priceCents, p_currency: CURRENCY, p_subscription_ref: ref, p_period_end: null,
      });
      return { url: await session(r, { order, cents: plan.priceCents, planName: plan.name, userId: input.userId, email: input.email, ref, returnUrl: input.successUrl }) };
    },

    async recoveryCheckout(input) {
      const r = rt();
      const ctx = await context(input.subscriptionRef);
      if (!ctx || ctx.user_id !== input.userId || !["past_due", "unpaid"].includes(ctx.status) || !ctx.current_period_end || !ctx.plan_id) {
        throw new ProviderRequestError("There's no unpaid renewal to settle", true);
      }
      const plan = planById(r.deps.plans, ctx.plan_id);
      if (!plan?.priceCents) throw new ProviderRequestError("Unknown plan", true);
      // A renewal charge still waiting for Kashier's answer might yet go through: never take a second payment for the month.
      if (await rpc<string | null>("server_billing_kashier_open_attempt", { p_subscription_ref: input.subscriptionRef, p_period_end: ctx.current_period_end })) {
        throw new ProviderRequestError("A renewal payment is still being processed", true);
      }
      const order = checkoutOrderId("recover", r.random);
      await rpc("server_billing_kashier_checkout_create", {
        p_order_id: order, p_kind: "recover", p_user_id: input.userId, p_plan_id: plan.id, p_amount_cents: plan.priceCents, p_currency: CURRENCY,
        p_subscription_ref: input.subscriptionRef, p_period_end: ctx.current_period_end,
      });
      return { url: await session(r, { order, cents: plan.priceCents, planName: plan.name, userId: input.userId, email: input.email, ref: input.subscriptionRef, returnUrl: input.returnUrl }) };
    },

    async changePlan() {
      throw new ProviderRequestError("Upgrades aren't available with Kashier", true);
    },

    async cancelAtPeriodEnd(input) {
      const ctx = await context(input.subscriptionRef);
      if (!ctx?.plan_id) throw new ProviderRequestError("Subscription not found", true);
      const at = iso(rt().now());
      if (ctx.status === "past_due" || ctx.status === "unpaid") {
        // The current month was never paid, so there's no paid period to run out: the plan ends now.
        await apply([
          subscriptionEvent(`${input.subscriptionRef}:cancel-unpaid`, at, {
            ref: input.subscriptionRef, userId: ctx.user_id, planId: ctx.plan_id, status: "canceled", periodEnd: ctx.current_period_end, cancelAtPeriodEnd: true, endedAt: at, card: "unknown",
          }),
        ]);
        return;
      }
      await apply([
        subscriptionEvent(`${input.subscriptionRef}:cancel:${ctx.current_period_end ?? "none"}`, iso(rt().now()), {
          ref: input.subscriptionRef, userId: ctx.user_id, planId: ctx.plan_id, status: ctx.status as SubscriptionStatus, periodEnd: ctx.current_period_end, cancelAtPeriodEnd: true, card: "unknown",
        }),
      ]);
    },

    async manageUrl() {
      throw new ProviderRequestError("Kashier has no customer billing page", true);
    },
  };

  async function session(r: ReturnType<typeof rt>, s: { order: string; cents: number; planName: string; userId: string; email: string | null; ref: string; returnUrl: string }) {
    const now = r.now();
    const res = await r.api.createSession({
      expireAt: iso(now + 60 * 60 * 1000),
      maxFailureAttempts: 3,
      paymentType: "credit",
      amount: amountString(s.cents),
      currency: CURRENCY,
      order: s.order,
      merchantOrderId: s.order,
      merchantId: cfg.merchantId,
      merchantRedirect: s.returnUrl,
      failureRedirect: false,
      serverWebhook: webhookUrl(),
      display: "en",
      type: "one-time",
      allowedMethods: "card",
      defaultMethod: "card",
      description: `Era AI ${s.planName} plan, monthly`.slice(0, 119),
      customer: { reference: s.userId, ...(s.email ? { email: s.email } : {}) },
      // Save the card under a monthly recurring agreement, so Era can charge each renewal.
      saveCard: "forced",
      retrieveSavedCard: false,
      interactionSource: "RECURRING",
      enable3DS: true,
      agreement: {
        type: "RECURRING",
        amountVariability: "VARIABLE",
        paymentFrequency: "MONTHLY",
        expiryDate: iso(now + 10 * 365 * DAY).slice(0, 10),
        minimumDaysBetweenPayments: 1,
        maximumAmountPerPayment: s.cents / 100,
        numberOfPayments: 120,
      },
      metaData: { era_user_id: s.userId, era_subscription: s.ref },
      manualCapture: false,
    });
    const url = str(res.sessionUrl);
    if (!url?.startsWith("https://")) throw new ProviderRequestError("Kashier returned no checkout URL", false);
    return url;
  }
}
