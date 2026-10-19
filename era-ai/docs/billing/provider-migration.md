# Payment provider change: inspection and migration rules

Lemon Squeezy was removed on 2026-10-15 at your request. No replacement has been chosen. This page records what was checked before removal, what was removed, and the rules for any later provider change.

## What was inspected

Inspected on 2026-10-15 with read-only queries on the production database. Nothing was changed.

| Record | Found |
|---|---|
| Billing ledger (`billing` schema: subscriptions, plan payments, periods, plan credits) | **Not installed.** The migration was never applied, so none of these exist. |
| One-time orders (`public.orders`) | **0 rows.** |
| Saved payment methods and auto-refill (`private.auto_refill`) | **0 rows.** Era has never stored a card or a provider payment-method reference. |
| Studio credit history (`public.credit_ledger`) | 14 rows: 6 sign-up bonuses (+480 credits) and 8 project charges (−67). **No purchases.** Unchanged. |
| Lemon Squeezy webhook in production | Answered **503 "Not configured"**, because its settings were never complete. So Lemon Squeezy couldn't have delivered an order or a subscription to Era. |

**Conclusion.** No Era transaction history, subscription or stored payment method was linked to Lemon Squeezy. Removing it cancelled nothing, refunded nothing and lost nothing. Studio credits are untouched.

**What Era can't see** is anything inside your Lemon Squeezy account, such as a store, products or test orders. Check its dashboard before you close it.

**Environment variables.** Era no longer reads `LEMONSQUEEZY_API_KEY`, `LEMONSQUEEZY_STORE_ID`, `LEMONSQUEEZY_VARIANT_ID` or `LEMONSQUEEZY_WEBHOOK_SECRET`. You can delete them in Vercel. Claude Code didn't touch them.

## What was removed and what stayed

- **Removed:**
  - the Lemon Squeezy checkout, its webhook (`/api/lemonsqueezy/webhook`), the Lemon.js overlay and its success page;
  - the subscription-webhook parser;
  - the variant-based plan settings;
  - the Lemon Squeezy wording on the legal and pricing pages, which only showed when Lemon Squeezy was configured (it never was).
- **Replaced by:**
  - a provider-neutral layer (`src/lib/billing/payments/`);
  - the event rules in `src/lib/billing/subscription-events.ts`;
  - plan price references in `BILLING_PRICE_<PLAN>`.
  
  See [payment-provider-requirements.md](payment-provider-requirements.md).
- **Unchanged:** the credit rules, reservations, rollover, export allowances, payment checks and duplicate-charge protections. All of them live in the ledger and its rules, not in the provider code.
- **Unchanged:** one-time products (Priority, API access) still use the existing checkout. That is PayPal when it is configured (production uses PayPal's **sandbox**, so no real money moves), otherwise Stripe. It was not chosen or changed as part of this work.

## Rules for any future provider change

1. **Inspect before removing anything.** Count subscriptions by provider and status, plan payments, recent payment failures and unprocessed events. The billing views in /admin show them once the ledger is installed. Write the counts down, as above.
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
