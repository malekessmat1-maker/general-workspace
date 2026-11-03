# Era AI on Convex — migration guide (Phase A: the backend)

Status: the Convex backend in `era-ai/convex/` is complete and tested against a local backend. The Next.js app still
runs on Supabase; switching its call sites is Phase B. Nothing here has been deployed to a cloud Convex deployment.

```
cd era-ai
npm run typecheck:convex      # tsc -p convex
npm run test:convex           # 40 convex-test cases (vitest, edge-runtime / node)
npx convex dev --local        # or CONVEX_AGENT_MODE=anonymous npx convex dev: a local backend
node --experimental-strip-types convex/migrate/e2e.script.mjs   # end-to-end on that local backend (see "Testing")
```

## 1. How the backend is shaped

| Supabase | Convex |
|---|---|
| `public`, `billing`, `private` tables with RLS | One Convex table per table that holds app data (`convex/schema.ts`), 46 tables (including the extended `users`) plus Convex Auth's other tables |
| Token-gated `SECURITY DEFINER` functions `server_*` (`p_token` = `ERA_SERVER_TOKEN`) | One **internal** function per RPC, same name, same `p_*` arguments, same JSON result (`convex/rpc/*.ts`) |
| `supabase.rpc(fn, { p_token, ...args })` from the Next.js server | `convex.mutation(api.gateway.call, { token: ERA_SERVER_TOKEN, fn, args })` — `convex/gateway.ts` checks the token (constant time) and dispatches to the internal function. `p_token` in `args` is accepted and ignored. |
| One transaction + row locks (`for update`) per RPC | One Convex mutation per RPC. Convex mutations are serializable: anything the SQL serialised with a lock (the customer's wallet / billing account, the month's spend row, the controls row for the daily limit, a job or render row) is read inside the mutation, so concurrent calls that touch it conflict and are retried in order. The gateway runs the RPC as a nested mutation of its own, so it stays one transaction. |
| RLS policies for what customers read directly | Public queries/mutations in `convex/account.ts` that take the caller from the Convex Auth session (`getAuthUserId`) and check owner / `is_admin` explicitly. |
| Supabase Auth | Convex Auth (`convex/auth.ts`, `convex/auth.config.ts`): Password provider with email confirmation codes and password-reset codes (Resend), bcrypt-compatible `crypto`. |
| Webhook routes in Next.js | HTTP actions in `convex/http.ts` → Node-runtime actions in `convex/webhooks/node.ts`. |
| `raise exception` | `ConvexError({ code, message })` with the SQLSTATE the SQL used (22023, 42501, P0002, 23505, 23514…). The whole mutation rolls back, as the transaction did. |

Conventions that keep results identical:

- **Column names are unchanged** (snake_case), so `to_jsonb(row)` results keep their keys; `id` is the Convex document id.
- **Timestamps are ISO-8601 UTC strings** (`toISOString()`, millisecond precision), dates are `YYYY-MM-DD`. Both sort as
  strings, so they are used directly in index ranges (`expires_at <= now`, "today's exports").
- **SQL NULL is an explicit `null`** in every document, so results keep their nulls.
- **Credits stay integer tenths**; billing amounts and cents stay integers. Claude USD amounts (`numeric(12,6)`) are
  stored as integer micro-dollars (`est_cost_micro`, `cost_micro`, `month_spend_micro`, …) so the governor's comparisons
  are exact; results convert back to USD numbers.
- **Old ids keep working.** Every imported row keeps its Supabase primary key in `legacy_id` (indexed). Every argument
  that names a row (`p_user_id`, `p_job_id`, `p_render_id`, `p_operation_id`, …) accepts the Convex id *or* the old
  uuid, so links, storage keys and provider metadata made before the switch still resolve.
- **Customers are identified by a uuid at the RPC boundary.** Every account has one: the Supabase id for imported
  accounts, a new `crypto.randomUUID()` at sign-up (`users.legacy_id`). The gateway rewrites every `user_id` in a
  result to that uuid. That keeps Stripe/PayPal/Kashier metadata (`era_user_id`, `client_reference_id`, PayPal
  `custom_id`), storage keys (`uploads/<user>/…`, `results/<user>/…`) and the app's uuid checks on user ids working.
  Other ids in results (jobs, renders, operations…) are Convex ids for new rows.
- `profiles` is merged into Convex Auth's `users` table (profile fields are optional there because Convex Auth creates
  the document first; the sign-up callback fills them in, as `private.handle_new_user` did).

## 2. Tables

Keys: **legacy** = the row's Supabase id is kept in `legacy_id` (unique per table, used by the import);
**natural** = the import upserts on that column.

| Postgres table | Convex table | Import key | Notes |
|---|---|---|---|
| `auth.users` | `users` + `authAccounts` | legacy (`id`) | email (lowercased), created_at, `email_confirmed_at` → `emailVerificationTime` + `authAccounts.emailVerified`, `encrypted_password` (bcrypt) → `authAccounts.secret`. Sessions and refresh tokens are not imported. |
| `public.profiles` | `users` (merged) | legacy (`id`) | full_name, is_admin, unlimited, priority, stripe_customer_id, stripe_subscription_id, epoch_mode, epoch_features, created_at |
| `private.admin_emails` | `admin_emails` | natural (email) | lowercased |
| `private.server_secret` | — | — | replaced by the `ERA_SERVER_TOKEN` env var |
| `private.settings` | — | — | only held `free_signup_credits = 0`; there is no free tier, so nothing to keep |
| `public.projects` | `projects` | natural (ref) | |
| `public.orders` | `orders` | natural (session_id) | |
| `public.api_keys` | `api_keys` | legacy | key hashes only |
| `public.credit_ledger` (retired studio ledger) | `credit_ledger` | legacy | still read by video jobs and auto-refill |
| `public.video_jobs` + `private.video_job_links` | `video_jobs` (`provider`, `provider_job_id` merged in) | legacy | the provider ids were private for RLS reasons; customer reads (`account.projectVideos`) leave them out |
| `private.video_webhook_events` | `video_webhook_events` | natural (event_id) | |
| `private.auto_refill` | `auto_refill` | natural (user_id) | |
| `billing.controls` | `billing_controls` | single row | |
| `billing.accounts` | `billing_accounts` | natural (user_id) | |
| `billing.subscriptions` | `billing_subscriptions` | legacy | every write goes through `writeSubscription`, which runs the `claude.follow_subscription` trigger's effects in the same mutation |
| `billing.payments`, `periods`, `plan_changes` | `billing_payments`, `billing_periods`, `billing_plan_changes` | legacy | |
| `billing.lots` | `billing_lots` | legacy | `ord` kept (allocation order); CHECK constraints re-checked on every change (`patchLot`) |
| `billing.operations` | `billing_operations` | legacy | the "one active job per account" unique index is enforced by `open_operation` |
| `billing.reservations`, `reservation_lots` | `billing_reservations`, `billing_reservation_lots` | legacy / natural (reservation_id, lot_id) | |
| `billing.usage_reports`, `ledger`, `shortfalls`, `incidents`, `provider_events`, `audit_log`, `drafts`, `payment_failures`, `notifications`, `provider_checks`, `provider_spend` | `billing_*` (same names) | legacy | the ledger and audit log are append-only: no function patches or deletes them |
| `billing.kashier_checkouts`, `kashier_cards`, `kashier_renewals` | `kashier_checkouts`, `kashier_cards`, `kashier_renewals` | natural (order_id / subscription_ref / order_id) | the partial unique indexes (one open attempt, paid once) are enforced in the functions |
| `public.claude_settings` | `claude_settings` | natural (key) | |
| `public.claude_wallets` | `claude_wallets` | natural (user_id) | |
| `public.claude_jobs` | `claude_jobs` + `claude_transcripts` | legacy | `transcript` (word timings, can be large) moved to `claude_transcripts` as JSON text; the job keeps `transcript_meta` (language, model, preview times) for `job_json` |
| `public.claude_credit_ledger` | `claude_credit_ledger` | legacy | append-only; the partial unique indexes (grant/revoke once per payment, charge/refund once per job, one project charge, one Epoch charge/refund) are checked in `ledgerRow` |
| `public.claude_usage` | `claude_usage` | legacy | |
| `public.claude_spend_months`, `claude_spend_days` | same | natural (month / day) | USD → micro-dollars |
| `public.claude_byok_keys` | `claude_byok_keys` | natural (user_id) | ciphertext only |
| `public.claude_renders` | `claude_renders` | legacy | |
| `public.epoch_runs` | `epoch_runs` | natural (job_id) | |
| `public.epoch_jobs` | `epoch_jobs` | legacy | |
| `public.epoch_webhook_events` | `epoch_webhook_events` | natural (event_id) | |

Indexes: every per-customer, per-job or per-key read uses an index (`withIndex`); the only full scans are the single-row `billing_controls`, the operator checks named in §7 and the import's row counts. The index list is in `schema.ts` (139). Index names say their
fields (`by_user_type_created`, …).

Triggers → code: `billing.ledger_append_only` / `claude.append_only` (nothing writes those tables except inserts),
`claude.follow_subscription` (`writeSubscription` in `lib/billing.ts`), `private.handle_new_user`
(`afterUserCreatedOrUpdated` in `auth.ts`: profile fields, admin + unlimited once an `admin_emails` address is
confirmed, an empty wallet on first use).

## 3. RPCs

136 internal functions: all 133 `server_*` functions in `supabase/migrations/` (in their latest definition) and three
base-schema functions the repository has no SQL for (`server_create_api_key`, `server_resolve_api_key`,
`server_record_purchase`, see §7). Reads that use the clock (`now()` in SQL) are internal **mutations** so they can read
it; pure reads are internal queries. The gateway registry (`RPCS` in `gateway.ts`) is the complete list.

Internal helpers (`claude.*`, `billing.*`, `private.*` in SQL) are plain TypeScript in `convex/lib/claude.ts` and
`convex/lib/billing.ts` (`move_credits` → `moveCredits`, `lock_wallet` → `lockWallet`, `state` → `governorState`,
`current_plan`, `payment_blocked`, `lock_account`, `close_reservation`, `release_part`, `consume_part`, `true_up`,
`rollover`, `stop_operation`, `sync_project`, `spend_add` / `spend_return`, `raise_incident`, …).

Customer-session functions (Supabase RLS reads and the authenticated RPCs) are public, in `convex/account.ts`:

| Supabase | Convex |
|---|---|
| `profiles` select own row (`lib/account.ts`) | `api.account.profile` (id = the uuid; also balance_tenths) |
| `projects` select own / by ref (owner or admin) | `api.account.myProjects`, `api.account.project` |
| `video_jobs` select (owner or admin) | `api.account.projectVideos` |
| `api_keys` select own active keys | `api.account.myApiKeys` |
| `orders` select own | `api.account.myOrders` |
| `update_profile(p_full_name)` | `api.account.updateProfile` |
| `revoke_api_key(p_id)` | `api.account.revokeApiKey` |
| admin: `projects` queue, `profiles` by email, `admin_set_project_status` | `api.account.adminProjects`, `api.account.adminUserByEmail`, `api.account.adminSetProjectStatus` |

## 4. Webhooks (HTTP actions)

Each endpoint is at `https://<deployment>.convex.site/<path>`. `http.ts` reads the raw body and headers and hands them to
a Node-runtime action (`webhooks/node.ts`), which runs **the app's own verification code unchanged**
(`verifyStripeSignature` and the Stripe provider, `verifySignature` for Epoch, the Kashier provider's
`verifyKashierSignature`, the mock provider's `verifyWebhook`, PayPal's verify-webhook-signature API call with the same
body) and then the same event pipeline (`receiveEvents` from `src/lib/billing/subscription-events.ts`, the Kashier
provider's `receiveWebhook`), with the RPC registry as its database. Status codes and bodies match the Next.js routes.

| Next.js route (kept for now) | Convex HTTP action | Verification | Effect |
|---|---|---|---|
| `POST /api/stripe/webhook` | `POST /stripe/webhook` | `Stripe-Signature`, 5-minute tolerance, `STRIPE_WEBHOOK_SECRET` | one-time purchases (`server_record_purchase`, auto-refill card), auto-refill backup, Stripe Billing events → billing ledger + VIVI credits |
| `POST /api/paypal/webhook` | `POST /paypal/webhook` | PayPal `verify-webhook-signature` API (`PAYPAL_WEBHOOK_ID`) | capture the approved order, record the purchase once |
| `POST /api/kashier/webhook` | `POST /kashier/webhook` | `x-kashier-signature` HMAC (`KASHIER_API_KEY`) | checkout paid → subscription + first payment; renewal outcomes; refunds |
| `POST /api/billing/webhook/[provider]` | `POST /billing/webhook/<provider>` | the selected provider's `verifyWebhook` (Stripe excluded, as before) | normalized billing events |
| `POST /api/epoch/webhook` | `POST /epoch/webhook` | `Epoch-Signature` (`t=…,v1=…`, several secrets while rotating, 300 s) over the raw bytes | `server_epoch_gen_event`: once per event id, finishes the job, refunds a failure once |

## 5. Environment variables (Convex deployment)

Set with `npx convex env set NAME=value` (the `NAME=value` form; `JWT_PRIVATE_KEY` starts with `-----`).

| Variable | Used by | Notes |
|---|---|---|
| `ERA_SERVER_TOKEN` | gateway | same value as the Next.js server's; 16+ characters. Replaces `private.server_secret`. |
| `ERA_MIGRATION_TOKEN` | `migrate/import:importRowsWithToken`, `countPage` | only during the import; **unset it afterwards** (the import door is closed while it is unset). 24+ characters. |
| `JWT_PRIVATE_KEY`, `JWKS` | Convex Auth | generate once (RS256, see the convex-auth docs). `CONVEX_SITE_URL` is provided by Convex. |
| `SITE_URL` | Convex Auth | the site's origin (redirects) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `OPS_EMAIL` | sign-up / reset codes, billing emails, ops notices | as in Vercel |
| `NEXT_PUBLIC_SITE_URL` | billing email links, Kashier return / webhook URLs (`src/content/site.ts`) | as in Vercel |
| `PAYMENT_PROVIDER` (or `BILLING_PAYMENT_PROVIDER`), `BILLING_ACCEPT_TEST_PAYMENTS`, `BILLING_RENEWAL_NOTICE_DAYS` | billing events | as in Vercel. Never set `PAYMENT_PROVIDER=mock` on a real deployment: `VERCEL_ENV` doesn't exist on Convex, so the simulator's guard is only `BILLING_MOCK_WEBHOOK_SECRET` being unset. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_PRICE_TAKE`, `STRIPE_PRICE_SCENE`, `STRIPE_PRICE_SEQUENCE`, `STRIPE_PRICE_FEATURE`, `STRIPE_PRICE_STUDIO` | Stripe webhook | a new webhook endpoint at the Convex URL gets its **own** signing secret: set `STRIPE_WEBHOOK_SECRET` to that one |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`, `PAYPAL_WEBHOOK_ID` | PayPal webhook | `PAYPAL_WEBHOOK_ID` of the webhook registered at the Convex URL |
| `KASHIER_MERCHANT_ID`, `KASHIER_API_KEY`, `KASHIER_SECRET`, `KASHIER_MODE` | Kashier webhook | |
| `EPOCH_API_URL`, `EPOCH_SERVICE_TOKEN`, `EPOCH_WEBHOOK_SECRET` | Epoch webhook | the endpoint answers 404 until all three are set, as before |
| `BILLING_MOCK_WEBHOOK_SECRET` | local tests only | |

Next.js gains `NEXT_PUBLIC_CONVEX_URL` (and keeps `ERA_SERVER_TOKEN`); the Supabase variables go away after Phase B.

## 6. Phase B: what changes in the Next.js app

Counted with `git grep` on this branch: **about 155 call sites in 45 files** (122 `server_*` RPC calls in 34 files,
14 direct table reads in 12 files, 16 Supabase Auth calls in 7 files, 3 session RPCs in 2 files).

**a. One transport change covers all 122 RPC calls.** `serverRpc` in `src/lib/supabase/server.ts` becomes
`new ConvexHttpClient(NEXT_PUBLIC_CONVEX_URL).mutation(api.gateway.call, { token: ERA_SERVER_TOKEN, fn, args })`.
`claudeRpc`, `renderRpc` and every injected `rpc` (billing, Kashier, Claude/render/Epoch stores) already go through it.
Files that call RPCs by name and need no other change: `src/lib/billing/subscription-events.ts` (17),
`src/lib/billing/kashier-billing.ts` (11), `src/app/api/admin/billing/route.ts` (10), `src/lib/claude/supabase-store.ts` (9),
`src/lib/render/supabase-store.ts` (8), `src/lib/epoch/server.ts` (7), `src/lib/epoch/store.ts` (7),
`src/app/api/admin/claude/route.ts` (6), `src/lib/billing/server.ts` (5), `src/lib/auto-refill.ts` (5),
`src/app/api/projects/[ref]/route.ts` (3), `src/app/api/stripe/webhook/route.ts` (3), and 1–2 each in
`src/app/admin/claude/page.tsx`, `src/app/admin/page.tsx`, `src/app/api/admin/epoch/features/route.ts`,
`src/app/api/admin/epoch/route.ts`, `src/app/api/billing/auto-refill/route.ts`, `src/app/api/claude/byok/route.ts`,
`src/app/api/claude/credits/route.ts`, `src/app/api/claude/jobs/[id]/frames/[n]/route.ts`,
`src/app/api/claude/renders/[id]/media/route.ts`, `src/app/api/claude/transcribe/[jobId]/media/route.ts`,
`src/app/api/keys/route.ts`, `src/app/api/oauth/token/route.ts`, `src/app/settings/page.tsx`, `src/lib/account.ts`,
`src/lib/api-auth.ts`, `src/lib/chat-data.ts`, `src/lib/claude/public-api.ts`, `src/lib/claude/sandbox.ts`,
`src/lib/claude/server.ts`, `src/lib/paypal.ts`, `src/lib/projects.ts`, `src/lib/render/sandbox.ts`.
`billingReady()` (it calls `server_billing_status`) is always true on Convex.

**b. Direct table reads (RLS) → `api.account.*`** (with the session's Convex Auth token):
`src/lib/account.ts` (profiles → `profile`), `src/app/projects/page.tsx` and `src/app/projects/[ref]/page.tsx`
(projects → `myProjects` / `project`), `src/app/api/files/route.ts` and `src/app/api/projects/[ref]/edit/route.ts`
(projects → `project`), `src/app/developers/page.tsx` and `src/app/settings/page.tsx` (api_keys → `myApiKeys`, orders →
`myOrders`), `src/app/admin/page.tsx` (projects queue → `adminProjects`; the profile count needs a small admin query or
an aggregate), `src/app/api/admin/claude/route.ts`, `src/app/api/admin/epoch/route.ts`,
`src/app/api/admin/epoch/features/route.ts` (profile by email → `adminUserByEmail`),
`src/app/api/admin/projects/[ref]/status/route.ts` (projects + `admin_set_project_status` → `adminSetProjectStatus`).

**c. Session RPCs:** `src/components/account/SettingsForms.tsx` (`update_profile` → `updateProfile`,
`revoke_api_key` → `revokeApiKey`).

**d. Auth → Convex Auth** (`@convex-dev/auth/react` + `@convex-dev/auth/nextjs`): `src/components/auth/AuthForm.tsx`
(signInWithPassword → `signIn("password", { flow: "signIn" })`, signUp → `flow: "signUp"`, verifyOtp/resend →
`flow: "email-verification"` with the emailed code, resetPasswordForEmail/updateUser → `flow: "reset"` /
`"reset-verification"`), `src/components/account/SettingsForms.tsx` (password change, sign out everywhere),
`src/components/layout/AccountMenu.tsx` (auth state), `src/app/auth/callback/route.ts` (magic-link/OTP exchange: no
longer needed, codes are entered in the form), `src/app/auth/signout/route.ts`, `src/lib/supabase/server.ts`
(`currentUser` → the Convex Auth session; the app's user id becomes `profile.id`, the uuid), `src/proxy.ts`
(session refresh → `convexAuthNextjsMiddleware`), `src/lib/supabase/client.ts` (removed).
Confirmation and reset are now 8-digit codes by email instead of links.

**e. Ids.** Customer ids stay uuids (the boundary rule above). Ids of rows created on Convex (jobs, renders, Epoch jobs,
operations, keys) are Convex ids, so uuid checks on those must also accept Convex ids:
`src/app/chat/[ref]/page.tsx`, `src/lib/claude/public-api.ts`, and the job/render id checks in
`src/app/api/claude/**` routes and `src/components/studio/StudioEditor.tsx`, `src/components/chat/EpochTools.tsx`,
`src/components/create/Composer.tsx`, `src/components/projects/PrecisionPanel.tsx`. Imported rows answer to both ids.
New storage keys should keep using the customer's uuid (`profile.id`).

**f. Webhooks:** register the Convex URLs (§8), then delete the Next.js webhook routes.
**g. Crons:** `/api/cron/sweep` and `/api/cron/kashier-renewals` keep working as they are (they only call RPCs);
moving them to `convex/crons.ts` is optional.
**h. Remove** `@supabase/ssr`, `@supabase/supabase-js`, `src/lib/supabase/*`, and the Supabase env vars once nothing
reads them.

## 7. Not ported, inferred, or different (and why)

- **Storage:** Era never used Supabase Storage. Files live in R2 / Vercel Blob / S3 / local disk (`src/lib/storage`), with
  keys like `uploads/<user uuid>/…`; source footage can be gigabytes, which suits those stores better than Convex file
  storage. Left as is; nothing to port. (Large JSON that used to sit in a `jsonb` column is the one storage-shaped
  change: transcripts moved to their own table.)
- **Inferred functions** (base schema, no SQL in the repository; rebuilt from call sites and HANDOVER.md — check them
  against production with `select pg_get_functiondef('public.<name>'::regproc)` before cutover):
  `server_create_api_key` (at most 10 active keys, unique hash), `server_resolve_api_key` (active key → owner,
  updates `last_used_at`), `server_record_purchase` (once per payment id: an `orders` row, pack credits into the
  retired `credit_ledger`, Priority flag), `update_profile`, `revoke_api_key`, `admin_set_project_status`
  (statuses `queued`, `in_production`, `delivered`, `cancelled`). Columns of `orders` beyond those the app reads are
  assumed (`credits` defaults to 0 on import).
- **Constraints enforced in code, not the database:** unique and partial-unique indexes (Convex has no unique
  indexes) are checked inside the same mutation before every insert, which is race-free because mutations are
  serializable. CHECK constraints are partly validators (enums, nullability) and partly explicit checks
  (`patchLot`, reservation sums, `ledgerRow`, length/format checks with SQLSTATE 23514).
- **Admin aggregates scan:** `server_claude_admin_overview` (this month's usage by model), `server_claude_cost_per_export`,
  `server_epoch_summary` and `server_billing_check_invariants` read every row in their window, like the SQL did. Fine
  at today's volume; if a month grows past tens of thousands of rows, move those totals to
  `@convex-dev/aggregate`. Convex's per-transaction read limits make them fail loudly rather than slowly.
- **Document size:** a Convex document is at most 1 MiB. `claude_jobs.input` gets the transcript text appended (up to
  400,000 characters, as in SQL) — fine for English, close to the limit for a 44-minute non-Latin transcript. The full
  transcript JSON is in `claude_transcripts` (also ≤ 1 MiB). A larger one is refused with an error, not truncated.
- **Retired SQL functions** (`claude.retired_*`, `claude.start_job_admit` / `create_project_admit` as separate names):
  the public wrappers' behaviour is ported; the retired Starter/Pro grant isn't (no grants were made with it).
- **Time:** `now()` is the transaction start in Postgres; in a Convex mutation `Date.now()` is also fixed for the whole
  mutation. Timestamps lose sub-millisecond precision on import.
- **Sessions:** customers sign in again once after the switch (refresh tokens are not migrated, on purpose). Accounts
  that never confirmed their email confirm it with a code, as Supabase required.
- **Unused RPCs kept:** the video-provider functions (`server_video_*`, provider removed 2026-10-19) and a few billing
  reads no route calls today are ported anyway, so nothing that exists in the database is lost.
- **Package additions** (all free / open source): `convex`, `@convex-dev/auth` (+ its peer `@auth/core`), `bcryptjs`
  (verifying imported hashes), dev: `convex-test`, `vitest` (3.2, the 4.x release didn't install cleanly with this npm),
  `@edge-runtime/vm`. `lucia` (Scrypt) and `jose` come with `@convex-dev/auth`.
- **Files outside `convex/`:** `package.json` (dependencies and the `typecheck:convex` / `test:convex` scripts) and
  `package-lock.json`. `npx convex ai-files install` also writes `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/` and
  `skills-lock.json` at the app root; those were removed again (only `convex/_generated/ai/guidelines.md` is kept).

## 8. Cutover plan

1. **Prepare** (no customer impact): create the production Convex deployment from this branch
   (`npx convex deploy`), set every variable in §5 except the webhook secrets, plus `ERA_MIGRATION_TOKEN`. Seed nothing:
   the import brings `billing_controls` (submissions stay as they are) and `claude_settings` (the ceiling).
2. **Rehearse** on a Convex preview/dev deployment with a fresh export (step 4); compare counts and spot-check customers.
3. **Freeze writes:** maintenance mode on the site (or pause Vercel), disable the cron jobs, and pause webhook deliveries
   (Stripe: disable the endpoint; Kashier/PayPal/Epoch: deliveries are retried for hours, so a short window is safe).
4. **Export and import:**
   `for t in <each table in §2>; do psql "$DB" -c "\copy (select row_to_json(x) from $t x) to 'export/$t.jsonl'"; done`
   (`auth.users`: `id, email, encrypted_password, email_confirmed_at, created_at` only), then
   `CONVEX_URL=… ERA_MIGRATION_TOKEN=… node convex/migrate/run.script.mjs export/` — safe to re-run; check
   `countPage` per table against `select count(*)`, run `server_billing_check_invariants` (must be `[]`) and compare a
   few wallets (`server_claude_wallet`) and billing summaries with Supabase.
5. **Re-point webhooks** to `https://<deployment>.convex.site/stripe/webhook`, `/paypal/webhook`, `/kashier/webhook`
   (also the webhook URL Era passes to Kashier: it comes from `NEXT_PUBLIC_SITE_URL` + the route — Phase B sends the
   Convex URL instead), `/billing/webhook/<provider>`, `/epoch/webhook`; set the new Stripe signing secret and PayPal
   webhook id in Convex.
6. **Switch** the app (Phase B build) with `NEXT_PUBLIC_CONVEX_URL`, unset `ERA_MIGRATION_TOKEN`, re-enable crons, lift
   maintenance, re-enable webhook deliveries (missed ones are re-sent and are idempotent).
7. **Rollback:** until step 6 nothing has changed on Supabase. After it, rolling back means re-pointing webhooks and the
   app to Supabase; writes made on Convex in between would have to be replayed (provider events are stored in
   `billing_provider_events` and can be re-delivered from the providers' dashboards). Keep Supabase read-only (not
   deleted) for at least a billing cycle.

## 9. Testing

- `npm run test:convex` — 40 cases in 6 suites (convex-test, in memory):
  `credits.test.ts` (reserve / charge / refund, insufficient credits, Idempotency-Key, revisions, plan grants and
  revocations, studio and Epoch charges), `governor.test.ts` (no ceiling, ceiling and daily cap, low-balance queue and
  downgrade, queued jobs starting, operator cancel, BYOK, daily export limits per plan and at midnight UTC, the
  past-due block), `jobs.test.ts` (transcript and render state machines, billing operations reserve → submit → usage →
  settle, cap breach, refund reversal, invariants, video jobs, Kashier renewals), `auth.test.ts` (gateway token,
  ownership in `account.ts` and in RPCs, bcrypt and Scrypt, imported-password sign-in and re-hash, sign-up with email
  code, admin promotion), `webhooks.test.ts` (Stripe, PayPal, Kashier, simulated provider and Epoch: valid and invalid
  signatures and their effects), `import.test.ts` (fixtures end to end, idempotency, refusal of orphan rows).
- `convex/migrate/e2e.script.mjs` against a running local backend (`npx convex dev --local`): imports
  `convex/migrate/fixtures/` twice and compares counts, calls RPCs through the gateway with old uuids, admits 6 parallel
  exports with credits for 2 (exactly 2 admitted — real optimistic concurrency), signs in with an imported bcrypt
  password, and sends forged and signed Stripe and Epoch webhooks over HTTP. It caught one thing the in-memory tests
  couldn't: Convex Auth verifies passwords inside a mutation, where timers aren't allowed, so bcrypt is checked
  synchronously.
- Fixtures (`convex/migrate/fixtures/*.jsonl`) are invented rows (example.test addresses, fake ids); no real data.

## Appendix: RPC map (old → new)

**rpc/billing.ts** (48)

| Supabase function | Convex function | Kind | Migration | Called from src |
|---|---|---|---|---|
| `server_billing_record_event` | `internal.rpc.billing.server_billing_record_event` | internalMutation | 20261015120000 | yes |
| `server_billing_mark_event` | `internal.rpc.billing.server_billing_mark_event` | internalMutation | 20261015120000 | yes |
| `server_billing_pending_events` | `internal.rpc.billing.server_billing_pending_events` | internalMutation | 20261015120000 | yes |
| `server_billing_upsert_subscription` | `internal.rpc.billing.server_billing_upsert_subscription` | internalMutation | 20261015120000 | yes |
| `server_billing_record_payment_failure` | `internal.rpc.billing.server_billing_record_payment_failure` | internalMutation | 20261015120000 | yes |
| `server_billing_set_payment_method` | `internal.rpc.billing.server_billing_set_payment_method` | internalMutation | 20261015120000 | yes |
| `server_billing_payment_dispute` | `internal.rpc.billing.server_billing_payment_dispute` | internalMutation | 20261015120000 | yes |
| `server_billing_claim_notification` | `internal.rpc.billing.server_billing_claim_notification` | internalMutation | 20261015120000 | yes |
| `server_billing_finish_notification` | `internal.rpc.billing.server_billing_finish_notification` | internalMutation | 20261015120000 | yes |
| `server_billing_renewals_due` | `internal.rpc.billing.server_billing_renewals_due` | internalMutation | 20261015120000 | yes |
| `server_billing_apply_payment` | `internal.rpc.billing.server_billing_apply_payment` | internalMutation | 20261015120000 | yes |
| `server_billing_reverse_payment` | `internal.rpc.billing.server_billing_reverse_payment` | internalMutation | 20261015120000 | yes |
| `server_billing_request_plan_change` | `internal.rpc.billing.server_billing_request_plan_change` | internalMutation | 20261015120000 | yes |
| `server_billing_fail_plan_change` | `internal.rpc.billing.server_billing_fail_plan_change` | internalMutation | 20261015120000 | yes |
| `server_billing_open_operation` | `internal.rpc.billing.server_billing_open_operation` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_begin_submit` | `internal.rpc.billing.server_billing_begin_submit` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_submission_outcome` | `internal.rpc.billing.server_billing_submission_outcome` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_record_usage` | `internal.rpc.billing.server_billing_record_usage` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_set_terminal` | `internal.rpc.billing.server_billing_set_terminal` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_settle` | `internal.rpc.billing.server_billing_settle` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_true_up` | `internal.rpc.billing.server_billing_true_up` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_delivery_failed` | `internal.rpc.billing.server_billing_delivery_failed` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_request_stop` | `internal.rpc.billing.server_billing_request_stop` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_save_draft` | `internal.rpc.billing.server_billing_save_draft` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_close_draft` | `internal.rpc.billing.server_billing_close_draft` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_provider_today` | `internal.rpc.billing.server_billing_provider_today` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_due` | `internal.rpc.billing.server_billing_due` | internalMutation | 20261015120000 | no (kept) |
| `server_billing_admin_overview` | `internal.rpc.billing.server_billing_admin_overview` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_set_controls` | `internal.rpc.billing.server_billing_admin_set_controls` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_adjust` | `internal.rpc.billing.server_billing_admin_adjust` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_resolve_incident` | `internal.rpc.billing.server_billing_admin_resolve_incident` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_resolve_shortfall` | `internal.rpc.billing.server_billing_admin_resolve_shortfall` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_freeze` | `internal.rpc.billing.server_billing_admin_freeze` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_unfreeze` | `internal.rpc.billing.server_billing_admin_unfreeze` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_release_unsent` | `internal.rpc.billing.server_billing_admin_release_unsent` | internalMutation | 20261015120000 | yes |
| `server_billing_admin_settle_manual` | `internal.rpc.billing.server_billing_admin_settle_manual` | internalMutation | 20261015120000 | yes |
| `server_billing_report_incident` | `internal.rpc.billing.server_billing_report_incident` | internalMutation | 20261015120000 | yes |
| `server_billing_subscription_context` | `internal.rpc.billing.server_billing_subscription_context` | internalQuery | 20261015120000 | yes |
| `server_billing_drafts` | `internal.rpc.billing.server_billing_drafts` | internalQuery | 20261015120000 | yes |
| `server_billing_status` | `internal.rpc.billing.server_billing_status` | internalQuery | 20261015120000 | yes |
| `server_billing_operation` | `internal.rpc.billing.server_billing_operation` | internalQuery | 20261015120000 | no (kept) |
| `server_billing_operation_by_job` | `internal.rpc.billing.server_billing_operation_by_job` | internalQuery | 20261015120000 | no (kept) |
| `server_billing_summary` | `internal.rpc.billing.server_billing_summary` | internalQuery | 20261015120000 | yes |
| `server_billing_project_operations` | `internal.rpc.billing.server_billing_project_operations` | internalQuery | 20261015120000 | no (kept) |
| `server_billing_chat_projects` | `internal.rpc.billing.server_billing_chat_projects` | internalQuery | 20261015120000 | no (kept) |
| `server_billing_project_refs` | `internal.rpc.billing.server_billing_project_refs` | internalQuery | 20261015120000 | yes |
| `server_billing_ledger` | `internal.rpc.billing.server_billing_ledger` | internalQuery | 20261015120000 | no (kept) |
| `server_billing_check_invariants` | `internal.rpc.billing.server_billing_check_invariants` | internalQuery | 20261015120000 | yes |

**rpc/claude.ts** (38)

| Supabase function | Convex function | Kind | Migration | Called from src |
|---|---|---|---|---|
| `server_claude_start_job` | `internal.rpc.claude.server_claude_start_job` | internalMutation | 20261020120000 | yes |
| `server_claude_finish_job` | `internal.rpc.claude.server_claude_finish_job` | internalMutation | 20261019120000 | yes |
| `server_claude_claim_queued` | `internal.rpc.claude.server_claude_claim_queued` | internalMutation | 20261019120000 | yes |
| `server_claude_wallet` | `internal.rpc.claude.server_claude_wallet` | internalMutation | 20261020120000 | yes |
| `server_claude_governor` | `internal.rpc.claude.server_claude_governor` | internalMutation | 20261019120000 | no (kept) |
| `server_claude_grant_plan` | `internal.rpc.claude.server_claude_grant_plan` | internalMutation | 20261019150000 | yes |
| `server_claude_revoke_payment` | `internal.rpc.claude.server_claude_revoke_payment` | internalMutation | 20261019150000 | yes |
| `server_claude_admin_set_ceiling` | `internal.rpc.claude.server_claude_admin_set_ceiling` | internalMutation | 20261019120000 | yes |
| `server_claude_admin_adjust` | `internal.rpc.claude.server_claude_admin_adjust` | internalMutation | 20261019120000 | yes |
| `server_claude_admin_cancel_job` | `internal.rpc.claude.server_claude_admin_cancel_job` | internalMutation | 20261019120000 | yes |
| `server_claude_admin_overview` | `internal.rpc.claude.server_claude_admin_overview` | internalMutation | 20261019190000 | yes |
| `server_claude_byok_save` | `internal.rpc.claude.server_claude_byok_save` | internalMutation | 20261019170000 | yes |
| `server_claude_byok_delete` | `internal.rpc.claude.server_claude_byok_delete` | internalMutation | 20261019170000 | yes |
| `server_claude_byok_get` | `internal.rpc.claude.server_claude_byok_get` | internalMutation | 20261019170000 | yes |
| `server_create_project` | `internal.rpc.claude.server_create_project` | internalMutation | 20261020120000 | yes |
| `server_claude_transcript_begin` | `internal.rpc.claude.server_claude_transcript_begin` | internalMutation | 20261019190000 | yes |
| `server_claude_transcript_sandbox` | `internal.rpc.claude.server_claude_transcript_sandbox` | internalMutation | 20261019190000 | yes |
| `server_claude_transcript_finish` | `internal.rpc.claude.server_claude_transcript_finish` | internalMutation | 20261019190000 | yes |
| `server_claude_admin_set_transcriber_snapshot` | `internal.rpc.claude.server_claude_admin_set_transcriber_snapshot` | internalMutation | 20261019190000 | yes |
| `server_claude_set_previews` | `internal.rpc.claude.server_claude_set_previews` | internalMutation | 20261023120000 | yes |
| `server_claude_cost_per_export` | `internal.rpc.claude.server_claude_cost_per_export` | internalMutation | 20261023120000 | yes |
| `server_claude_render_begin` | `internal.rpc.claude.server_claude_render_begin` | internalMutation | 20261022120000 | yes |
| `server_claude_render_sandbox` | `internal.rpc.claude.server_claude_render_sandbox` | internalMutation | 20261022120000 | yes |
| `server_claude_render_progress` | `internal.rpc.claude.server_claude_render_progress` | internalMutation | 20261022120000 | yes |
| `server_claude_render_finish` | `internal.rpc.claude.server_claude_render_finish` | internalMutation | 20261022120000 | yes |
| `server_claude_render_sweep` | `internal.rpc.claude.server_claude_render_sweep` | internalMutation | 20261022120000 | yes |
| `server_claude_admin_set_renderer_snapshot` | `internal.rpc.claude.server_claude_admin_set_renderer_snapshot` | internalMutation | 20261022120000 | yes |
| `server_claude_job` | `internal.rpc.claude.server_claude_job` | internalQuery | 20261019120000 | yes |
| `server_claude_thread` | `internal.rpc.claude.server_claude_thread` | internalQuery | 20261019120000 | yes |
| `server_claude_chats` | `internal.rpc.claude.server_claude_chats` | internalQuery | 20261019120000 | yes |
| `server_claude_history` | `internal.rpc.claude.server_claude_history` | internalQuery | 20261027180000 | yes |
| `server_claude_transcript_media` | `internal.rpc.claude.server_claude_transcript_media` | internalQuery | 20261019190000 | yes |
| `server_claude_job_transcript` | `internal.rpc.claude.server_claude_job_transcript` | internalQuery | 20261019190000 | yes |
| `server_claude_transcriber_snapshot` | `internal.rpc.claude.server_claude_transcriber_snapshot` | internalQuery | 20261019190000 | yes |
| `server_claude_render_media` | `internal.rpc.claude.server_claude_render_media` | internalQuery | 20261022120000 | yes |
| `server_claude_render_get` | `internal.rpc.claude.server_claude_render_get` | internalQuery | 20261022120000 | yes |
| `server_claude_render_for_job` | `internal.rpc.claude.server_claude_render_for_job` | internalQuery | 20261022120000 | yes |
| `server_claude_renderer_snapshot` | `internal.rpc.claude.server_claude_renderer_snapshot` | internalQuery | 20261022120000 | yes |

**rpc/epoch.ts** (16)

| Supabase function | Convex function | Kind | Migration | Called from src |
|---|---|---|---|---|
| `server_epoch_set_mode` | `internal.rpc.epoch.server_epoch_set_mode` | internalMutation | 20261027120000 | yes |
| `server_epoch_record_run` | `internal.rpc.epoch.server_epoch_record_run` | internalMutation | 20261027120000 | yes |
| `server_epoch_mark_final` | `internal.rpc.epoch.server_epoch_mark_final` | internalMutation | 20261027120000 | yes |
| `server_epoch_summary` | `internal.rpc.epoch.server_epoch_summary` | internalMutation | 20261027120000 | yes |
| `server_epoch_set_features` | `internal.rpc.epoch.server_epoch_set_features` | internalMutation | 20261027180000 | yes |
| `server_epoch_gen_start` | `internal.rpc.epoch.server_epoch_gen_start` | internalMutation | 20261027180000 | yes |
| `server_epoch_gen_submitted` | `internal.rpc.epoch.server_epoch_gen_submitted` | internalMutation | 20261027180000 | yes |
| `server_epoch_gen_finish` | `internal.rpc.epoch.server_epoch_gen_finish` | internalMutation | 20261027180000 | yes |
| `server_epoch_gen_progress` | `internal.rpc.epoch.server_epoch_gen_progress` | internalMutation | 20261027180000 | yes |
| `server_epoch_gen_event` | `internal.rpc.epoch.server_epoch_gen_event` | internalMutation | 20261027180000 | yes |
| `server_epoch_prune_events` | `internal.rpc.epoch.server_epoch_prune_events` | internalMutation | 20261027180000 | no (kept) |
| `server_epoch_mode` | `internal.rpc.epoch.server_epoch_mode` | internalQuery | 20261027120000 | yes |
| `server_epoch_run` | `internal.rpc.epoch.server_epoch_run` | internalQuery | 20261027120000 | yes |
| `server_epoch_user` | `internal.rpc.epoch.server_epoch_user` | internalQuery | 20261027180000 | yes |
| `server_epoch_gen_get` | `internal.rpc.epoch.server_epoch_gen_get` | internalQuery | 20261027180000 | yes |
| `server_epoch_gen_list` | `internal.rpc.epoch.server_epoch_gen_list` | internalQuery | 20261027180000 | yes |

**rpc/kashier.ts** (10)

| Supabase function | Convex function | Kind | Migration | Called from src |
|---|---|---|---|---|
| `server_billing_kashier_checkout_create` | `internal.rpc.kashier.server_billing_kashier_checkout_create` | internalMutation | 20261021120000 | yes |
| `server_billing_kashier_checkout_paid` | `internal.rpc.kashier.server_billing_kashier_checkout_paid` | internalMutation | 20261021120000 | yes |
| `server_billing_kashier_card_save` | `internal.rpc.kashier.server_billing_kashier_card_save` | internalMutation | 20261021120000 | yes |
| `server_billing_kashier_renewal_begin` | `internal.rpc.kashier.server_billing_kashier_renewal_begin` | internalMutation | 20261021120000 | yes |
| `server_billing_kashier_renewal_finish` | `internal.rpc.kashier.server_billing_kashier_renewal_finish` | internalMutation | 20261021120000 | yes |
| `server_billing_kashier_checkout` | `internal.rpc.kashier.server_billing_kashier_checkout` | internalQuery | 20261021120000 | yes |
| `server_billing_kashier_card` | `internal.rpc.kashier.server_billing_kashier_card` | internalQuery | 20261021120000 | no (kept) |
| `server_billing_kashier_due` | `internal.rpc.kashier.server_billing_kashier_due` | internalQuery | 20261021120000 | yes |
| `server_billing_kashier_open_attempt` | `internal.rpc.kashier.server_billing_kashier_open_attempt` | internalQuery | 20261021120000 | yes |
| `server_billing_kashier_renewal` | `internal.rpc.kashier.server_billing_kashier_renewal` | internalQuery | 20261021120000 | yes |

**rpc/legacy.ts** (24)

| Supabase function | Convex function | Kind | Migration | Called from src |
|---|---|---|---|---|
| `server_video_job_create` | `internal.rpc.legacy.server_video_job_create` | internalMutation | 20261011150000 | no (kept) |
| `server_video_job_transition` | `internal.rpc.legacy.server_video_job_transition` | internalMutation | 20261011150000 | no (kept) |
| `server_video_job_refund` | `internal.rpc.legacy.server_video_job_refund` | internalMutation | 20261011150000 | no (kept) |
| `server_video_webhook_seen` | `internal.rpc.legacy.server_video_webhook_seen` | internalMutation | 20261011150000 | yes |
| `server_project_rename` | `internal.rpc.legacy.server_project_rename` | internalMutation | 20261012120000 | yes |
| `server_project_update_prompt` | `internal.rpc.legacy.server_project_update_prompt` | internalMutation | 20261012120000 | yes |
| `server_project_remove` | `internal.rpc.legacy.server_project_remove` | internalMutation | 20261012120000 | yes |
| `server_create_api_key` | `internal.rpc.legacy.server_create_api_key` | internalMutation | base schema (inferred) | yes |
| `server_resolve_api_key` | `internal.rpc.legacy.server_resolve_api_key` | internalMutation | base schema (inferred) | yes |
| `server_record_purchase` | `internal.rpc.legacy.server_record_purchase` | internalMutation | base schema (inferred) | yes |
| `server_auto_refill_save` | `internal.rpc.legacy.server_auto_refill_save` | internalMutation | 20261012200000 | yes |
| `server_auto_refill_set_active` | `internal.rpc.legacy.server_auto_refill_set_active` | internalMutation | 20261012200000 | yes |
| `server_auto_refill_claim` | `internal.rpc.legacy.server_auto_refill_claim` | internalMutation | 20261012200000 | yes |
| `server_auto_refill_finish` | `internal.rpc.legacy.server_auto_refill_finish` | internalMutation | 20261012200000 | yes |
| `server_video_job_get` | `internal.rpc.legacy.server_video_job_get` | internalQuery | 20261011150000 | no (kept) |
| `server_video_job_by_provider` | `internal.rpc.legacy.server_video_job_by_provider` | internalQuery | 20261011150000 | no (kept) |
| `server_video_jobs_for_project` | `internal.rpc.legacy.server_video_jobs_for_project` | internalQuery | 20261011150000 | no (kept) |
| `server_video_jobs_due` | `internal.rpc.legacy.server_video_jobs_due` | internalQuery | 20261011150000 | no (kept) |
| `server_video_jobs_stale` | `internal.rpc.legacy.server_video_jobs_stale` | internalQuery | 20261011150000 | no (kept) |
| `server_video_jobs_attention` | `internal.rpc.legacy.server_video_jobs_attention` | internalQuery | 20261011150000 | no (kept) |
| `server_list_projects_live` | `internal.rpc.legacy.server_list_projects_live` | internalQuery | 20261012120000 | no (kept) |
| `server_project_live` | `internal.rpc.legacy.server_project_live` | internalQuery | 20261012120000 | no (kept) |
| `server_api_entitled` | `internal.rpc.legacy.server_api_entitled` | internalQuery | 20261012180000 | yes |
| `server_auto_refill_status` | `internal.rpc.legacy.server_auto_refill_status` | internalQuery | 20261012200000 | no (kept) |
