# Era AI — handover

## 1. What's live in the code

| Feature | Status | Needs |
| --- | --- | --- |
| Home, Pricing, Style Test, Upload, Legal, 404/error | Complete | Content approval (§5) |
| Light / dark mode | Complete | — |
| Style Test → saved brief → attached to upload | Complete (brief stored in the visitor's browser) | — |
| Uploads (drag & drop, progress, retry, validation) | Complete | S3-compatible bucket for production (§2.2) |
| Project submission (`/api/projects`) | Complete — writes `projects/ERA-XXXXXX.json` to storage | Optional email alerts (§2.3) |
| Stripe Checkout for 5 packs + Priority | Complete | Stripe keys (§2.1) |
| Purchase records via webhook | Complete — writes `orders/<session>.json` | Webhook secret (§2.1) |
| Customer accounts / live credit balance | **Not built** (see §6) | Decision + auth/database |

Nothing pretends to work: without keys, checkout says it isn't connected and offers email; without
storage in production, uploads say so.

## 2. Integrations

### 2.1 Stripe
1. Create a restricted or secret key → `STRIPE_SECRET_KEY`.
2. Dashboard → Developers → Webhooks → add `https://<domain>/api/stripe/webhook`, event
   `checkout.session.completed` → copy the signing secret to `STRIPE_WEBHOOK_SECRET`.
3. Products don't need to exist in Stripe: prices are sent inline from `src/content/pricing.ts`.
4. Test with card `4242 4242 4242 4242`, then switch to live keys.

### 2.2 Storage (uploads + records)
Any S3-compatible bucket. Cloudflare R2 is a good fit (no egress fees for large video).
1. Create a **private** bucket and an access key limited to it.
2. Set `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, and `S3_ENDPOINT` (R2/MinIO).
3. Add a CORS rule so browsers can upload directly:
   ```json
   [{ "AllowedOrigins": ["https://era-ai.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
   ```
4. Files land at `uploads/<date>/<uuid>/<name>`; jobs at `projects/<ref>.json`; purchases at `orders/<id>.json`.

Without S3, development uses `./.data/`. A single always-on server can do the same in production with
`ALLOW_LOCAL_STORAGE=true` (not suitable for serverless hosts such as Vercel).

### 2.3 Email alerts (Resend)
Set `RESEND_API_KEY`, `OPS_EMAIL`, `EMAIL_FROM` (verified sender domain). New projects and orders are
emailed to the team. Without them, events are logged to the server console.

### 2.4 Rate limiting
`src/lib/rate-limit.ts` is in-memory (per instance). For multi-instance hosting, swap the `Map` for
Redis/Upstash with the same function signature.

## 3. Editing content

All copy and data live in `src/content/` — no hunting through components:

| File | Controls |
| --- | --- |
| `site.ts` | Name, description, contact email, navigation, footer links |
| `pricing.ts` | Pack names/prices/credits/blurbs, Priority price and copy, **credit rates** |
| `captions.ts` | Caption styles, animations, sizes, swatches, sample line |
| `motion.ts` | Motion types and their elements |
| `palettes.ts` | Preset palettes and custom defaults |
| `faq.ts` | FAQ (used on Home and Pricing) |

Legal pages are in `src/app/legal/*/page.tsx`. After legal review set `LEGAL_REVIEWED = true` in
`src/components/legal/LegalPage.tsx` to remove the draft notice.

**Adding a caption style or motion element** means adding an entry in `content/` *and* its visual in
`CaptionPreview.tsx` (`styleClass`, `baseSize`, `wordStyle`) or `MotionPreview.tsx` (`examples`).
TypeScript will flag any missing case.

## 4. Adding pages

1. Create `src/app/<route>/page.tsx` exporting `metadata` (title, description, canonical).
2. Use `container-era`, `SectionHeader`, `Button` and tokens from DESIGN_SYSTEM.md.
3. Add the route to `src/app/sitemap.ts` and, if needed, `content/site.ts` navigation.

## 5. Items requiring client approval

Marked `CLIENT-APPROVAL` in code.

- **Credit rates** per finished minute (captions 20, +Type 1 30, +Type 3 60, +Type 2 120) — working
  assumptions that drive every on-site estimate (`content/pricing.ts`).
- **Pack names** (Take, Scene, Sequence, Feature, Studio), blurbs, and "Recommended" on Sequence.
- **Priority claim** — "around half the wait" is the client's stated positioning; make sure operations
  can honour it. Terms say it does not guarantee a delivery time.
- **Refund policy** (`/legal/refunds`), Terms and Privacy — plain-language drafts, need a lawyer.
- **Contact email** `hello@era-ai.com` and domain `era-ai.com` are placeholders.
- **Units:** the brief said "250 tokens" for the $20 pack and "credits" elsewhere; the site uses
  **credits** throughout.
- **Inspiration image:** the brief referenced an attached image; none was received, so the art
  direction was developed independently. Share it to align further.
- **Proof:** no testimonials, client logos, stats or case studies were invented. Adding real work
  samples (short muted loops) and genuine reviews is the single biggest conversion upgrade available.

## 6. Recommended next phase

1. **Accounts & credit balances** — sign-in (e.g. Auth.js or Clerk) + Postgres: link Stripe orders by
   email, show balance, deduct per project, project status page.
2. **Real work reel** — replace code-drawn plates with client footage loops.
3. **Analytics** — privacy-friendly (Plausible/Vercel Analytics) with events on: style test step
   completion, upload started/submitted, checkout started.
4. **Resumable uploads** for very large files (S3 multipart) — current single-PUT limit is 5 GB.

## 7. Deployment

**Vercel (recommended with S3/R2 storage):** import the repo, set root directory to `era-ai`, add the
env vars from `.env.example`, deploy. Set `NEXT_PUBLIC_SITE_URL` to the production domain.

**Single server / Docker:** `npm ci && npm run build && npm start` behind HTTPS (Node ≥ 20.9). Local
storage is available with `ALLOW_LOCAL_STORAGE=true` and a persistent volume for `.data/`.

Before every release: `npm run check` (typecheck, lint, tests, build).

The site has **not** been deployed as part of this engagement.

---

## 8. Accounts, credits and generation (phase 2 — added 2026-10-11)

### What was connected
| Service | Resource | Notes |
| --- | --- | --- |
| Supabase | project `era-ai` (`hwodwdsotsjhkgrwyjno`, us-east-1) | Auth + Postgres. To free a slot on the free plan, **veylon-staging was paused** at the client's request — restore it from the Supabase dashboard when needed (needs a free slot or a paid plan). |
| Vercel Blob | store `era-ai-uploads` (private, iad1) | Footage uploads straight from the browser, multipart for large files. Downloads only via `/api/files` (owner or admin). |
| Vercel env | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `ERA_SERVER_TOKEN` (sensitive), `NEXT_PUBLIC_SITE_URL`, `BLOB_READ_WRITE_TOKEN` | Set on the `era-ai` project. |

### Database design (see migrations in Supabase)
- `profiles`, `credit_ledger` (append-only; balance = sum of deltas), `projects`, `orders`, `api_keys` —
  all with row-level security (owners read their rows; admins read all projects/profiles; no direct writes).
- Privileged writes go through `server_*` functions that require `ERA_SERVER_TOKEN`, which lives only in
  `private.server_secret` and the Vercel env. Rotate: `update private.server_secret set token = encode(extensions.gen_random_bytes(32),'hex')` then update the env var.
- **No free tier** (since 2026-10-19): new accounts start with **0 credits** (`private.settings.free_signup_credits = 0`, migration `20261019130000_no_free_signup_credits.sql`, applied).
- **Admin / unlimited:** `private.admin_emails` contains `malek.essmat1@gmail.com`. That account gets
  `is_admin` + `unlimited` **only once its email is confirmed**, spends 0 credits forever and sees `/admin`.
  Add admins by inserting into `private.admin_emails`.
- Pricing is computed on the server (`src/lib/projects.ts`, `src/lib/credits.ts`) and charged atomically
  (`server_create_project` locks the profile row and checks the balance).

### ⚠️ Two Supabase dashboard settings you must change (cannot be set via API from here)
1. **Authentication → URL Configuration**: Site URL = `https://eraaistudio.vercel.app` (or your
   domain), and add `https://eraaistudio.vercel.app/**` to Redirect URLs. Until then,
   confirmation links still confirm the email but land on `localhost`.
2. **Authentication → Emails → SMTP**: the built-in sender only delivers to members of your Supabase
   organisation and is heavily rate-limited. Add a custom SMTP (e.g. Resend) so customers receive
   confirmation and password-reset emails.

### Generation pipeline
"Generate from prompt" and "Edit my footage" create **queued projects** and charge credits. Production is
fulfilled from **/admin** (set status, paste delivery link → customer sees "Delivered" + download in My
projects). No third-party video generator is wired in yet — see `_progress/FUTURE.md` (Motionvid note).

### MCP server (unpublished)
`/api/mcp` (Streamable HTTP, JSON-RPC). Off in production until `MCP_ENABLED=true`. Tools: `get_account`,
`list_looks`, `estimate_credits`, `create_video`, `list_projects`, `get_project`. Auth: per-user API keys
(Settings → API & integrations, shown only when enabled; keys are stored hashed).

### Test data
A QA customer `qa.tester@era-qa.dev` and three banned QA users remain in Supabase (the MCP tool needs your
approval for DELETE). Remove them in the Supabase dashboard → Authentication → Users.

---

## 9. Instant generation via a white-label video provider (Motionvid) — added 2026-10-12

**Status: built and tested with mocks only. Off in production** (`VIDEO_PROVIDER` unset = off).
No call was ever made to Motionvid while building this, and no credits were used. The adapter follows
the public API docs at motionvid.ai/api-docs (v1) and calls only `POST /v1/videos`,
`GET /v1/videos/{id}` and `POST /v1/videos/{id}/edit`.

### What customers get
- **Motion graphics / Single graphic** (prompt-only outputs) → sent to the provider automatically
  after checks. Options: aspect, length, look (sent as `brand_settings.visual_style`), visuals
  (graphics only ↔ AI footage where it fits), voiceover and music (auto/on/off), and up to 8 optional
  reference images (PNG/JPEG/WebP ≤ 25 MB).
- `/projects/{ref}`: live status in Era's words (Queued → Writing the script → Building scenes x of y
  → Adding sound → Rendering → Preparing your file → Ready), preview player, download named
  `era-ai_<title>_v<n>.mp4`, an "AI-generated" notice, and **Request changes** → a new version
  (v2, v3…). Every earlier version stays available.
- **AI Director / Just edit my video** (customer footage) still go to the manual production queue —
  see gaps below.

### How it works (files)
| Piece | File |
| --- | --- |
| Provider interface + errors (rejected vs. uncertain) | `src/lib/video/provider.ts` |
| Motionvid adapter (documented fields only) | `src/lib/video/motionvid.ts` |
| Job service: submit once, poll/webhook, deliver, refund, revisions | `src/lib/video/service.ts` |
| Branded status text + safe public shape | `src/lib/video/status.ts` |
| Webhook verification (Standard Webhooks + legacy HMAC) | `src/lib/video/webhook.ts` |
| Signed short-lived links to reference images | `src/lib/video/links.ts`, `/api/media/[token]/[name]` |
| Env wiring / health | `src/lib/video/config.ts` |
| Database store / migration (applied 2026-10-12) | `src/lib/video/supabase-store.ts`, `supabase/migrations/20261011150000_video_jobs.sql` |
| Routes | `/api/video-jobs` (create), `/api/video-jobs/[id]` (status), `/[id]/file` (preview/download), `/[id]/revise`, `/api/webhooks/video`, `/api/video-jobs/sweep` (cron), `/api/admin/video-jobs` |
| UI | `Composer.tsx` (options + images when on), `src/app/projects/[ref]/page.tsx`, `VideoVersions.tsx`, `/admin` panel |

Safety rules built in:
- Login, same-origin check, rate limit, and a limit of 3 unfinished videos per customer.
- Server-side pricing; the credit charge is atomic.
- Duplicate-click protection via `clientRequestId`, unique per customer.
- Reference images must belong to the customer, exist, match their size and be an allowed type.
- A job is claimed (compare-and-set) before sending, so it is sent at most once.
- It is re-sent automatically only after a clear "busy" refusal (409 `too_many_in_flight`, 429, 503 `voices_unavailable`).
- If a send times out, gets a network error, gets a 5xx, or gets an unreadable reply, the job goes to **needs attention**. It is never re-sent automatically; `/admin` has a "Resubmit…" button with a warning.
- Failed or canceled jobs refund the customer once.
- Finished files are copied byte-for-byte into private Blob storage (`results/{user}/{job}.mp4`). There is no re-encoding, so provenance data and watermarks are kept.
- Customers never see provider names, ids, links or error text. Provider ids live in `private.video_job_links`.

### Configure (you do this — never paste keys into chat)
1. ~~Apply the migration~~ — done 2026-10-12.
2. **Vercel → era-ai → Settings → Environment Variables** (Production, mark secrets **Sensitive**):
   - `MOTIONVID_API_KEY`: your `mvk_…` key from the Motionvid dashboard.
   - `MOTIONVID_WEBHOOK_SECRET`: the webhook signing secret from the Motionvid dashboard.
   - `CRON_SECRET`: any long random string.
   - Optional: `MOTIONVID_RESOLUTION` (`1080p` by default; must be within your plan).
   - Last: `VIDEO_PROVIDER=motionvid`.
3. Webhook URL, sent automatically with every job: `https://eraaistudio.vercel.app/api/webhooks/video`.
   It is built from `NEXT_PUBLIC_SITE_URL`, so update that variable if the domain changes.
4. Redeploy. `/admin` shows "Instant generation · motionvid · live", plus anything still missing.

### First live test (you run it)
1. With everything above set, sign in as the admin account (unlimited credits).
2. Go to `/create` → Motion graphics → a short prompt → **15s** → send. This is the first real, billable provider job.
3. On the project page, watch the status change. Expect 3–8 minutes.
4. When it says Ready, check that preview and download work. Then try **Request changes** once to test v2.
5. If anything shows "Checking on it", open `/admin`. It shows the provider job id, which you can look up in your Motionvid dashboard.

### Known gaps / decisions for you
- **Editing a customer's own video isn't in the documented API.** `POST /v1/videos` accepts images, documents and audio, not video. `/edit` imports a video link only into an existing finished job. Footage edits therefore stay in the manual queue (`footageEdit: false` in `motionvid.ts`). This changes only if Motionvid documents a way.
- **Revisions** use `/v1/videos/{id}/edit`. That is documented for multi-scene jobs only, so Single graphic (`miltos-4`) can't be revised.
- **Revision price** is `REVISION_CREDITS` = 10 (CLIENT-APPROVAL) in `src/lib/credits.ts`.
- **Motionvid terms**: they list "resale of your account or Generated Content" among abuse they may limit. You said you have their consent; keep it in writing.
- **Provenance**: their terms say C2PA, watermarks and metadata may be applied and must not be removed. Era never alters files.
- **Claims about the model**: the site calls the product "VIVI 2.0 — Era's video model". With a provider behind it, avoid claiming Era built the underlying model. "VIVI 2.0" works as Era's product or assistant name.
- **Cron runs daily** (Hobby-plan safe). Webhooks and open project pages drive progress in between. On Vercel Pro you can make it more frequent in `vercel.json`.
- **Private schema**: Supabase's advisor flags RLS as disabled on `private.server_secret`, `private.admin_emails` and `private.settings`. This only matters if the `private` schema is exposed in API settings. Check Supabase → Settings → API → Exposed schemas. Not changed here.

### Tests
`npm test` runs mock-only tests: `tests/video-provider.test.ts` and `tests/video-flow.test.ts`.
- Request mapping, auth header, documented paths and error classes.
- Webhook signatures (valid, stale, forged, legacy) and signed links.
- Upload → submit → progress → delivery.
- Webhook dedupe, failure plus a single refund, and busy → re-send with no double send.
- An uncertain send is never re-sent.
- Duplicate clicks, the active limit and credits.
- Revisions keep earlier versions; delivery retries; long-running jobs get flagged.
- The simulator.

The migration was also applied to a throwaway local Postgres with a stub of the Era schema. That check
covered the token check, dedupe, credits, versions, refund-once, project status sync and row-level
security.

---

## 10. Chat, project actions, MCP/OAuth, REST API — added 2026-10-12

- **Chat (`/chat`, `/chat/{ref}`)**:
  - After a prompt, VIVI *offers* (optional) to customise colours, look, motion style and sound. "No thanks, just make it" sends the prompt alone, and "Don't ask me again" remembers that choice.
  - The video appears inline with progress, then a player and Download. Follow-up messages make new versions.
  - The homepage and Create prompt boxes hand prompt-only videos to the chat. Footage edits stay on `/create`.
  - Customisation is sent only through documented `brand_settings` fields: colours, plus a plain-words visual style built from the look and motion style.
- **My projects**:
  - Open (in chat), Download, Rename, Edit prompt (only manual projects our team hasn't started), Request changes, and Delete.
  - Delete is a soft delete: the project row is kept for admins and its stored files are removed. It is refused while a video is being made or our team is working on the project.
- **Header**: "04 Chat". Footer: "API & MCP" → `/developers`.
- **MCP server `/api/mcp`**: on by default (`MCP_ENABLED=false` turns it off).
  - Tools: `create_video`, `get_video`, `request_changes`, `list_projects`, `list_looks`, `list_motion_styles`, `estimate_credits`, `get_account`.
  - Auth is either an API key (`Bearer era_sk_…`), or OAuth 2.1 with PKCE and dynamic client registration for Claude and ChatGPT.
  - OAuth is stateless: client ids and codes are signed, codes are single-use, and the access token issued is a normal API key named after the app, so it can be revoked in Settings.
- **REST API `/api/v1`**: `POST /videos`, `GET /videos`, `GET /videos/{id}`, `POST /videos/{id}/revisions`, with `Idempotency-Key` support.
- **Downloads**: one-hour signed links at `/api/download/{token}/{name}`.
- **Developers page `/developers`**: key management plus setup guides for Claude, ChatGPT, Cursor, Claude Code, VS Code and Windsurf, with REST examples.
- **Migration** `supabase/migrations/20261012120000_project_actions.sql`: adds the `projects.deleted_at` column and `server_project_rename`, `_update_prompt`, `_delete`, `_live`, and `server_list_projects_live`. **It must be applied before deploying this code**, because the project pages filter on `deleted_at`.
- **Legal drafts** for review are in the Claude Doc "Era AI — legal pages (draft for review)". The live legal pages are unchanged until approved.

### API access pricing (2026-10-12)
API keys, the MCP server and connected apps need **API access**. It's included with the Sequence, Feature and Studio packs (any purchase of them, recorded in `orders`), or with a one-time **$49 "API access"** product (`api_access` in `src/content/pricing.ts`). Admin and unlimited accounts always have it. The check is `server_api_entitled` (migration `20261012180000_api_access.sql`, applied). It runs on key creation, on the OAuth consent and token steps, and on every MCP and REST call; failures return 402 `api_access_required`. Checkout uses Stripe, which is still not connected — until it is, the unlock button shows the "email us" fallback. The public contact email is now eraaistudios1@gmail.com.

### Payments (Stripe) and auto-refill — 2026-10-12
- Env (Vercel, Sensitive): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
- Webhook endpoint `https://eraaistudio.vercel.app/api/stripe/webhook`, events **checkout.session.completed** and **payment_intent.succeeded**.
- **Auto-refill**:
  - A checkout with auto-refill on saves the Stripe customer and card ids in `private.auto_refill`. No card data is stored.
  - Whenever credits are spent and the balance drops below 10 (the smallest project), the same pack is charged off-session (`src/lib/auto-refill.ts`).
  - A database claim stops double charging.
  - The purchase is recorded immediately, with the `payment_intent.succeeded` webhook as a backup.
  - A failed charge turns auto-refill off and alerts ops. Customers turn it off or on in Settings → Usage & billing.
- Migration `20261012200000_auto_refill.sql` (applied).

### Payments switched to PayPal — 2026-10-12
The client can't use Stripe, so checkout now uses **PayPal** (Orders v2) whenever `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` are set. Stripe remains as a fallback.

How it works:
- **Checkout** (`/api/checkout`) creates a PayPal order on the server and sends the buyer to PayPal.
- **Return**: PayPal sends the buyer back to `/api/paypal/return`. That route captures the payment and checks the amount and currency match the product. It then records the purchase once (`server_record_purchase`, id `paypal_<orderId>`), which adds the credits, Priority or API access.
- **Backup webhook** `/api/paypal/webhook`, events `CHECKOUT.ORDER.APPROVED` and `PAYMENT.CAPTURE.COMPLETED`. It is verified through PayPal's API with `PAYPAL_WEBHOOK_ID`.
- **Mode**: `PAYPAL_ENV=live` takes real payments; otherwise payments go to the sandbox.
- **Auto-refill** is hidden while PayPal is the provider. Charging a saved PayPal account needs PayPal vaulting, which isn't built.

### Checkout today — 2026-10-12
Buy buttons go straight to PayPal checkout. The things below were built and then removed:
- **PayPal guest card checkout:** buyers in practice had to log in to PayPal, which the client didn't want.
- **Apple Pay and Google Pay via PayPal:** PayPal doesn't offer them to businesses in Egypt.
- **Paymob:** the client declined it.

They remain in git history (commits "Add Apple Pay and Google Pay checkout via PayPal" and "Add Paymob card checkout and payment links") if needed. The client wants an on-site card form with no redirect and no login. That needs a card processor that accepts an Egyptian business; this is still open.

### Lemon Squeezy checkout — 2026-10-12 (removed 2026-10-15)
Lemon Squeezy was added as an overlay checkout, then **removed on 2026-10-15** at the client's request. Its settings were never completed in production (the webhook answered 503), and an inspection found no orders, subscriptions or saved payment methods linked to it ([provider-migration.md](docs/billing/provider-migration.md)). The code is in git history (commit "Billing: plans instead of packs, recovery UI, operator tools and docs" and earlier). Era no longer reads the `LEMONSQUEEZY_*` variables; the client can delete them in Vercel after checking the Lemon Squeezy dashboard.

## 11. Credit accounting and spending control — added 2026-10-15

Full details are in [docs/billing/](docs/billing/README.md). In short:

- **Motionvid spending is blocked unless you switch on capped risk.** Motionvid documents only estimates, with no cap or guaranteed maximum, for generate, edit and render ([assessment](docs/billing/motionvid-capabilities.md)). By default Era refuses those requests before anything is sent. Production had `VIDEO_PROVIDER` and the Motionvid key set, so this went live first, on its own. Jobs already sent are still followed and delivered. Prompts go to the manual production queue.
- **Capped risk (approved by you, built, off):**
  - Before a video is sent, Era sets aside Motionvid's documented minimum plus the safety margin (up to 50%). When Motionvid replies with its estimate, the set-aside is raised to the estimate plus the margin. If the customer can't cover that, or today's limit would be passed, the still-queued job is cancelled and nothing is charged.
  - The customer is charged Motionvid's reported `credits_cost`, never more than was set aside. If a job costs more, the extra is flagged in /admin → Billing and new Motionvid jobs pause until you check it.
  - Failed or cancelled jobs (Motionvid reports no cost for them) charge the customer nothing and raise an incident.
  - A daily limit across all customers (failed or stopped videos keep their set-aside counted), and a cross-check of Motionvid's balance after each job and between jobs.
  - Motionvid's acceptance and the larger set-aside are recorded together; if that can't be recorded, the job is cancelled at once. Turning capped risk off stops new videos but still follows and settles the ones already sent.
  - It only runs on the billing ledger (studio credits never reach Motionvid). Render/export stays off.
  - To switch on: apply the migration (needs your approval), set `MOTIONVID_CAPPED_RISK=on`, `MOTIONVID_DAILY_CREDIT_LIMIT` (required, no default) and optionally `MOTIONVID_SAFETY_MARGIN_PERCENT` (0–50, default 50), then run Phase 3 of the [live validation plan](docs/billing/live-validation-plan.md) yourself.
- **Out of credits in the chat:** when the customer can't cover the next video, the chat stops: the input locks, a panel says they're out of credits (with links to plans and their credits), and it unlocks by itself once credits are added. A video stopped because it needed more than they have says so and charges nothing. Until plans are on sale, credits can only be added by an admin adjustment.
- **Credit packs are no longer sold.** `/api/checkout` answers 410 for pack ids. Auto-refill can't charge anyone (it can only be turned off). Pricing, the homepage, FAQ, settings and the legal pages no longer promise packs or refills. Credits customers already hold ("studio credits") keep working in the manual queue. Priority and API access are still one-time purchases.
- **Plans are configured, not invented:** `src/content/plans.ts` has five slots with every value empty, so nothing can be sold yet. Fill them in, and set each plan's price id at the chosen provider in `BILLING_PRICE_<PLAN>` ([configuration](docs/billing/configuration.md)).
- **No payment provider is selected** for plans. The ledger is provider-independent. A provider adapter turns signed webhooks into neutral events ([requirements](docs/billing/payment-provider-requirements.md)). The only adapter is a simulator, used in tests and refused on Vercel. Renewal credits are granted only for a confirmed renewal payment. Failed payments, refunds, disputes, cancellations and payment-method changes are handled, and customer notices are sent once.
- **The ledger:**
  - Migration `20261015120000_billing_ledger.sql` is **applied** (2026-10-15). Capped-risk Motionvid is **on** in production: `MOTIONVID_CAPPED_RISK=on`, daily limit 30 credits (a starting value; raise `MOTIONVID_DAILY_CREDIT_LIMIT` on purpose), margin 50%, emergency stop lifted.
  - It covers lots, reservations, the one-active-job rule, grants from verified payments only, renewal rollover, upgrade differences, refunds and chargebacks with shortfalls and freezes, usage settlement, incidents and an emergency stop (on by default).
  - It is tested by 89 billing tests (69 against a real PostgreSQL): `scripts/billing-test-db.sh`.
- **Interfaces:**
  - Settings → Usage & billing: allowance, reserved, export, shortfall, freeze reason, plan, renewal date, past-due and missing-card warnings, cancel, payment method and invoices (on the provider's page), upgrades, Resume for saved work, stop and downloads, and the plans popup.
  - /admin → Billing: the operator tools ([operator guide](docs/billing/operator-guide.md)).
- **Live tests** are only with your approval, one phase at a time ([plan](docs/billing/live-validation-plan.md)).

## 12. Claude integration (VIVI edit plans) — added 2026-10-19

**Built and tested with the simulated Claude only. Not live:** the migration `20261019120000_claude_studio.sql` is not applied and no key is set.
Full details: [docs/claude/README.md](docs/claude/README.md).

- Env (Vercel): `ANTHROPIC_API_KEY` (Sensitive), optional `ANTHROPIC_BASE_URL` (passed to the client as `baseURL`), `MOCK_CLAUDE=true` for simulated calls.
- Router:
  - caption_only → Haiku 5.5
  - full_motion / hybrid → Opus 5.5
  - everything else → Sonnet 5.5
  - revisions only on Sonnet or Haiku
- Credits:
  - export 1, Opus export 1.5
  - revision 0.3 after 2 free per export
  - reference-video analysis 0.5
- Plans: Starter $9 one-time (5 credits), Pro $50/month (30 credits). No free tier.
- Limits: 5 exports per customer per day. Jobs are refused when credits are short.
- Spend governor:
  - every call reserves its worst-case cost first
  - ≥100% of `SPEND_CEILING_USD` (set in /admin/claude) → "high demand"
  - ≥70% → LOW_BALANCE_MODE (Opus jobs queued, or run on Sonnet if allowed)
  - daily cap = (ceiling − month spend) ÷ days left × 1.5
  - tokens, model and cost per job go to `claude_usage`
- Prompt caching: on the system prompt, style skills and transcript.
- **Chat (2026-10-19):** `/chat` uses only the Claude jobs API; the Motionvid chat routes (`/api/chat/*`) and their code are removed. Plans show "Rendering coming soon". The Motionvid integration still exists for My projects and the REST/MCP API.
