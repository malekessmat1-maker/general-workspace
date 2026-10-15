# Billing: credit accounting and spending control

| Document | What it covers |
|---|---|
| [motionvid-capabilities.md](motionvid-capabilities.md) | What Motionvid documents, what was only simulated, and the missing capabilities that keep every Motionvid spending path disabled |
| [lifecycle.md](lifecycle.md) | How the ledger, payments, reservations and the job state machine work |
| [operator-guide.md](operator-guide.md) | What to do in /admin → Billing for every incident |
| [configuration.md](configuration.md) | What you must set (migration, plan values, Lemon Squeezy variants and events) and the policies still to decide |
| [live-validation-plan.md](live-validation-plan.md) | Bounded live tests, each needing your approval |

## Code

- `supabase/migrations/20261015120000_billing_ledger.sql` — schema and every rule, as token-gated database functions. **Not applied.**
- `src/lib/billing/capabilities.ts` — the spending gate (Motionvid generate, edit and render: no enforceable maximum, so disabled).
- `src/lib/billing/plans.ts`, `src/content/plans.ts` — plans from trusted configuration (all values empty, so all disabled).
- `src/lib/billing/lemonsqueezy-events.ts`, `payment-events.ts` — Lemon Squeezy webhooks to grants, refunds and incidents.
- `src/lib/billing/orchestrator.ts`, `provider.ts`, `mock-provider.ts` — reserve, send, follow and settle; the capped simulator.
- `src/lib/billing/server.ts`, `src/app/api/billing/*`, `src/app/api/admin/billing` — server wiring and routes.
- `src/components/account/PlanPanel.tsx`, `AdminBilling.tsx`, `src/components/pricing/PlanPricing.tsx` — the customer and operator interfaces.

## Evidence

| | Status |
|---|---|
| Implemented and tested with mocks | Yes. 53 billing tests via `scripts/billing-test-db.sh` (45 of them against a real PostgreSQL 16 with the migration applied, using the simulated provider and simulated Lemon Squeezy webhooks); the 8 database-free ones also run in `npm test`. |
| Verified against live Lemon Squeezy | **No.** Phase 1 of the live validation plan needs your approval. |
| Verified against live Motionvid | **No, and not possible through Era:** Motionvid has no enforceable maximum cost, so Era refuses to send billable work. |
| Deployed | The spending gate (live since 2026-10-15), packs off sale, auto-refill off, plans UI (shows "on the way"), admin tools (show "ledger not installed" until the migration is applied). |

Run the database tests:

```
scripts/billing-test-db.sh            # needs PostgreSQL 16 binaries; never point it at a real database
```
