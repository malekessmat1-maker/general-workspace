# Accounting and job lifecycle

All rules are deterministic code and database transactions (`supabase/migrations/20261015120000_billing_ledger.sql`, `src/lib/billing/*`). No AI model decides balances, grants, charges or whether spending is allowed.

## Units

- **Generation credits.** Whole numbers only.
- **Exports.** Counted per finished video. Whole numbers only.
- A usage report that isn't a whole number of units is **not recorded or rounded**. It becomes an incident.

## The ledger

- Entitlement lives in **lots**. There is one lot per paid grant (a plan allowance, or an upgrade difference) or per operator adjustment, for each unit. Every lot keeps `amount = unspent + consumed + expired + revoked`, and `reserved ≤ unspent`.
- **Remaining** = Σ unspent. **Reserved** = Σ reserved. **Available** = remaining − reserved. **Shortfall** is recorded separately and never netted into a balance. Nothing is clamped to zero.
- Every change to unspent or reserved writes an **append-only** ledger row in the same transaction. A trigger blocks any update or delete. Each row records the user, unit, lot, payment, period, operation, provider job, project, actor and reason.
- `server_billing_check_invariants` re-derives everything from first principles and returns violations (it should return `[]`).
- Every change for a customer takes a lock on their billing account row first, so tabs, webhooks and the sweep can never interleave for the same customer.

## Payments → grants

The ledger doesn't depend on a payment provider. The selected provider's adapter (none is selected yet) verifies each webhook's signature and timestamp. It then turns the webhook into neutral events (`src/lib/billing/payments/types.ts`). From there, the rules are the same for every provider (`src/lib/billing/subscription-events.ts`):

```
signed webhook ──adapter verifies signature + timestamp──► neutral events
        │
        ▼
store each event (billing.provider_events, once per provider event id)
        │
        └─► process (again on redelivery, or by the background sweep)

 subscription        ─► record status, period end, cancel-at-period-end, payment method on file
                        (newest provider update wins; older ones are ignored; NEVER a grant)
 payment succeeded   ─► only a payment the provider confirms; USD, no discount
    first / renewal  ─► plan from the subscription's price; amount must equal the configured price
    plan change      ─► only if Era requested that change; the prorated total must be > 0
        └─► server_billing_apply_payment: grants once per payment id (unique), else incident
 payment failed      ─► recorded once per attempt; nothing granted; customer emailed once when it
                        first fails and once when retries end
 refunded            ─► server_billing_reverse_payment (full or partial)
 dispute opened      ─► new paid work frozen; incident for a person
 dispute lost        ─► reversed as a chargeback (same as a full refund)
 renewal coming up   ─► Era's reminder, if reminders are on (also sent by the daily sweep)
 payment method      ─► recorded as present or missing; customer told if a renewing plan has none
 anything that doesn't match exactly ─► incident for a person; nothing granted
```

- **Renewal credits come only from a confirmed renewal payment.** A renewal date passing, a new period, or a status change grants nothing. A failed renewal grants nothing. A renewal that the provider's retries recover grants once, when it is paid.
- **Initial payment.** Opens period 1 with a snapshot of the plan terms, then grants the allowance.
- **Renewal.** For each unit, the customer's *unreserved* unused credits from that subscription's earlier periods carry over, up to the **renewing plan's** rollover limit (0 on every current plan, so nothing carries over). The rest expires, oldest lots first. Then the new allowance is granted. The Claude wallet does the same for the credits customers actually spend: its unused plan credits expire, then the month's credits are added. A renewal that arrives before its subscription or the first payment waits and is retried. One dated before the current period is refused as out of order.
- **Reservations across a renewal.** Reserved credits are committed funding and **never expire** at renewal. If they are later released, the current period keeps only its remaining rollover headroom (limit − carried in − already kept). The rest expires. So the same credits can never be spent twice, and the limit can't be exceeded.
- **Upgrade.** Grants max(0, new plan allowance − the highest level already granted this period), per unit, after the upgrade invoice is paid. Downgrading and upgrading again in the same period grants nothing more.
- **Refund or chargeback (full).** Revokes the payment's unreserved unused credits. Marks its lots revoked, so nothing is ever returned to them. Stops work they fund. Records credits already spent as a **shortfall**, which **freezes** new paid work until an operator resolves it.
- **Partial refund.** No revocation rule is configured, so the account is frozen and a person decides.
- **Disputes and chargebacks.** An opened dispute freezes new paid work and raises an incident. A lost dispute reverses the payment like a full refund. A won dispute is noted for the operator, who unfreezes the account. An operator can also record a chargeback by hand in /admin if its notification was missed.
- **Cancellation.** The customer cancels in Settings (or on the provider's page), and the plan ends with its paid period. Nothing is refunded automatically. Credits already granted stay usable (see the policy table in configuration.md). Era emails a confirmation once, and again once when the plan has ended.
- **Duplicate charges.** Era won't start a second checkout while a live subscription exists. A double click within ten minutes reuses the same checkout (idempotency key). Each payment id grants once. If an account still ends up with two live subscriptions, Era raises a "duplicate subscription" incident so a person can refund or cancel one.
- Test-mode payments grant nothing unless `BILLING_ACCEPT_TEST_PAYMENTS=true`.

## Billable jobs

The ledger still holds the job tables and functions (reserve, send, settle) it was built with, so past jobs stay on record. No video provider is connected to them any more, and nothing in the app starts a job on this ledger. VIVI's edit plans run on the Claude studio ledger instead (credits in tenths, a spend governor, one usage row per call): see [../claude/README.md](../claude/README.md).

## Where it stands today

- The ledger migration is **applied** (2026-10-15). Plans are configured but not on sale (no payment provider is selected).
