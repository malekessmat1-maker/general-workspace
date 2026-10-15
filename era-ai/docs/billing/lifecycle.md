# Accounting and job lifecycle

All rules are deterministic code and database transactions (`supabase/migrations/20261015120000_billing_ledger.sql`, `src/lib/billing/*`). No AI model decides balances, grants, charges or whether spending is allowed.

## Units

- **Generation credits.** 1 Era credit = 1 Motionvid generation credit. Whole numbers only.
- **Export allowance.** Stored in quarter-minutes (Motionvid's smallest charge), shown as minutes. Whole numbers only.
- A usage report that isn't a whole number of units is **not recorded or rounded**. It becomes an incident.

## The ledger

- Entitlement lives in **lots**. There is one lot per paid grant (a plan allowance, or an upgrade difference) or per operator adjustment, for each unit. Every lot keeps `amount = unspent + consumed + expired + revoked`, and `reserved ≤ unspent`.
- **Remaining** = Σ unspent. **Reserved** = Σ reserved. **Available** = remaining − reserved. **Shortfall** is recorded separately and never netted into a balance. Nothing is clamped to zero.
- Every change to unspent or reserved writes an **append-only** ledger row in the same transaction. A trigger blocks any update or delete. Each row records the user, unit, lot, payment, period, operation, provider job, project, actor and reason.
- `server_billing_check_invariants` re-derives everything from first principles and returns violations (it should return `[]`).
- Every change for a customer takes a lock on their billing account row first, so tabs, webhooks and the sweep can never interleave for the same customer.

## Payments → grants

```
Lemon Squeezy webhook ──verify X-Signature──► store event (billing.provider_events, deduped by body hash)
        │                                         │
        │                       process ◄─────────┘  (again on redelivery, or by the sweep)
        ▼
 subscription_* event ──► upsert subscription (newest provider updated_at wins; older ones ignored)
 subscription_payment_success (paid, USD, no discount)
    initial / renewal ─► plan from the subscription's variant; amount must equal the configured price
    updated (upgrade)  ─► only if Era requested that plan change; the prorated total must be > 0
        └─► server_billing_apply_payment: grants once per invoice id (unique), else incident
 subscription_payment_refunded ─► server_billing_reverse_payment (full or partial)
 anything that doesn't match exactly ─► incident for a person; nothing granted
```

- **Initial payment.** Opens period 1 with a snapshot of the plan terms, then grants the allowance.
- **Renewal.** For each unit, the customer's *unreserved* unused credits from that subscription's earlier periods carry over, up to the **renewing plan's** rollover limit. The rest expires, oldest lots first. Then the new allowance is granted. A renewal that arrives before its subscription or the first payment waits and is retried. One dated before the current period is refused as out of order.
- **Reservations across a renewal.** Reserved credits are committed funding and **never expire** at renewal. If they are later released, the current period keeps only its remaining rollover headroom (limit − carried in − already kept). The rest expires. So the same credits can never be spent twice, and the limit can't be exceeded.
- **Upgrade.** Grants max(0, new plan allowance − the highest level already granted this period), per unit, after the upgrade invoice is paid. Downgrading and upgrading again in the same period grants nothing more.
- **Refund or chargeback (full).** Revokes the payment's unreserved unused credits. Marks its lots revoked, so nothing is ever returned to them. Stops work they fund. Records credits already spent as a **shortfall**, which **freezes** new paid work until an operator resolves it.
- **Partial refund.** No revocation rule is configured, so the account is frozen and a person decides.
- **Chargebacks.** Lemon Squeezy sends no dispute webhook, so an operator records them in /admin.
- Test-mode payments grant nothing unless `BILLING_ACCEPT_TEST_PAYMENTS=true`.

## A billable job

```
quote: provider + operation must have an enforceable maximum (capabilities.ts), and the request's max must be whole units
  │   no  → refused, nothing reserved or sent ("spending_path_disabled" / "no_enforceable_maximum")
  ▼
open_operation (one transaction, under the account lock):
   global emergency stop? account frozen? open shortfall? another active job? project/parent owned?
   available ≥ max for BOTH units?  ── no → refused ("insufficient_allowance", with available/required);
                                          the request is saved as a draft for Resume
   → intent stored, max reserved FIFO from lots, ledger "reserve"           state: reserved
  ▼
begin_submit (re-checks stop/freeze/revoked funding; else releases)         state: submitting
  ▼
provider.submit(request, cap, submissionKey = operation id)
   accepted            → bind provider job id (unique)                       state: running
   clear refusal       → release everything                                   state: released
   busy / rate limited → back to reserved with a retry time                   state: reserved
   timeout / 5xx / crash before recording → reservation KEPT, never re-sent   state: submission_uncertain
        (reconciled from provider records, or an operator releases or settles it)
  ▼
follow (webhook hint, bounded polling): record job-specific usage reports
   stop requested → provider cancel (cooperative)                           state: stopping
  ▼
provider says completed / failed / canceled → result or verified partial copied to Era storage
  ▼
settle: needs final, consistent usage for every unit it could have used
   missing → reservation kept, incident                                     state: reconciling
   conflict (total went down, final total changed, mixed modes) → kept      state: reconciling
   usage ≤ reserved → consume usage, release the rest                       state: settled
   usage > reserved → consume the reserved max, excess = shortfall, critical incident,
                      account frozen, EVERY new submission blocked          state: settled
```

- **Counted as the account's one active job:** reserved, submitting, submission_uncertain, running, stopping. Enforced by a partial unique index, so a second active job can't exist even if the application has a bug.
- **Example.** A job bounded to 30 reserves 30. If it uses 22: consumed 22, released 8. It is never charged 22 on top of the 30.
- **Crashes.** A crash before sending leaves the job reserved, and the sweep sends it once. A crash after sending, or a lost reply, leaves it `submitting`. After 5 minutes the sweep marks it uncertain and never re-sends it.
- **Funds are released only** on settlement with authoritative usage, a clear refusal, a stop before sending, or an operator decision recorded with a reason. A timer running out never releases anything.
- **Usage reports.** The same report twice counts once. A running (cumulative) total may grow under the same reference. A total that goes down, a final total that changes, or mixed cumulative and incremental reports block settlement for a person. Reports after settlement raise a critical "late usage" incident and are never charged silently.
- **Delivery.** Only files the provider reports as playable are copied into Era's private storage, and only their owner can download them. A partial video is labelled as a partial, never as the finished video. Without one, nothing is offered for download, and the customer's request stays on the account.
- **Resume.** Work that couldn't start is saved as a draft. Paying or renewing never starts it. The customer sees the reservation it needs and presses Resume. The server re-quotes, and if the quote changed, it asks again.

## Where it stands today

- The gate is live in production: Motionvid generate, edit and render are refused before sending.
- The ledger migration is **not applied**. Plans have **no values**, so none can be sold. The emergency stop starts **on**. So the system is dormant until you approve each step (see configuration.md and live-validation-plan.md).
