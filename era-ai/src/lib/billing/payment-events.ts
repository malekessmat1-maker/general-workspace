import { createHash } from "node:crypto";
import { decideInvoice, decidePlanOrderRefund, decideSubscription, parseBillingEvent, type BillingEvent, type Decision, type IncidentSpec, type SubscriptionContext } from "./lemonsqueezy-events.ts";
import type { ResolvedPlan } from "./plans.ts";

/**
 * Turns verified Lemon Squeezy subscription webhooks into ledger changes.
 *
 * Every event is stored before it is processed (billing.provider_events), so a
 * payment that succeeded at Lemon Squeezy is never lost when Era fails half-way:
 * a redelivery or the background sweep processes it again, and the database
 * grants each payment at most once (unique payment id). No AI is involved: the
 * rules are in lemonsqueezy-events.ts and the database functions.
 */

export type Rpc = <T = unknown>(fn: string, args: Record<string, unknown>) => Promise<T>;

export type EventDeps = {
  rpc: Rpc;
  plans: readonly ResolvedPlan[];
  acceptTestPayments: boolean;
  notify?: (subject: string, body: string) => Promise<void>;
};

export type EventStatus = "processed" | "ignored" | "pending_retry" | "needs_review";
export type EventResult = { status: EventStatus; detail: string; stopping?: { operation_id: string; state: string }[] };

/** Retries after this many failed attempts stop and the event goes to a person. */
export const MAX_EVENT_ATTEMPTS = 10;

const PROVIDER = "lemonsqueezy";
const ACTOR = "system:lemonsqueezy-webhook";

export const eventDedupeKey = (eventName: string, rawBody: string) => `${eventName}:${createHash("sha256").update(rawBody).digest("hex")}`;

type Recorded = { id: string; duplicate: boolean; status: string; attempts: number };
type Json = Record<string, unknown>;

async function reportIncident(deps: EventDeps, i: IncidentSpec) {
  await deps.rpc("server_billing_report_incident", {
    p_kind: i.kind,
    p_severity: i.severity,
    p_user_id: i.userId,
    p_freeze: i.freeze,
    p_details: { ...i.details, note: i.note },
    p_dedupe_key: i.dedupeKey,
  });
  await deps.notify?.(`Billing needs a look: ${i.kind.replace(/_/g, " ")}`, `${i.note}\n\n${JSON.stringify(i.details, null, 2)}\n\nOpen /admin → Billing.`).catch(() => undefined);
}

const REFUSAL_INCIDENT: Record<string, IncidentSpec["kind"] | "subscription_owner_mismatch"> = {
  unexpected_initial: "event_unprocessable",
  out_of_order: "event_unprocessable",
  plan_change_unmatched: "plan_change_unmatched",
  plan_change_mismatch: "plan_change_unmatched",
  unpaid_upgrade: "plan_change_unmatched",
  owner_mismatch: "subscription_owner_mismatch",
};

async function execute(deps: EventDeps, d: Decision): Promise<EventResult> {
  switch (d.action) {
    case "ignore":
      return { status: "ignored", detail: d.reason };
    case "retry":
      return { status: "pending_retry", detail: d.reason };
    case "incident":
      await reportIncident(deps, d.incident);
      return { status: "needs_review", detail: d.incident.note };
    case "upsert_subscription": {
      const r = await deps.rpc<Json>("server_billing_upsert_subscription", {
        p_provider: PROVIDER,
        p_subscription_ref: d.sub.id,
        p_user_id: d.userId,
        p_variant_id: d.sub.variantId,
        p_plan_id: d.planId,
        p_status: d.sub.status,
        p_renews_at: d.sub.renewsAt,
        p_ends_at: d.sub.endsAt,
        p_payment_processor: d.sub.paymentProcessor,
        p_provider_updated_at: d.sub.updatedAt,
      });
      if (!r.ok) {
        await reportIncident(deps, { kind: "subscription_owner_mismatch", severity: "critical", userId: d.userId, freeze: false, note: "A subscription update named a different Era account than the one that bought it.", details: { subscription: d.sub.id }, dedupeKey: `ls-sub-owner:${d.sub.id}` });
        return { status: "needs_review", detail: String(r.code) };
      }
      return { status: "processed", detail: r.applied ? "subscription updated" : "older update ignored" };
    }
    case "apply_payment": {
      const r = await deps.rpc<Json>("server_billing_apply_payment", {
        p_provider: PROVIDER,
        p_payment_ref: d.paymentRef,
        p_subscription_ref: d.subscriptionRef,
        p_user_id: d.userId,
        p_kind: d.kind,
        p_plan: d.terms,
        p_amount_cents: d.amountCents,
        p_currency: "USD",
        p_test_mode: d.testMode,
        p_paid_at: d.paidAt,
        p_actor: ACTOR,
      });
      if (r.ok) {
        if (!r.duplicate) {
          const g = r.granted as { generation: number; export: number };
          await deps.notify?.(`Plan payment (${d.kind}): ${d.terms.id}`, `User ${d.userId} paid invoice ${d.paymentRef}. Granted ${g.generation} generation credits and ${g.export / 4} export minutes.`).catch(() => undefined);
        }
        return { status: "processed", detail: r.duplicate ? "already applied" : `${d.kind} applied` };
      }
      if (r.retry) return { status: "pending_retry", detail: String(r.code) };
      await reportIncident(deps, {
        kind: (REFUSAL_INCIDENT[String(r.code)] ?? "event_unprocessable") as IncidentSpec["kind"],
        severity: "critical",
        userId: d.userId,
        freeze: false,
        note: `A paid invoice was not applied (${String(r.code)}), so nothing was granted.`,
        details: { invoice: d.paymentRef, subscription: d.subscriptionRef, kind: d.kind, plan: d.terms.id, code: r.code },
        dedupeKey: `ls-apply:${d.paymentRef}:${String(r.code)}`,
      });
      return { status: "needs_review", detail: String(r.code) };
    }
    case "reverse_payment": {
      const r = await deps.rpc<Json>("server_billing_reverse_payment", {
        p_provider: PROVIDER,
        p_payment_ref: d.paymentRef,
        p_kind: d.kind,
        p_refunded_cents: d.refundedCents,
        p_actor: ACTOR,
        p_reason: d.kind === "refund" ? "Refunded in Lemon Squeezy" : "Partially refunded in Lemon Squeezy",
      });
      if (r.ok) {
        if (!r.duplicate) await deps.notify?.(`Plan payment ${d.kind.replace("_", " ")}: ${d.paymentRef}`, JSON.stringify(r, null, 2)).catch(() => undefined);
        return { status: "processed", detail: r.duplicate ? "already reversed" : `${d.kind} applied`, stopping: (r.stopping as EventResult["stopping"]) ?? [] };
      }
      // The payment may not be recorded yet (its grant is still waiting): try again later.
      if (r.retry) return { status: "pending_retry", detail: String(r.code) };
      return { status: "needs_review", detail: String(r.code) };
    }
  }
}

/** Decides and applies one parsed event. */
export async function processBillingEvent(deps: EventDeps, e: BillingEvent): Promise<EventResult> {
  if (e.kind === "subscription") return execute(deps, decideSubscription(e, deps.plans));
  if (e.kind === "plan_order_refund") return execute(deps, decidePlanOrderRefund(e));
  let ctx: SubscriptionContext = null;
  if (e.event === "subscription_payment_success") {
    const raw = await deps.rpc<Json | null>("server_billing_subscription_context", { p_provider: PROVIDER, p_subscription_ref: e.invoice.subscriptionId });
    ctx = raw
      ? { userId: String(raw.user_id), variantId: (raw.variant_id as string | null) ?? null, planId: (raw.plan_id as string | null) ?? null, pendingChangePlanId: (raw.pending_change_plan_id as string | null) ?? null }
      : null;
  }
  return execute(deps, decideInvoice(e, ctx, deps.plans, { acceptTestPayments: deps.acceptTestPayments }));
}

/**
 * A verified webhook: stored first, then processed. `handled: false` means it
 * isn't a subscription billing event (the caller handles one-time orders).
 */
export async function receiveBillingWebhook(deps: EventDeps, eventName: string, rawBody: string, body: unknown): Promise<{ handled: false } | { handled: true; result: EventResult }> {
  const parsed = parseBillingEvent(body);
  if (!parsed) return { handled: false };
  const rec = await deps.rpc<Recorded>("server_billing_record_event", {
    p_provider: PROVIDER,
    p_event_name: eventName,
    p_dedupe_key: eventDedupeKey(eventName, rawBody),
    p_payload: body,
  });
  if (rec.duplicate && ["processed", "ignored", "needs_review"].includes(rec.status)) {
    return { handled: true, result: { status: rec.status as EventStatus, detail: "duplicate delivery" } };
  }
  return { handled: true, result: await processAndMark(deps, rec.id, parsed, rec.attempts ?? 0) };
}

async function processAndMark(deps: EventDeps, eventId: string, parsed: BillingEvent, attempts: number): Promise<EventResult> {
  let result: EventResult;
  try {
    result = await processBillingEvent(deps, parsed);
  } catch (err) {
    result = { status: "pending_retry", detail: `error: ${(err as Error).message}`.slice(0, 900) };
  }
  if (result.status === "pending_retry" && attempts + 1 >= MAX_EVENT_ATTEMPTS) {
    await reportIncident(deps, {
      kind: "event_unprocessable",
      severity: "critical",
      userId: null,
      freeze: false,
      note: `A payment notification still couldn't be processed after ${MAX_EVENT_ATTEMPTS} attempts (${result.detail}).`,
      details: { event: eventId, name: parsed.event },
      dedupeKey: `ls-stuck:${eventId}`,
    }).catch(() => undefined);
    result = { ...result, status: "needs_review" };
  }
  await deps.rpc("server_billing_mark_event", { p_event_id: eventId, p_status: result.status, p_error: result.detail });
  return result;
}

/** Background sweep: re-processes stored events whose processing failed or never finished. */
export async function retryPendingEvents(deps: EventDeps, limit = 25): Promise<{ retried: number; processed: number }> {
  const rows = await deps.rpc<{ id: string; payload: unknown; attempts: number }[]>("server_billing_pending_events", { p_older_than_seconds: 60, p_limit: limit });
  let processed = 0;
  for (const row of rows) {
    const parsed = parseBillingEvent(row.payload);
    if (!parsed) {
      await deps.rpc("server_billing_mark_event", { p_event_id: row.id, p_status: "ignored", p_error: "not a billing event" });
      continue;
    }
    const r = await processAndMark(deps, row.id, parsed, row.attempts);
    if (r.status === "processed") processed++;
  }
  return { retried: rows.length, processed };
}
