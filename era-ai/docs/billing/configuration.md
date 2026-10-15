# Configuration requirements

Nothing below has been switched on. Each step is yours to decide. Steps marked **approval** change the live database or take real money.

## 1. Apply the ledger migration (approval)

`supabase/migrations/20261015120000_billing_ledger.sql` adds a separate, non-exposed `billing` schema. It does not change existing tables. Until it's applied, the site shows "Plans aren't open yet", /admin shows "ledger not installed", and no plan can be bought (so no subscription events can arrive). One-time orders (Priority, API access) keep working as before.
- It has been tested on a throwaway PostgreSQL 16; production runs PostgreSQL 17. Run `scripts/billing-test-db.sh` to repeat the 66 billing tests (53 run against the database).
- After applying it, `server_billing_check_invariants` should return `[]`, and **/admin → Billing** should load with the **emergency stop ON**.

## 2. Plan values (you decide; nothing was invented)

Edit `src/content/plans.ts`. A plan is sold only when **every** value is set:

| Value | Meaning |
|---|---|
| `priceCents` | Price per billing period in US cents. It must equal the provider price's amount exactly, or payments raise an incident and grant nothing. |
| `interval` | `"month"` or `"year"`, matching the provider price. |
| `generationCredits` | Credits granted per paid period (1 credit = 1 Motionvid credit). |
| `exportMinutes` | Export allowance per period, in multiples of 0.25. |
| `generationRolloverLimit` | The most unused credits carried into the next period (0 = none). |
| `exportRolloverMinutes` | The most unused export minutes carried over (0 = none; multiples of 0.25). |

Reference only: the old one-time packs listed "30 / 50 / 100 export minutes per refill" and "Unlimited exports" by tier. Those were one-time packs in Era's old credit units, so they were **not** reused.

## 3. Payment provider (not selected)

No provider is selected, so plans can't be bought. Choose one first ([payment-provider-requirements.md](payment-provider-requirements.md)). A reviewed adapter for it is then added to the code. After that:

1. In the provider, create **one recurring price per plan**, each priced exactly as in `plans.ts`. Don't put a discount on them: discounted payments aren't granted.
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

## 3b. Motionvid with capped risk (approved; off until you switch it on)

How it works is described in motionvid-capabilities.md. To turn it on:

1. Apply the ledger migration (step 1). Customers need plan credits: plans must be on sale (step 3), or you add credits with **Adjust allowance…** in /admin.
2. In Vercel, set:
   - `MOTIONVID_CAPPED_RISK=on`
   - `MOTIONVID_DAILY_CREDIT_LIMIT=<credits>` (required): the most Motionvid credits all customers together may commit in one UTC day. There is no default; choose it from your Motionvid balance. A set-aside counts on the day it is made. It is given back only when Motionvid reports the real cost (a finished video counts what it cost) or nothing was sent. A video that failed or was stopped after it was sent keeps its whole set-aside counted, because Motionvid reports no cost for it.
   - `MOTIONVID_SAFETY_MARGIN_PERCENT` (optional, 0–50, default **50**)

   `VIDEO_PROVIDER=motionvid` and `MOTIONVID_API_KEY` are already set. `MOTIONVID_WEBHOOK_SECRET` is recommended: finished videos are then saved and settled straight away, not only when someone looks.
3. In /admin → Billing, lift the emergency stop when you're ready. It starts on.
4. Run Phase 3 of the live validation plan first, with your approval.

To turn it off at once, remove `MOTIONVID_CAPPED_RISK` or press **Emergency stop…**. Videos already sent are still followed, cancelled when asked and settled, as long as `VIDEO_PROVIDER=motionvid` and the API key stay set. On Vercel nothing new is sent without Blob storage (`BLOB_READ_WRITE_TOKEN`), because finished videos couldn't be kept.

## 4. Optional switches

- `BILLING_ACCEPT_TEST_PAYMENTS=true` lets **test-mode** payments grant credits. It's off by default. Set it only during the approved test in live-validation-plan.md, then remove it.
- `BILLING_RENEWAL_NOTICE_DAYS` (a whole number from 1 to 30): Era emails each customer this many days before their plan renews. When it's unset, Era sends no renewal reminders (you decide; leave it unset if the provider sends its own).
- **Customer emails** (renewal reminders, failed payments, a removed payment method, cancellation) need `RESEND_API_KEY` and an `EMAIL_FROM` address on a domain verified in Resend. Without them, nothing breaks: each notice is recorded as "not sent".
- The emergency stop (in /admin) starts **on**. Lift it only once a provider with an enforceable maximum exists (it doesn't today; see motionvid-capabilities.md).

## 5. Background work

The cron at `/api/video-jobs/sweep` also does three billing jobs: it retries stored payment events, sends due renewal reminders and follows billable jobs. On the current Vercel plan it runs **once a day**. Payment retries mainly rely on the provider redelivering webhooks (Era answers 503 until it can process them) and on the **Retry payment events now** button. A more frequent cron needs a paid Vercel plan.

## 6. Policies still missing (flagged, not invented)

| Topic | What happens now | Decide |
|---|---|---|
| Cancellation or expiry | Credits already granted stay usable. Nothing new is granted. | Keep, or expire at period end? |
| Failed renewals (past due) | Credits already granted stay usable while the provider retries. Nothing new is granted until a payment succeeds. | Keep, or pause paid work while past due? |
| Renewal reminders | Off until you set `BILLING_RENEWAL_NOTICE_DAYS`. | How many days before renewal (if Era sends them)? |
| Failed or cancelled Motionvid videos | The customer is charged nothing, because Motionvid reports no cost for them. Any cost is yours and shows in the cross-check. | Keep? |
| Motionvid overruns | Above the set-aside amount, the cost is yours. Recover it with **Adjust allowance…** if you choose. | Recover, or absorb? |
| Downgrades | Not offered in Era. A portal downgrade raises an incident. | Allow? When does it take effect, and what's granted? |
| Partial refunds | Account frozen, and a person decides what to revoke. | A rule (e.g. proportional)? |
| Refund window for plans | Not published. The refunds page says plan terms will appear when plans are on sale. | Write the plan refund terms. |
| Refunded upgrade | The period keeps its raised level (no re-mint). Incident raised. | Restore the level? |
| Which rollover limit applies after an upgrade | The **renewing** plan's limit. | Confirm. |
| Studio credits (old packs and sign-up bonus) | Still used by the manual production queue. Packs are no longer sold, so customers can't top them up. | How should plans relate to manual work? |
| API access | A one-time $49 unlock. Past Sequence/Feature/Studio pack buyers keep it. | Include it in any plan? |
| Shortfall recovery | Resolved by an operator. The customer's card is never charged automatically. | Invoice, write off or deduct? |
