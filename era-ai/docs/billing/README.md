# Billing: credit accounting and spending control

| Document | What it covers |
|---|---|
| [motionvid-capabilities.md](motionvid-capabilities.md) | What Motionvid documents, what was only simulated, and the owner-approved capped-risk policy (off until switched on) |
| [lifecycle.md](lifecycle.md) | How the ledger, payments, reservations and the job state machine work |
| [operator-guide.md](operator-guide.md) | What to do in /admin → Billing for every incident |
| [configuration.md](configuration.md) | What you must set (migration, plan values, the payment provider once chosen) and the policies still to decide |
| [payment-provider-requirements.md](payment-provider-requirements.md) | What any payment provider must support, questions to ask candidates, and how one is added (none is selected) |
| [provider-migration.md](provider-migration.md) | What was inspected before Lemon Squeezy was removed, and the rules for any future provider change |
| [live-validation-plan.md](live-validation-plan.md) | Bounded live tests, each needing your approval |

## Code

- `supabase/migrations/20261015120000_billing_ledger.sql` — schema and every rule, as token-gated database functions. **Applied 2026-10-15.**
- `src/lib/billing/capabilities.ts` — the spending gate. Motionvid has no enforceable maximum: generate and edit open only under capped risk (`MOTIONVID_CAPPED_RISK=on` plus a daily limit); render stays off.
- `src/lib/billing/motionvid-billable.ts` — Motionvid for the billing engine (set-aside floor, estimate true-up, reported cost, cancel).
- `src/lib/billing/chat.ts`, `chat-public.ts`, `src/app/api/chat/{videos,credits}` — the chat on plan credits, including the out-of-credits stop.
- `src/lib/billing/plans.ts`, `src/content/plans.ts` — plans from trusted configuration (all values empty, so all disabled).
- `src/lib/billing/payments/` — the provider contract (`types.ts`), provider selection (`registry.ts`, none selected) and the signed simulator (`mock.ts`).
- `src/lib/billing/subscription-events.ts`, `notices.ts` — neutral payment events to grants, failures, refunds, disputes, cancellations, incidents and customer notices.
- `src/lib/billing/orchestrator.ts`, `provider.ts`, `mock-provider.ts` — reserve, send, follow and settle; the capped simulator.
- `src/lib/billing/server.ts`, `src/app/api/billing/*`, `src/app/api/admin/billing` — server wiring and routes.
- `src/components/account/PlanPanel.tsx`, `AdminBilling.tsx`, `src/components/pricing/PlanPricing.tsx` — the customer and operator interfaces.

## Evidence

| | Status |
|---|---|
| Implemented and tested with mocks | Yes. 89 billing tests via `scripts/billing-test-db.sh` (69 of them against a real PostgreSQL 16 with the migration applied, using the capped job simulator, a scripted fake Motionvid and webhooks signed by the simulated payment provider); the 20 database-free ones also run in `npm test`. |
| Verified against a live payment provider | **No.** No provider is selected. Phase 1 of the live validation plan needs your choice and approval. |
| Verified against live Motionvid | **No.** Capped risk is built and tested against a scripted fake only; it stays off until you set it and run Phase 3 of the live validation plan yourself. |
| Deployed | The spending gate (live since 2026-10-15), packs off sale, auto-refill off, plans UI (shows "on the way"), admin tools (show "ledger not installed" until the migration is applied), and the provider-neutral payment layer with no provider selected (Lemon Squeezy removed). |

Run the database tests:

```
scripts/billing-test-db.sh            # needs PostgreSQL 16 binaries; never point it at a real database
```
