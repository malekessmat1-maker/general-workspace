# Configuration requirements

Each step is yours to decide. Steps marked **approval** change the live database or take real money.

## 1. Apply the ledger migration (approval)

`supabase/migrations/20261015120000_billing_ledger.sql` adds a separate, non-exposed `billing` schema. It does not change existing tables. Until it's applied, the site shows "Plans aren't open yet", /admin shows "ledger not installed", and no plan can be bought (so no subscription events can arrive). One-time orders (Priority, API access) keep working as before.
- It has been tested on a throwaway PostgreSQL 16; production runs PostgreSQL 17. Run `scripts/billing-test-db.sh` to repeat the 66 billing tests (53 run against the database).
- After applying it, `server_billing_check_invariants` should return `[]`, and **/admin → Billing** should load with the **emergency stop ON**.

## 2. Plan values (owner-approved 2026-10-19; credits revised 2026-10-20)

`src/content/plans.ts` holds the five monthly plans. **Credits are the only cap**: there is no export allowance, and nothing rolls over.

| Plan | Price | Credits a month | ~Videos a month |
|---|---|---|---|
| Take | $20 | 10 | 6–10 |
| Scene | $40 | 24 | 16–24 |
| Sequence | $100 | 64 | 42–64 |
| Feature | $300 | 200 | 133–200 |
| Studio | $800 | 540 | 360–540 |

The video range uses 1.5 and 1 credit per video. Credit costs: export 1 (1.5 when it runs on Opus: hybrid and full motion longer than 30 seconds), a change 0.5 after 2 free per export, a reference-video analysis 0.5.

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

## 3. Stripe Billing

Plans are sold through Stripe Billing as soon as these are set in Vercel (Production). Until then the pricing page shows every plan with a disabled **Payments coming soon** button, and `/api/stripe/webhook` acknowledges plan events without acting on them. Environment changes take effect on the next deploy.

| Variable | Value | Type |
|---|---|---|
| `STRIPE_SECRET_KEY` | `sk_live_…` (or a restricted `rk_live_…` key) | secret |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…`, from the webhook endpoint below | secret |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_…`, same mode as the secret key | plain |
| `STRIPE_PRICE_TAKE` … `STRIPE_PRICE_STUDIO` | each plan's `price_…` id | plain |

All three keys must be present and from the same mode (live or test), or nothing is sold. A plan without its own price id stays disabled; the others sell. `BILLING_PAYMENT_PROVIDER=none` switches payments off even with the keys set.

1. **Products and prices.** Create one product with one recurring **monthly USD** price per plan, priced exactly as in `plans.ts`. Don't add a trial, setup fee or discount, and don't allow promotion codes: a payment that doesn't match the plan price exactly raises an incident and grants nothing.

   | Product | Recurring price | Description | Env var for its price id |
   |---|---|---|---|
   | Era Take | $20.00 / month | 10 credits a month | `STRIPE_PRICE_TAKE` |
   | Era Scene | $40.00 / month | 24 credits a month | `STRIPE_PRICE_SCENE` |
   | Era Sequence | $100.00 / month | 64 credits a month | `STRIPE_PRICE_SEQUENCE` |
   | Era Feature | $300.00 / month | 200 credits a month | `STRIPE_PRICE_FEATURE` |
   | Era Studio | $800.00 / month | 540 credits a month | `STRIPE_PRICE_STUDIO` |

2. **Webhook.** Developers → Webhooks → Add endpoint: `https://eraaistudio.vercel.app/api/stripe/webhook`, with these events:
   - `checkout.session.completed`
   - `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
   - `invoice.paid`, `invoice.payment_failed`, `invoice.upcoming`
   - `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`

   Copy its signing secret into `STRIPE_WEBHOOK_SECRET`. Any API version works; Era reads payloads from before and after 2025-03-31 ("basil") and pins `2025-03-31.basil` for its own requests.
3. **Customer Portal** (Settings → Billing → Customer portal). Turn on: update payment method, invoice history, cancel subscription **at the end of the billing period**. Turn **off** switching plans: Era grants upgrades only when the upgrade is made from Era's Settings (prorated and charged at once); a plan switched in the portal raises an incident and grants nothing.
4. **Retries.** Settings → Billing → Subscriptions and emails: keep Smart Retries on. While a renewal is unpaid the subscription is `past_due` and new jobs are paused; when retries end, choose either "cancel the subscription" (the plan ends) or "mark as unpaid" (new jobs stay paused until a payment goes through).
5. **Database.** Apply `supabase/migrations/20261020120000_stripe_billing.sql` (approval): the Stripe ids on profiles, the past-due job block, and the plan ending with its subscription.

What each event does:

| Stripe event | Era |
|---|---|
| `checkout.session.completed` (subscription) | Records the subscription (fetched from Stripe) and, if the first invoice is paid, grants the plan's credits |
| `customer.subscription.created` / `updated` | Records plan, status, renewal date and cancellation; the first paid invoice grants credits |
| `invoice.paid` | First month: the plan's credits. Renewal: unused plan credits expire, then the new month's credits. Upgrade from Era: the difference |
| `invoice.payment_failed` | Recorded with the retry date; the customer is emailed; new jobs are paused until a payment succeeds |
| `customer.subscription.deleted` | The plan ends (normally at the end of the paid period after a cancellation); unused plan credits expire |
| `charge.refunded` / disputes | The payment's credits are taken back as far as the balance allows; an open dispute freezes new paid work for review |

Credits are granted once per paid invoice, whichever event reports it first. `profiles.stripe_customer_id` and `stripe_subscription_id` follow the customer's subscription, and re-subscribing reuses the Stripe customer.

**Test mode.** With `sk_test_…` / `pk_test_…` keys, checkout works with Stripe's test cards, but test payments grant nothing unless `BILLING_ACCEPT_TEST_PAYMENTS=true` (use that only on a preview deployment, never in production with live keys). Each test payment otherwise raises a "test payment" incident in /admin → Billing.

Never paste keys into chat.

## 3b. Kashier

Kashier is the second provider. `PAYMENT_PROVIDER=kashier` sells new plans through it; unset, Stripe is used when it is configured and Kashier otherwise. Subscriptions keep being served by the provider they were bought at, as long as its keys stay set.

| Variable | Value | Type |
|---|---|---|
| `KASHIER_MERCHANT_ID` | `MID-…` | plain |
| `KASHIER_API_KEY` | the **Payment API key** (Integrations): signs the order hash and verifies webhooks | secret |
| `KASHIER_SECRET` | the **Secret key**: authenticates sessions, the token list and refunds | secret |
| `KASHIER_MODE` | `test` or `live` (each has its own keys) | plain |
| `PAYMENT_PROVIDER` | `kashier` | plain |

Kashier has no subscriptions API, so **Era runs the billing**:

1. **Subscribe** opens Kashier's hosted page for the first month (USD, the plan's exact price). The card is saved under a monthly recurring agreement. Era records each checkout first, so the webhook can only credit the account and plan Era set.
2. **Webhook** `https://eraaistudio.vercel.app/api/kashier/webhook` (passed on every request; you can also register it in Kashier → Webhooks for `pay` and `refund`). Signatures are checked with the Payment API key. The first `pay` SUCCESS activates the plan for one month and grants its credits. The card token comes from the webhook, or from Kashier's token list.
3. **Renewals**: the daily cron `/api/cron/kashier-renewals` (07:41 UTC) charges each saved card when its month ends (Pay with token, `CONTAUTH`, no 3DS). Paid: unused plan credits expire, the month is granted, and the plan runs another month. Declined: `past_due` (new jobs paused), with retries 1, 3 and 7 days after the month ended; after the fourth failure the plan is `unpaid`. A charge with no answer is never repeated: the attempt waits for Kashier's webhook, and you're emailed if it waits more than a day.
4. **Update card and pay** (Settings, when a renewal is unpaid): a hosted checkout for that month that also saves the new card.
5. **Cancel** stops the next renewal. When the month ends the plan ends, its unused plan credits expire, and the card token is deleted at Kashier.
6. **Refunds** made in the Kashier dashboard arrive as `refund` / `partial_refund` webhooks and take the payment's credits back.

Not available with Kashier: upgrades (customers cancel and subscribe again), a customer billing portal, and dispute webhooks (handle chargebacks in /admin → Billing). Test-mode payments grant nothing unless `BILLING_ACCEPT_TEST_PAYMENTS=true`.

**Database.** Apply `supabase/migrations/20261021120000_kashier_billing.sql` (approval) after the Stripe migration.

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
