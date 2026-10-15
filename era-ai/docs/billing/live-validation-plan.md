# Live validation plan (needs your explicit approval for each phase)

Nothing here has been run. Claude Code will not apply the migration, take a payment, call Motionvid, render, export or spend any credits without your separate approval for that phase. Phases are bounded and stop at the first surprise.

## Phase 0: install the ledger (no money moves)

Approval needed for: applying `20261015120000_billing_ledger.sql` to Supabase.
1. Apply the migration.
2. Run `server_billing_check_invariants`; expect `[]`.
3. Open /admin → Billing; expect "ledger installed" and the **emergency stop ON**.
4. Open Settings → Usage & billing as a normal user; expect "Plans aren't on sale yet" and zero balances.

Stop if any check fails. The migration only adds the `billing` schema.

## Phase 1: one plan, the chosen provider's test mode (no real money)

**Prerequisite:** you've selected a payment provider, and its adapter has been added, reviewed and tested with mocks. Today none is selected.

**Approval needed for:**
- the provider's test-mode keys and webhook on production, for the length of the test;
- `BILLING_ACCEPT_TEST_PAYMENTS=true`, temporarily;
- one test plan, with placeholder values you choose.

**Limits:** one test account you control, test cards only, at most 3 checkouts, 1 upgrade, 1 cancellation and 2 refunds, within one hour.

1. Subscribe with a test card. Expect exactly one grant, matching the configured allowance, and the subscription in Settings.
2. Resend the same payment event from the provider's dashboard. Expect no second grant ("already applied").
3. Use the provider's test card that fails on renewal, or its test clock, to make a renewal fail. Expect: the failure is listed in /admin, nothing is granted, one email arrives, and Settings shows past due. Then let the retry succeed. Expect exactly one renewal grant.
4. Remove and re-add the payment method on the provider's page. Expect Settings to show it missing, then present.
5. Upgrade to a second test plan (if the provider supports immediate prorated upgrades). Expect a prorated charge and only the difference granted.
6. Refund the first payment. Expect its unused credits revoked; with nothing spent, no shortfall and no freeze.
7. Refund partially on another payment. Expect a freeze and a "partial refund" incident; resolve it.
8. Cancel from Settings. Expect the end date shown, one confirmation email, and no further charges.
9. Run **Check ledger consistency**. Expect `[]`.
10. Clean up: remove `BILLING_ACCEPT_TEST_PAYMENTS`, switch to the live keys and webhook, and set the plan values you actually want.

## Phase 2: Motionvid observation, owner-run (real credits; you run it, Era doesn't)

Era's gate keeps Motionvid disabled, so this phase can't spend through Era. Its purpose is to answer the open questions in motionvid-capabilities.md before anyone considers enabling a path. Only if you approve, run these yourself in your Motionvid account. Limit: at most 3 single-scene jobs (model `miltos-4`, documented flat estimate 5 credits), so at most about 15 credits plus any export minutes.
1. One job to completion with a webhook to a request-inspection URL you control. Record `estimated_credits`, the `credits_cost` on the completed job and in `video.completed`, and whether they match.
2. One job canceled mid-way. Record what `GET /v1/videos/{id}` and `video.canceled` report about credits, and how long cancellation took.
3. Ask Motionvid support in writing:
   - Is there a per-job spending cap or guaranteed maximum?
   - Is there an idempotency key?
   - Is `credits_cost` the job's total?
   - How are failed and canceled jobs' charges reported per job?
   - Can a partial MP4 be retrieved for a stopped job?

Era can enable a Motionvid path only if Motionvid documents an enforceable cap or guaranteed maximum. That would be a code change, reviewed and tested again with mocks before any live test.

## Phase 3: first capped-risk Motionvid jobs (real credits; only with your approval)

**Prerequisites:** the ledger migration is applied, and you've chosen the daily limit.

**Approval needed for:** setting `MOTIONVID_CAPPED_RISK=on` with a small `MOTIONVID_DAILY_CREDIT_LIMIT` (for example 30), adding about 40 credits and a few minutes of export (unit `export`, in quarter-minutes, e.g. 20) to one test account of yours with **Adjust allowance…**, and lifting the emergency stop.

**Limits:** one account, at most 3 single-scene graphics (Motionvid's flat estimate is 5 credits each), within one hour. Stop at the first surprise.

1. **One graphic.** Expect:
   - 8 credits set aside, raised to the estimate + 50% once Motionvid replies;
   - the charge equal to Motionvid's `credits_cost`, with the rest released;
   - the cross-check row showing "matches";
   - invariants `[]`.
2. **Out of credits.** Lower the account's credits below what the next video needs, then try another. Expect:
   - the chat to stop with "You're out of credits";
   - either nothing sent, or the queued job cancelled at once with nothing charged.

   Check Motionvid's dashboard too.
3. **Daily limit.** Set it just above today's commitment and try one more video. Expect it to be refused or cancelled, with nothing charged.
4. **Afterwards:** turn the emergency stop back on, or leave capped risk on with the daily limit you actually want.
