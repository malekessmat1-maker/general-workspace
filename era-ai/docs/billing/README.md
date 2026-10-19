# Billing: credit accounting and spending control

| Document | What it covers |
|---|---|
| [lifecycle.md](lifecycle.md) | How the ledger, payments, grants and refunds work |
| [operator-guide.md](operator-guide.md) | What to do in /admin → Billing for every incident |
| [configuration.md](configuration.md) | What you must set (migration, plan values, the payment provider once chosen) and the policies still to decide |
| [payment-provider-requirements.md](payment-provider-requirements.md) | What any payment provider must support, questions to ask candidates, and how one is added (none is selected) |
| [provider-migration.md](provider-migration.md) | What was inspected before Lemon Squeezy was removed, and the rules for any future provider change |
| [live-validation-plan.md](live-validation-plan.md) | Bounded live tests, each needing your approval |

The Claude studio (VIVI edit plans, the credits the five plans grant, the spend governor) has its own ledger: see [../claude/README.md](../claude/README.md).

## Code

- `supabase/migrations/20261015120000_billing_ledger.sql` — schema and every rule, as token-gated database functions. **Applied 2026-10-15.** Its job tables (operations, reservations) are kept for history; no video provider is connected to them any more.
- `src/lib/billing/plans.ts`, `src/content/plans.ts` — plans from trusted configuration.
- `src/lib/billing/payments/` — the provider contract (`types.ts`), provider selection (`registry.ts`, none selected) and the signed simulator (`mock.ts`).
- `src/lib/billing/subscription-events.ts`, `notices.ts` — neutral payment events to grants, failures, refunds, disputes, cancellations, incidents and customer notices.
- `src/lib/billing/server.ts`, `src/app/api/billing/*`, `src/app/api/admin/billing` — server wiring and routes.
- `src/components/account/PlanPanel.tsx`, `AdminBilling.tsx`, `src/components/pricing/PlanPricing.tsx` — the customer and operator interfaces.

## Evidence

| | Status |
|---|---|
| Implemented and tested | Yes. The ledger and payment tests run via `scripts/billing-test-db.sh` against a real PostgreSQL 16 with the migration applied, using webhooks signed by the simulated payment provider. |
| Verified against a live payment provider | **No.** No provider is selected. Phase 1 of the live validation plan needs your choice and approval. |
| Deployed | Plans UI (not on sale), admin tools, and the provider-neutral payment layer with no provider selected. |

Run the database tests:

```
scripts/billing-test-db.sh            # needs PostgreSQL 16 binaries; never point it at a real database
```
