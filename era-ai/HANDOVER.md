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
projects). Prompt-only requests go to the chat, where VIVI plans the edit with Claude (§12).

### MCP server (unpublished)
`/api/mcp` (Streamable HTTP, JSON-RPC). Off in production until `MCP_ENABLED=true`. Tools: `get_account`,
`list_looks`, `estimate_credits`, `create_video`, `list_projects`, `get_project`. Auth: per-user API keys
(Settings → API & integrations, shown only when enabled; keys are stored hashed).

### Test data
A QA customer `qa.tester@era-qa.dev` and three banned QA users remain in Supabase (the MCP tool needs your
approval for DELETE). Remove them in the Supabase dashboard → Authentication → Users.

---

## 9. Third-party video generation — removed 2026-10-19

A white-label video generation provider was integrated on 2026-10-12 and removed on 2026-10-19, with its
routes (video jobs, provider webhooks, signed media and download links), the billing job runner and their
tests. Its database tables stay in Supabase for history. VIVI now plans edits with Claude (§12);
rendering plans into video is the next piece of work.

## 10. Chat, project actions, MCP/OAuth, REST API — added 2026-10-12

- **Chat (`/chat`, `/chat/{id}`)**: runs on Claude jobs (§12). The homepage and Create prompt boxes hand prompt-only requests to the chat. Footage edits stay on `/create`.
- **My projects**:
  - Open, Download, Rename, Edit prompt (only manual projects our team hasn't started), and Delete. Edits with VIVI are listed above the projects and open in the chat, where changes are requested.
  - Delete is a soft delete: the project row is kept for admins and its stored files are removed. It is refused while our team is working on the project.
- **Header**: "04 Chat". Footer: "API & MCP" → `/developers`.
- **MCP server `/api/mcp`**: on by default (`MCP_ENABLED=false` turns it off).
  - Tools: `create_video`, `get_video`, `request_changes`, `list_projects`, `list_looks`, `list_motion_styles`, `estimate_credits`, `get_account`.
  - Auth is either an API key (`Bearer era_sk_…`), or OAuth 2.1 with PKCE and dynamic client registration for Claude and ChatGPT.
  - OAuth is stateless: client ids and codes are signed, codes are single-use, and the access token issued is a normal API key named after the app, so it can be revoked in Settings.
- **REST API `/api/v1`** (Claude jobs, §12): `POST /videos` (an edit plan), `GET /videos`, `GET /videos/{id}`, `POST /videos/{id}/revisions`, with `Idempotency-Key` support. Responses carry `rendering: "coming_soon"`.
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

## 11. Credit accounting and spending control — added 2026-10-15

Full details are in [docs/billing/](docs/billing/README.md). In short:

- **Credit packs are no longer sold.** `/api/checkout` answers 410 for pack ids. Auto-refill can't charge anyone (it can only be turned off). Pricing, the homepage, FAQ, settings and the legal pages no longer promise packs or refills. Credits customers already hold ("studio credits") keep working in the manual queue. Priority and API access are still one-time purchases.
- **Plans:** `src/content/plans.ts` holds the five owner-approved plans. Each plan's Stripe price id goes in `STRIPE_PRICE_<PLAN>` ([configuration](docs/billing/configuration.md)).
- **Plans are sold through Stripe Billing** once `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` are set. The ledger is provider-independent: the Stripe adapter (`src/lib/billing/payments/stripe.ts`) turns signed webhooks at `/api/stripe/webhook` into neutral events. A simulator is used in tests and refused on Vercel. PayPal code is kept but hidden from the UI. Renewal credits are granted only for a confirmed renewal payment. Failed payments, refunds, disputes, cancellations and payment-method changes are handled, and customer notices are sent once.
- **The ledger:**
  - Migration `20261015120000_billing_ledger.sql` is **applied** (2026-10-15). No video provider is connected to its job tables any more.
  - It covers lots, reservations, the one-active-job rule, grants from verified payments only, renewal rollover, upgrade differences, refunds and chargebacks with shortfalls and freezes, usage settlement, incidents and an emergency stop (on by default).
  - It is tested against a real PostgreSQL: `scripts/billing-test-db.sh`.
- **Interfaces:**
  - Settings → Usage & billing: allowance, reserved, export, shortfall, freeze reason, plan, renewal date, past-due and missing-card warnings, cancel, payment method and invoices (on the provider's page), and upgrades.
  - /admin → Billing: the operator tools ([operator guide](docs/billing/operator-guide.md)).
- **Live tests** are only with your approval, one phase at a time ([plan](docs/billing/live-validation-plan.md)).

## 12. Claude integration (VIVI edit plans) — added 2026-10-19

**Built and tested with the simulated Claude only.** The migration `20261019120000_claude_studio.sql` is **applied** (2026-10-19); no key is set yet, so nothing is sent to Claude.
Full details: [docs/claude/README.md](docs/claude/README.md).

- Env (Vercel): `ANTHROPIC_API_KEY` (Sensitive), optional `ANTHROPIC_BASE_URL` (passed to the client as `baseURL`), `MOCK_CLAUDE=true` for simulated calls.
- **Rendering** (added 2026-10-19, [docs](docs/claude/README.md#rendering)): the chat's Render video button turns a plan into an MP4 in a Vercel Sandbox (ffmpeg + Remotion), kept 24 h in Blob, no extra credits. Needs the migration `20261022120000_claude_renders.sql` (applied) and Blob; optional `RENDER_VCPUS` (default 4); /admin/claude → Prepare renderer for fast starts.
- Router:
  - caption_only → Haiku 5.5
  - full_motion / hybrid → Opus 5.5
  - everything else → Sonnet 5.5
  - revisions only on Sonnet or Haiku
- Credits:
  - export 1, Opus export 1.5
  - revision 0.3 after 2 free per export
  - reference-video analysis 0.5
- Plans (monthly, 2026-10-19): Take $20 → 12 credits, Scene $40 → 26, Sequence $100 → 70, Feature $300 → 220, Studio $800 → 600. Credits are the only cap; unused plan credits expire at renewal; upgrades add the difference. No free tier.
- Limits: exports per day by plan (Take 3, Scene 5, Sequence 10, Feature 25, Studio 60). Jobs are refused when credits are short.
- BYOK (Sequence and up): own Anthropic key, encrypted with `BYOK_ENCRYPTION_KEY`; those jobs cost 0 credits and skip the governor.
- The studio (/create, manual queue) uses the same credits: 1 a video, 1.5 for hybrid/full motion/motion graphics.
- Footage in a VIVI export is transcribed in a Vercel Sandbox with faster-whisper (small; medium for Arabic), stored on the job and passed to Claude. See docs/claude/transcription.md.
- Spend governor:
  - every call reserves its worst-case cost first
  - ≥100% of `SPEND_CEILING_USD` (set in /admin/claude) → "high demand"
  - ≥70% → LOW_BALANCE_MODE (Opus jobs queued, or run on Sonnet if allowed)
  - daily cap = (ceiling − month spend) ÷ days left × 1.5
  - tokens, model and cost per job go to `claude_usage`
- Prompt caching: on the system prompt, style skills and transcript.
- **Everything runs on Claude jobs (2026-10-19):** the chat, the REST API (`/api/v1`) and the MCP tools. Plans show "Rendering coming soon".

## 13. Homepage story, real edits, languages, composer — added 2026-11-20

- **Homepage** (`src/app/page.tsx`): hero before/after → before/after → how it works → styles (StyleReel, Looks) →
  smart editing → brand kit → samples → pricing → privacy line + FAQ → CTA + language switcher. No longer rendered
  (components kept): IntroOpening, TunnelHero, DraftsScene, EditPlan, EditStack, FormatMorph, CaptionShowcase, AiCinema,
  FieldReel. Footer "Explore" follows the new anchors.
- **Real edits** (`public/work/`, `src/content/work.ts`): hand edits by POWER studio, re-encoded as muted loops. Talking
  heads are labelled "Spec edit · footage © its creator" (the hero adds "of a public interview … not affiliated");
  `chess-3d` and `mg-*` are "Made by POWER studio". Copy never says Era's AI made them. `/work` isn't one of the folders
  redirected to the media bucket, so these files ship with the deployment (~11 MB; the style stills were removed at the owner's request).
- **Brand kit / face-aware captions / music / beat sync** are described on the homepage and language pages,
  but in the product they exist only with Era's engine's `editing` switch on. **Up to 20 clips** edited into one video
  (story order or the creator's) works without it since 2026-11-21 (docs/claude/README.md, "Several main clips"). Turn it on for customers before
  publishing, or soften those sections.
- **Cinematic styles** (2026-11-21): Light / Medium / Complex (Epoch style packs `cinematic_light|_medium|_complex`,
  `CINEMATIC_STYLES` in `src/lib/epoch/editing.ts`) — a "Cinematic" tab first in the style library picker, and the
  message words "cinematic light|medium|complex" pick the level (`cinematicFromPrompt`, used by `epochStyleFor`).
  Homepage section `components/home/CinematicStyles.tsx` (also on the `/styles` draft) shows real frames Epoch rendered
  on the spec clip (`public/work/cinematic/`). Like the other `editing` features, it only edits that way with Era's
  engine planning the export. B-roll the customer uploads goes to Epoch as `broll` (see the next point); without any,
  Medium/Complex use focus moments and cards instead of cutaways.
  Era's own renderer can't draw the cinematic frame, cards, serif titles or grade, so for a cinematic edit planned by
  Epoch, `/api/epoch/jobs` answers `engineFirst: true` and the chat (`EpochTools`) starts the Epoch export itself
  ("Your cinematic edit") and plays it when done; the quick preview shows the cut only. Needs the `export` feature
  (on in `wrangler.jsonc`, `EPOCH_FEATURES=editing,export`); the export costs no extra credits.
- **B-roll** (2026-11-21): the + menu's "B-roll footage" and videos dropped into a chat that already has its footage
  now upload like main clips (`src/lib/broll-upload.ts`, chip shows "Uploading n%") and go with the job as `broll`
  (up to 10, the customer's own `uploads/<id>/…` only; `src/lib/claude/broll.ts`). Claude's planner is told to cut away
  to them as "B-roll <n>"; the render lays each one full frame and muted over the edit (`applyStudioMedia`, scene URL
  `era-media:broll/<n>`; the render job downloads it from `/api/claude/renders/<id>/media?broll=<n>` with its token and
  re-encodes it to H.264; the chat's player streams `/api/claude/footage?jobId=&broll=<n>`). Revisions keep the
  export's b-roll and add their own. With Era's engine planning, each b-roll is uploaded to Epoch and sent as `broll`;
  Epoch's b-roll clips come back as "B-roll <n>" cutaways (`planFromTimeline(tl, brollAssets)`), never as cuts. Needs
  the Era Box render image redeployed (sandbox/render changed). AI clips made for the edit still go as attachments.
- **Languages**: `/ar` (RTL), `/tr`, `/fr`, `/es`, `/pt` (pt-BR), `/id` — copy in `src/content/i18n.ts`, hreflang on
  the homepage and each page, sitemap alternates. The root `<html>` stays `lang="en"`; each page's content sets its own
  `lang`/`dir`. Hindi and Urdu were left out (Era's renderer has no Devanagari/Nastaliq font). Have a native speaker
  review each page before promoting it.
- **Drafts (unlinked, noindex, not in the sitemap):** `/styles` (docs/drafts/styles-page.md) and `/compare`
  (docs/drafts/compare-sources.md).
- **Chat composer**: clip tray (`components/epoch/ClipTray.tsx`; up to 20 main clips, always shown), Stop for free requests only (paid jobs have no cancel
  endpoint yet — add `POST /api/claude/jobs/{id}/cancel` to make Stop work for them), prompt chips, brand kit nudge.
- **Privacy line** on the homepage repeats the Privacy Policy only. Era's policy doesn't mention Era's engine (Epoch) or
  its 7-day source-media retention yet; update the policy before the `editing` switch goes on for customers.

## 14. Motion: explainers, scenes, animated photos, sketches, effects — added 2026-11-28 (all off)

Era's engine (Epoch, ADR-0028) can now make explainers from a prompt, edit them scene by scene, move a camera over
stills and clips, draw sketches on, and add one-click effects. Era wires them in behind **off-by-default switches**
(`src/lib/epoch/features.ts`). Nothing is visible to anyone until a switch is on.

- **Switches** (in `EPOCH_FEATURES`, comma separated, next to `editing,export`): `explainer` (Make an explainer, the
  scene strip, chat edits), `camera` (Animate a photo, camera moves on clips), `sketch` (Sketch to video), `vfx`
  (effects). Coming-soon entry points only (no request is sent anywhere): `sketch_footage`, `ai_effects`,
  `ai_characters`. Exports of these videos also need `export`.
  Per-customer switches on /admin/epoch need the database's feature list (convex `rpc/epoch.ts` `FEATURES` and
  `schema.ts` `epoch_features`) to include the new names first; until then use `EPOCH_FEATURES`.
- **Pages:** `/motion` (hub), `/motion/explainer`, `/motion/photo`, `/motion/sketch`, `/motion/edit/<timeline>` (the
  motion editor: zoomable scene strip, retitle / move / add / remove / length / narration, Ask Era through the engine's
  revise path, undo, camera and effects panels, export). `/editor` shows a "Motion" card only when a switch is on.
  Switched off, every one of them is a 404. Switched on while the engine is down, they say "unavailable right now".
- **Routes:** `/api/epoch/motion/*` (`src/lib/epoch/motion-routes.ts`); every call goes from Era's server with the
  service token as the customer, never from the browser. Tests: `tests/epoch-motion.test.ts`.
- **Reordering** swaps a scene with its neighbour of the same kind (the engine has no "move scene" yet).
- **Credits (owner to decide):** none are charged. The engine makes all of this on its own rules (no model), like the
  style library and engine exports, which are free today. If any should cost credits, the place is `pricing.ts` and
  `BILLED_FEATURES`.

## 15. AI video: sketch → footage, AI effects, AI characters — added 2026-11-28 (all off)

Built on Era's premium AI video (`src/lib/premium/`, the same provider, spend caps, moderation, credits and shot
records as premium shots), not on Epoch. Page `/motion/ai`; routes `/api/premium/ai-video/*`
(`src/lib/premium/ai-video-routes.ts`); tests `tests/premium-ai-video.test.ts`.

- **Switches:** premium AI video must be on for the customer (`PREMIUM_VIDEO_ENABLED=true` + `FAL_KEY`; admins only
  while `PREMIUM_VIDEO_ADMIN_ONLY` isn't "false") **and** each tool's own switch in `EPOCH_FEATURES`:
  `sketch_footage`, `ai_effects`, `ai_characters`. All off today. A switch on with premium video off shows "coming soon".
- **Sketch → footage:** the sketch is cleaned in the browser (paper whitened, lines kept black) and sent as the start
  image of an image-to-video premium shot, with an Era-written prompt plus the customer's words. Epoch's
  `/v1/animate/sketch` returns a drawn-on *video*, not a cleaned still, so it isn't used here.
- **AI effects:** ten Era effects written as prompts (`src/lib/premium/ai-video.ts`), none changing a person's face,
  body, clothes or age. The provider's own effect endpoints exist (e.g. https://fal.ai/models/fal-ai/pixverse/v5/effects,
  read 2026-11-28: 154 named effects, priced per clip, $0.15–$0.40 for 5 s) but are not wired: they're priced per clip,
  not per second, and many transform people (no consent design). Owner's call.
- **Model:** the existing premium image-to-video model, `kling/v4/image-to-video` (https://fal.ai/models/kling/v4/image-to-video,
  read 2026-11-28: start_image_url, prompt, duration 3–30 s, 720p $0.157/s, 1080p $0.235/s) — what `config.ts` already uses.
- **Credits:** each video is an ordinary premium shot, charged by the existing per-second tier price (tiers.ts) and
  refunded on failure. Characters cost nothing to create. No new price.
- **AI characters** (`src/lib/premium/characters.ts`, ported from Epoch ADR-0029): public figures and minors refused
  (English and Arabic); any picture counts as a real face (no face check on Era's server: fail closed) and needs the
  owner's attestation ("this is me" + adult, or someone else + their signed release); the consent is kept with the
  statement, release and picture SHA-256s; deleting revokes it; every result is labelled AI-generated (UI, file name,
  `X-Era-AI-Generated` header on premium video files).
  **Blocked on storage:** characters need a durable table, which means a Convex change (`era-ai/convex/`, deployed to
  production on push), so it wasn't made. Until then the characters routes answer 503 `storage_pending` and the page
  says "coming soon". Proposed table `ai_characters`: user_id, name, description, kind, references [{key, sha256}],
  consent {id, subject, subject_name, adult, statement_version, statement_sha256, attestation_key, attestation_sha256,
  reference_sha256[], created_at, revoked_at}, created_at, deleted_at; indexes by_user, by_user_deleted; RPCs
  server_character_create / _get / _list / _revoke (owner-checked), then wire `characters:` in
  `src/lib/premium/server.ts` `aiVideoRoutes()` to a store over them.
