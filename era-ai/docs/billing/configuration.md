# Configuration requirements

Nothing below has been switched on. Each step is yours to decide. Steps marked **approval** change the live database or take real money.

## 1. Apply the ledger migration (approval)

`supabase/migrations/20261015120000_billing_ledger.sql` adds a separate, non-exposed `billing` schema. It does not change existing tables. Until it's applied, the site shows "Plans aren't open yet", /admin shows "ledger not installed", and no plan can be bought (so no subscription events can arrive). One-time orders (Priority, API access) keep working as before.
- It has been tested on a throwaway PostgreSQL 16; production runs PostgreSQL 17. Run `scripts/billing-test-db.sh` to repeat the 53 billing tests (45 run against the database).
- After applying it, `server_billing_check_invariants` should return `[]`, and **/admin → Billing** should load with the **emergency stop ON**.

## 2. Plan values (you decide; nothing was invented)

Edit `src/content/plans.ts`. A plan is sold only when **every** value is set:

| Value | Meaning |
|---|---|
| `priceCents` | Price per billing period in US cents. It must equal the Lemon Squeezy variant's price exactly, or payments raise an incident and grant nothing. |
| `interval` | `"month"` or `"year"`, matching the variant. |
| `generationCredits` | Credits granted per paid period (1 credit = 1 Motionvid credit). |
| `exportMinutes` | Export allowance per period, in multiples of 0.25. |
| `generationRolloverLimit` | The most unused credits carried into the next period (0 = none). |
| `exportRolloverMinutes` | The most unused export minutes carried over (0 = none; multiples of 0.25). |

Reference only: the old one-time packs listed "30 / 50 / 100 export minutes per refill" and "Unlimited exports" by tier. Those were one-time packs in Era's old credit units, so they were **not** reused.

## 3. Lemon Squeezy

1. Create a subscription product with **one variant per plan**, each priced exactly as in `plans.ts`. Don't put a discount on them: discounted payments aren't granted.
2. Set each variant id in Vercel as a plain environment variable:
   - `LEMONSQUEEZY_VARIANT_TAKE`
   - `LEMONSQUEEZY_VARIANT_SCENE`
   - `LEMONSQUEEZY_VARIANT_SEQUENCE`
   - `LEMONSQUEEZY_VARIANT_FEATURE`
   - `LEMONSQUEEZY_VARIANT_STUDIO`

   Each plan needs its own variant.
3. In the existing webhook (same URL, `/api/lemonsqueezy/webhook`), add these events:
   - `subscription_created`, `subscription_updated`, `subscription_cancelled`, `subscription_resumed`, `subscription_expired`, `subscription_paused`, `subscription_unpaused`
   - `subscription_payment_success`, `subscription_payment_failed`, `subscription_payment_recovered`, `subscription_payment_refunded`
   - plus the existing `order_created` and `order_refunded`.
4. If your customer portal lets customers switch plans, consider turning that off. Era grants upgrades only when Era requested them; a portal change raises an incident and grants nothing.
5. Subscriptions paid with PayPal can't be changed through the Lemon Squeezy API (their docs). Era tells those customers to contact you for upgrades.

Existing secrets stay as they are: `LEMONSQUEEZY_API_KEY`, `LEMONSQUEEZY_STORE_ID`, `LEMONSQUEEZY_WEBHOOK_SECRET` and `LEMONSQUEEZY_VARIANT_ID` (the one-time product). Never paste keys into chat.

## 4. Optional switches

- `BILLING_ACCEPT_TEST_PAYMENTS=true` lets **test-mode** payments grant credits. It's off by default. Set it only during the approved test in live-validation-plan.md, then remove it.
- The emergency stop (in /admin) starts **on**. Lift it only once a provider with an enforceable maximum exists (it doesn't today; see motionvid-capabilities.md).

## 5. Background work

The cron at `/api/video-jobs/sweep` now also retries stored payment events and follows billable jobs. On the current Vercel plan it runs **once a day**. Payment retries mainly rely on Lemon Squeezy's own retries (about 5 s, 25 s and 125 s) and the **Retry payment events now** button. A more frequent cron needs a paid Vercel plan.

## 6. Policies still missing (flagged, not invented)

| Topic | What happens now | Decide |
|---|---|---|
| Cancellation or expiry | Credits already granted stay usable. Nothing new is granted. | Keep, or expire at period end? |
| Downgrades | Not offered in Era. A portal downgrade raises an incident. | Allow? When does it take effect, and what's granted? |
| Partial refunds | Account frozen, and a person decides what to revoke. | A rule (e.g. proportional)? |
| Refund window for plans | Not published. The refunds page says plan terms will appear when plans are on sale. | Write the plan refund terms. |
| Refunded upgrade | The period keeps its raised level (no re-mint). Incident raised. | Restore the level? |
| Which rollover limit applies after an upgrade | The **renewing** plan's limit. | Confirm. |
| Studio credits (old packs and sign-up bonus) | Still used by the manual production queue. Packs are no longer sold, so customers can't top them up. | How should plans relate to manual work? |
| API access | A one-time $49 unlock. Past Sequence/Feature/Studio pack buyers keep it. | Include it in any plan? |
| Shortfall recovery | Resolved by an operator. The customer's card is never charged automatically. | Invoice, write off or deduct? |
