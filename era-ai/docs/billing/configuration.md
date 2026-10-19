# Configuration requirements

Nothing below has been switched on. Each step is yours to decide. Steps marked **approval** change the live database or take real money.

## 1. Apply the ledger migration (approval)

`supabase/migrations/20261015120000_billing_ledger.sql` adds a separate, non-exposed `billing` schema. It does not change existing tables. Until it's applied, the site shows "Plans aren't open yet", /admin shows "ledger not installed", and no plan can be bought (so no subscription events can arrive). One-time orders (Priority, API access) keep working as before.
- It has been tested on a throwaway PostgreSQL 16; production runs PostgreSQL 17. Run `scripts/billing-test-db.sh` to repeat the 66 billing tests (53 run against the database).
- After applying it, `server_billing_check_invariants` should return `[]`, and **/admin → Billing** should load with the **emergency stop ON**.

## 2. Plan values (owner-approved 2026-10-19)

`src/content/plans.ts` holds the five monthly plans. **Credits are the only cap**: there is no export allowance, and nothing rolls over.

| Plan | Price | Credits a month | ~Videos a month |
|---|---|---|---|
| Take | $20 | 12 | 8–12 |
| Scene | $40 | 26 | 17–26 |
| Sequence | $100 | 70 | 46–70 |
| Feature | $300 | 220 | 146–220 |
| Studio | $800 | 600 | 400–600 |

The video range uses 1.5 and 1 credit per video. Credit costs: export 1 (1.5 when it runs on Opus, i.e. hybrid and full motion), a change 0.3 after 2 free per export, a reference-video analysis 0.5.

A plan is sold only when **every** value is set:

| Value | Meaning |
|---|---|
| `priceCents` | Price per billing period in US cents. It must equal the provider price's amount exactly, or payments raise an incident and grant nothing. |
| `interval` | `"month"` or `"year"`, matching the provider price. All five are monthly. |
| `credits` | Credits granted per paid month. They go to the Claude wallet (`server_claude_grant_plan`). The ledger records the same number as its generation allowance, with an export allowance of 0 and no rollover. |

The database has its own copy of the credits (`claude.plan_tenths` in `20261019150000_claude_plans.sql`). A test checks the two match. Change both together.

- **First month:** the plan's credits.
- **Renewal:** unused *plan* credits expire, then the month's credits are added. Credits an operator added by hand never expire.
- **Upgrade:** the difference between the two plans' credits, once the upgrade is paid.
- **Refund or chargeback:** the credits that payment granted are taken back, as far as the balance allows. The part already spent is reported to the operator.

## 3. Payment provider (not selected)

No provider is selected, so plans can't be bought. Choose one first ([payment-provider-requirements.md](payment-provider-requirements.md)). A reviewed adapter for it is then added to the code. After that:

1. In the provider, create **one product with one recurring monthly USD price per plan**, priced exactly as in `plans.ts`. Don't put a discount on them: discounted payments aren't granted.

   | Product | Recurring price | Description | Env var for its price id |
   |---|---|---|---|
   | Era Take | $20.00 / month | 12 credits a month | `BILLING_PRICE_TAKE` |
   | Era Scene | $40.00 / month | 26 credits a month | `BILLING_PRICE_SCENE` |
   | Era Sequence | $100.00 / month | 70 credits a month | `BILLING_PRICE_SEQUENCE` |
   | Era Feature | $300.00 / month | 220 credits a month | `BILLING_PRICE_FEATURE` |
   | Era Studio | $800.00 / month | 600 credits a month | `BILLING_PRICE_STUDIO` |

   No trial, no setup fee, no quantity. Five separate prices; no two plans may share one.
2. In Vercel, set:
   - `BILLING_PAYMENT_PROVIDER` to the adapter's name;
   - the provider's API key and webhook secret, as **secrets** (the adapter's documentation names them);
   - each plan's price id, as a plain value:
     - `BILLING_PRICE_TAKE`
     - `BILLING_PRICE_SCENE`
     - `BILLING_PRICE_SEQUENCE`
     - `BILLING_PRICE_FEATURE`
     - `BILLING_PRICE_STUDIO`

   Each plan needs its own price id. A plan without one stays disabled.
3. In the provider, point its webhook at `https://eraaistudio.vercel.app/api/billing/webhook/<provider name>`. Send it subscription, payment succeeded, payment failed, refund, dispute and payment-method events (and upcoming-renewal events if it offers them).
4. If the provider's customer pages let customers switch plans, consider turning that off. Era grants upgrades only when Era requested them; a change made elsewhere raises an incident and grants nothing.
5. Update the legal pages (terms, privacy, cookies) and the pricing page to name the provider. Whether it is a merchant of record changes what they must say.

Never paste keys into chat.

**Lemon Squeezy was removed** (see [provider-migration.md](provider-migration.md)). Era no longer reads the `LEMONSQUEEZY_*` variables, so you can delete them from Vercel.

**Local development only.** `BILLING_PAYMENT_PROVIDER=mock` with `BILLING_MOCK_WEBHOOK_SECRET` (16+ characters) selects the simulator. It is refused on every Vercel deployment.

## 4. Optional switches

- `BILLING_ACCEPT_TEST_PAYMENTS=true` lets **test-mode** payments grant credits. It's off by default. Set it only during the approved test in live-validation-plan.md, then remove it.
- `BILLING_RENEWAL_NOTICE_DAYS` (a whole number from 1 to 30): Era emails each customer this many days before their plan renews. When it's unset, Era sends no renewal reminders (you decide; leave it unset if the provider sends its own).
- **Customer emails** (renewal reminders, failed payments, a removed payment method, cancellation) need `RESEND_API_KEY` and an `EMAIL_FROM` address on a domain verified in Resend. Without them, nothing breaks: each notice is recorded as "not sent".
- The emergency stop (in /admin) starts **on**. No video provider is connected to the ledger, so nothing is sent either way.

## 5. Background work

The cron at `/api/cron/sweep` does two billing jobs: it retries stored payment events and sends due renewal reminders. It also starts queued Claude jobs. On the current Vercel plan it runs **once a day**. Payment retries mainly rely on the provider redelivering webhooks (Era answers 503 until it can process them) and on the **Retry payment events now** button. A more frequent cron needs a paid Vercel plan.

## 6. Policies still missing (flagged, not invented)

| Topic | What happens now | Decide |
|---|---|---|
| Cancellation or expiry | Credits already granted stay usable (they expire only when a renewal is paid). Nothing new is granted. | Keep, or expire at period end? |
| Failed renewals (past due) | Credits already granted stay usable while the provider retries. Nothing new is granted until a payment succeeds. | Keep, or pause paid work while past due? |
| Renewal reminders | Off until you set `BILLING_RENEWAL_NOTICE_DAYS`. | How many days before renewal (if Era sends them)? |
| Downgrades | Not offered in Era. A portal downgrade raises an incident. | Allow? When does it take effect, and what's granted? |
| Partial refunds | Account frozen, and a person decides what to revoke. | A rule (e.g. proportional)? |
| Refund window for plans | Not published. The refunds page says plan terms will appear when plans are on sale. | Write the plan refund terms. |
| Refunded upgrade | The period keeps its raised level (no re-mint). Incident raised. | Restore the level? |
| Daily export limit | Take 3, Scene 5, Sequence 10, Feature 25, Studio 60 exports per UTC day (3 with no plan). BYOK exports don't count. | Decided 2026-10-19. |
| Studio credits (old packs and sign-up bonus) | Still used by the manual production queue. Packs are no longer sold, so customers can't top them up. | How should plans relate to manual work? |
| API access | A one-time $49 unlock. Past Sequence/Feature/Studio pack buyers keep it. | Include it in any plan? |
| Shortfall recovery | Resolved by an operator. The customer's card is never charged automatically. | Invoice, write off or deduct? |
