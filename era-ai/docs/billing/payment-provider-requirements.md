# Payment provider requirements (none selected)

Era's credit ledger doesn't depend on any payment provider. One adapter turns a provider's **signed** webhooks into a few neutral events and performs a few hosted actions:
- the adapter: `src/lib/billing/payments/<provider>.ts`;
- the contract it implements: `PaymentProvider` in `src/lib/billing/payments/types.ts`.

Everything else is shared by every provider: the grant rules, rollover, export allowances, payment checks, duplicate protection, retries, notices and the operator tools.

**Status:**
- **No provider is selected** (`BILLING_PAYMENT_PROVIDER` is unset). Plans can't be bought, and the webhook endpoint answers 404.
- The only adapter is the **simulator** (`payments/mock.ts`). It signs its webhooks like a real provider, which lets every flow be tested without money. It runs only in local development and tests, and is refused on every Vercel deployment.

## Required capabilities

Era refuses to sell through a provider that lacks any of these (`REQUIRED_CAPABILITIES`).

| Capability | Why Era needs it |
|---|---|
| Recurring charges to a **securely stored payment method** after one initial authorization | Monthly plans renew automatically. |
| **Hosted payment entry** (the provider's page or embedded fields) | Card details are typed into the provider's systems and never reach Era's servers. Era stores no card data. |
| **Signed webhooks** with a timestamp | Era accepts only notifications it can verify, and rejects replays (the simulator allows 5 minutes). |
| **Payment-succeeded events** | A unique payment id, the subscription id, subtotal, discount, total, currency, and the reason (first payment, renewal or plan change). Plus a test-mode flag. Credits are granted once per payment id, only for a confirmed payment. |
| **Payment-failed events** with the attempt number and the next retry time | Failed renewals are recorded, grant nothing, and the customer is told. |
| **Automatic retries** of failed renewals | A card that fails once can still renew. |
| **Subscription events** | Status, current period end, cancel at period end, end date, and the Era account and plan ids Era attaches at checkout. These keep Era's view of the subscription current. They never grant credits. |
| **Refund events**, full and partial, tied to the original payment | Unused credits are revoked, and spent credits become a shortfall. |
| **Dispute events** (opened, won, lost) tied to the original payment | Opened: new paid work is frozen for review. Lost: reversed like a chargeback. |
| **Cancellation** at the end of the period, through the API or a hosted page | Customers can cancel from Settings. |
| **Hosted payment-method update** | Customers can replace their card on the provider's page. |
| **Idempotency keys** on API requests | A retried or double-clicked request never creates a second checkout, change or charge. |
| **Test mode** | The live validation plan runs without real money first. |

Optional:
- **Immediate prorated upgrades.** Without them, Era doesn't offer upgrades.
- **Upcoming-renewal events.** Era sends its own reminders anyway.

## Questions to ask a candidate provider

- Does it accept a business in your country, and pay out to your bank?
- Is it a **merchant of record** (it charges the customer in its own name and handles sales tax, VAT and receipts)? Or is it a **payment processor**, where those are yours? This changes your tax obligations and the legal pages.
- Which payment methods can be charged again automatically (cards, wallets)?
- What are the fees, payout timing and any reserves?
- How do its subscription statuses map to Era's: `incomplete`, `trialing`, `active`, `past_due`, `unpaid`, `paused`, `canceled`, `expired`?
- How does it sign webhooks (header, algorithm, timestamp tolerance)?
- Does tax appear as a separate line? Era requires the subtotal (tax added on top) or the total (tax included) to equal the plan price exactly.
- Does it email customers itself about receipts, renewals and failed payments? If it sends renewal reminders, you may leave Era's off (`BILLING_RENEWAL_NOTICE_DAYS` unset) so customers don't get two.
- Which PCI self-assessment applies when you use its hosted page or fields?

## Adding the chosen provider

This is a code change, reviewed and tested with mocks before any live use. Nothing is activated until you approve it.

1. Write the adapter from the provider's **official** API documentation.
   - `verifyWebhook`: checks the signature and timestamp, then turns each event into Era's `BillingEvent`. Only confirmed payments become `payment_succeeded`.
   - `startSubscription`: a hosted checkout carrying `era_user_id` and `era_plan_id` metadata and an idempotency key.
   - `changePlan`: prorates and charges now. When the provider refuses, it throws `ProviderRequestError` with `definite: true`, so the customer is told they weren't charged.
   - `cancelAtPeriodEnd` and `manageUrl`.
2. Register it in `payments/registry.ts`.
3. Add tests that feed the provider's documented example payloads through the adapter, and run the end-to-end tests with it.
4. Configure it (configuration.md, section 3).
5. Update the legal and pricing pages to name the provider.
6. Run Phase 1 of the [live validation plan](live-validation-plan.md) in test mode, with your approval.

## What Era stores about payments

- The provider name.
- The provider's ids for the subscription, customer, payments and prices.
- Amounts, currency and status.
- Whether a payment method is on file (`present`, `missing` or `unknown`).

Era never receives, stores or logs card numbers, security codes or bank details.

## Rules for any future provider change

1. **Inspect before removing anything.** Count subscriptions by provider and status, plan payments, recent payment failures and unprocessed events. The billing views in /admin show them once the ledger is installed. Write the counts down.
2. **Existing subscriptions stay where they were bought.** The ledger records every subscription and payment as (provider, the provider's own id), so two providers can run side by side.
   - Era offers its own actions (upgrade, cancel, payment method) only for subscriptions at the selected provider.
   - Customers on an older provider are told to email you.
3. **Keep the old provider's webhook working until its last subscription has ended.** Renewals, refunds and disputes must keep arriving. Stored events are always processed under the provider they came from, even after a switch.
4. **Never cancel, refund or move a subscription as part of a provider change** without a written migration plan you have approved.
5. **Payment methods can't move through Era.** Era never stores card details, so it has nothing to move. There are two ways to move customers:
   - The two providers arrange a secure, PCI-compliant data transfer between themselves.
   - Customers subscribe again at the new provider.

   Either way needs its own plan (below).
6. **History is never deleted.** The ledger is append-only. Payments, periods, events and incidents from the old provider stay and stay auditable.

### What a migration plan must answer

- **Who:** which customers move, and when (a list from the ledger, by subscription).
- **Dates and allowances:** how renewal dates line up, so no period is paid twice or skipped, and how each customer's current allowance and rollover carry over (normally they stay as they are; the next grant comes from the new provider's first confirmed payment).
- **No double charges:** stop renewal at the old provider *before* the first charge at the new one, then cancel the old subscription only after the new one's first payment is confirmed. Era raises a "duplicate subscription" incident if one account ever has two live subscriptions.
- **Customers:** what they're told, and when, and how they confirm (re-entering a card is the customer's action, on the provider's page).
- **Undo:** what happens if the new provider's first charge fails.
- **Checks:** the live tests to run, with your approval, before and after.
