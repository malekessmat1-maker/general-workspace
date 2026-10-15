# Operator recovery guide

Everything here happens in **/admin → Billing** (admins only). Every action asks for a reason and is recorded with your email in `billing.audit_log` and, for balance changes, in the append-only ledger. You can't edit or delete history: you correct it with new, explained entries.

Golden rules:
- **Never release a reservation because time passed.** Release only when you've confirmed in the provider's records that the job never arrived, or settle it with the real figures.
- **Never resubmit a job whose outcome is unknown** until you've confirmed in the provider's dashboard that it isn't there. A second submission is a second bill.
- **The emergency stop blocks new submissions only.** Jobs already running at a provider stop only if that provider honours cancellation. Motionvid's cancellation is cooperative, and work already done is still charged.

## Emergency stop

- **When:** a cap breach, an unexplained charge, a provider incident, or any doubt about spending.
- **How:** Billing → "Emergency stop…" with a reason. New billable jobs are refused at once, and jobs reserved but not yet sent are released when the sweep reaches them.
- **Automatic:** a provider charge above a job's enforceable maximum turns it on by itself (`system:cap-breach`).
- **Lifting it:** only after the cause is understood. "Lift the stop…" with a reason. It starts **on** after the migration is applied.

## Uncertain submission (`submission_uncertain`)

The request may or may not have reached the provider. Its reservation stays held, and it counts as the customer's active job.
1. Press **Look up**. If the provider supports lookup by submission key and the job is found, it's bound and followed automatically.
2. Otherwise, search the provider's dashboard around the time shown.
   - **Found:** note its final cost, then **Settle by hand…** with the real figures. If it's still running, wait and check again.
   - **Not there:** **Release…** with a reason such as "not in provider job list at 14:05". Everything goes back to the customer.

## Missing or conflicting usage (`reconciling`)

The job ended but the provider gave no final cost, or its figures disagree (a total that went down, a final total that changed, or mixed report types). The reservation stays held.
- Press **Check** to read the provider again. If a final figure arrives, the job settles itself.
- Otherwise take the real figures from the provider's records and **Settle by hand…**. Your figures replace the provider's reports for that job. If they exceed the reservation, it's treated as a cap breach (see below).

## Cap breach (critical incident)

The provider charged more than the job's enforceable maximum. Era has already charged the reserved maximum, recorded the excess as a **shortfall**, frozen the customer and turned on the **emergency stop**.
1. Confirm the figures in the provider's records.
2. Contact the provider: their cap didn't hold. Keep the stop on until they explain it.
3. Decide the excess: absorb it (resolve the shortfall as "written off") or recover it under your terms. Never charge the customer's card automatically.
4. Resolve the shortfall, then the incident, then **Unfreeze…** the customer.

## Refunds, chargebacks and shortfalls

- **Full refund** (arrives by webhook): the payment's unused credits are revoked, and work it funds is stopped. Spent credits become a **shortfall** and the customer is **frozen**. Projects and downloads stay available.
- **Disputes** (arrive by webhook):
  - **Opened:** the customer is frozen with a `payment_disputed` incident while the bank decides. Answer the dispute at the provider.
  - **Lost:** the payment is reversed automatically, the same as a full refund.
  - **Won:** a second, warning incident tells you. Resolve both incidents and **Unfreeze…**.
- **Chargeback by hand:** if a lost dispute's notification never arrived, use **Record chargeback…** with the provider name (as shown in the events list) and the provider's payment id. It does the same as a full refund.
- **Partial refund:** the customer is frozen with a "partial refund" incident, and nothing is revoked automatically (no policy is configured). Decide how many credits it covers. Remove them with **Adjust allowance…** (negative amount, a reason, and export in quarter-minutes). Then resolve the incident and unfreeze.
- **Resolving a shortfall:** record what happened ("customer paid by invoice", "written off", "deducted 30 credits via adjustment"). Unfreezing needs every shortfall and account-blocking incident resolved first.

## Payment events that didn't process

- **"Payment events waiting"** lists events still waiting or needing review. Most fix themselves: a payment that arrives before its subscription is redelivered by the provider (Era answers 503 until it can process it) and retried by the background sweep.
- **Retry payment events now** processes them immediately.
- After 10 failed attempts an event stops retrying and raises a critical incident. Read its error. The common causes are below.
  - **`payment_unmatched`:** the subscription had no Era account, its price isn't a configured plan, or the plan bought at checkout doesn't match. If the customer paid, either configure the plan and retry, or refund them at the provider.
  - **`payment_amount_mismatch`:** wrong currency, a discount, or a price different from the plan's configured price. Nothing was granted. Fix the price or the plan, or refund. If you decide to honour it, grant by **Adjust allowance…** with a reason.
  - **`plan_change_unmatched`:** a plan change Era didn't request (for example on the provider's own pages). Nothing was granted. Decide the difference manually.
  - **`duplicate_subscription`:** one account now has two live subscriptions, which may mean a double charge. Check the provider, then refund or cancel the extra one there. The refund webhook revokes its credits.
  - **`test_payment`:** a test-mode payment. It is never granted unless `BILLING_ACCEPT_TEST_PAYMENTS=true` (only during an approved test).
  - **`upgrade_refunded`:** the period keeps its raised level, so a repeat upgrade would grant nothing. Adjust by hand if the customer upgrades again in the same period.

## Failed payments and past-due plans

- **"Failed payments, last 30 days"** lists every failed attempt. A failed payment never grants anything. The customer is emailed once when it first fails and once when the provider stops retrying.
- **"Plans with an unpaid renewal"** lists subscriptions that are past due or unpaid, with whether a payment method is on file.
- Nothing to do while the provider retries. If retries end, the customer can update their card on the provider's page from Settings. The provider's next successful charge grants the renewal once. Era never charges a card by itself.

## Motionvid with capped risk

- **`cost_overrun` (critical):** a Motionvid video cost more than its estimate plus the margin.
  - The customer was charged only the set-aside amount. Their account stays open.
  - The emergency stop turned on by itself.
  - Check the job in Motionvid's dashboard. Decide whether to recover the excess (**Adjust allowance…**, with a reason) or absorb it. Then resolve the incident and lift the stop.
  - Overruns are listed under "Jobs that cost more than was set aside".
- **`unreported_provider_usage` (warning):** a Motionvid video failed or was cancelled. Motionvid reports no cost for those, so the customer was charged nothing. Check the cross-check for any cost, then resolve the incident.
- **`provider_usage_mismatch` (warning):** Motionvid's balance didn't move as Era expected. Either a job's reported cost didn't match the balance change, or the balance dropped between jobs. Common causes:
  - failed or cancelled videos, which Motionvid doesn't report;
  - someone using the Motionvid account outside Era;
  - a top-up, which shows as a negative gap and isn't flagged.

  Compare with Motionvid's dashboard.
- **Billable job accepted but not recorded:** Motionvid accepted a video but Era's database didn't record it after three tries. Era already sent a cancel by the job's id. Check the job in Motionvid's records, then **Release** it (nothing is charged to the customer).
- **Couldn't cancel a job at the provider:** a stop couldn't be delivered after three tries. It is retried on every refresh; if it keeps failing, check Motionvid.
- **A finished video can't be delivered** (`stuck_operation`): the video finished but couldn't be copied into storage five times. Its set-aside stays held. Check Blob storage, then refresh the job.
- **Daily limit reached:** new Motionvid videos are refused, or cancelled before they start, until the next UTC day. Nothing is charged. You get one email. The admin page shows today's commitment against the limit; raise `MOTIONVID_DAILY_CREDIT_LIMIT` only on purpose.
- **"Out of credits" in the chat:** this is the customer's own balance, not an incident. The chat stops and offers plans. Nothing is made or charged until they have enough credits again.

## Ledger consistency

**Check ledger consistency** runs every invariant: lots against reservations, ledger against balances, closed jobs holding nothing, revoked lots holding no free credits, one active job per account, every grant backed by a payment, and every shortfall frozen. It should return `[]`. Anything else is a bug: turn on the emergency stop and investigate before changing balances.

## Customer questions

- **"Why can't I start?"** The settings page gives the exact reason: not enough credits on their plan (the popup offers upgrades or plans), their account is paused, or videos are paused for everyone (not their plan; upgrading won't help).
- **"Where's my video?"** Finished videos and verified partials are under Settings → Plan & allowance. If nothing playable was saved, the request details are kept.
