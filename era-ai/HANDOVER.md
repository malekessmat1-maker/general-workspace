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
- **Free plan:** every new account gets **80 credits** (`private.settings.free_signup_credits`).
- **Admin / unlimited:** `private.admin_emails` contains `malek.essmat1@gmail.com`. That account gets
  `is_admin` + `unlimited` **only once its email is confirmed**, spends 0 credits forever and sees `/admin`.
  Add admins by inserting into `private.admin_emails`.
- Pricing is computed on the server (`src/lib/projects.ts`, `src/lib/credits.ts`) and charged atomically
  (`server_create_project` locks the profile row and checks the balance).

### ⚠️ Two Supabase dashboard settings you must change (cannot be set via API from here)
1. **Authentication → URL Configuration**: Site URL = `https://era-ai-veylonauto-2789.vercel.app` (or your
   domain), and add `https://era-ai-veylonauto-2789.vercel.app/**` to Redirect URLs. Until then,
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
