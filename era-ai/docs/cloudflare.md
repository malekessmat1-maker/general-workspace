# Era on Cloudflare Workers (free plan)

Era runs as one Cloudflare Worker built with [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare), the same
way `power/` does. Data and sign-in stay on Convex, files go to the private R2 bucket `era-uploads`, render and
transcription jobs run on Era Box (Modal). The Vercel build (`next build`) is unchanged.

| Piece | Where | Free tier |
|---|---|---|
| Site + API | Worker `era` (`wrangler.jsonc`), `https://eraai.live` (custom domain; `https://era.eraai.workers.dev` sends page loads there) | 100,000 requests/day, Worker ≤ 3 MB gzip, 10 ms CPU per request, 128 MB memory |
| Static files | Workers static assets (`.open-next/assets`) | included |
| Heavy site media (reels, samples, looks, stock) | public R2 bucket `era-media` (`NEXT_PUBLIC_MEDIA_BASE`) | R2 free tier |
| Uploads, stills, exports, DNA / edit records | private R2 bucket `era-uploads` on the original account, through the `R2_*` keys (no binding: Era's Worker is on its own account) | R2 free tier (10 GB) |
| Data, auth, sign-in email | Convex `giant-salamander-111` | Convex free |
| Render / transcription jobs | Era Box on Modal (`ERA_BOX_DRIVER=modal`, docs/era-box.md) | Modal credits |
| Daily jobs | Cron Triggers in `wrangler.jsonc` | included |

**Measured** (OpenNext 1.20.16, wrangler 4.158.0, Next 16.4.5 webpack, `npm run cf:size`): **Worker = 12,206 KiB
raw / 2,496 KiB gzip**, under the free plan's 3 MB. Before the changes below it was 34,017 KiB / 7,740 KiB. Re-measure
after adding server dependencies.

## Commands (run in `era-ai/`)

```bash
npm run cf:build     # ERA_TARGET=cloudflare: next build --webpack + OpenNext bundle + static cache + drop media dirs
npm run cf:size      # after cf:build: wrangler dry run, prints "Total Upload … / gzip …" (must stay under 3 MB gzip)
npm run cf:preview   # cf:build, then run the Worker locally in workerd (values from era-ai/.dev.vars)
npm run cf:deploy    # cf:build, then deploy (needs `npx wrangler login` or CLOUDFLARE_API_TOKEN)
```

## What changes on Cloudflare (and why)

| Doesn't fit on a free Worker | What Era does there |
|---|---|
| AWS SDK (~700 KB) for R2 / S3 | `aws4fetch` signs S3 requests and presigned URLs (`src/lib/storage/object-store.ts`); server reads and writes go through the same keys. |
| Vercel Blob, Vercel Sandbox | Not bundled (throwing stubs in `src/lib/cloudflare/stubs`, aliased in `next.config.ts`). Files live in R2; jobs run on Era Box. Old Blob files are copied once with `/api/admin/migrate-blob`. |
| Supabase clients (~1 MB) | Not bundled: with `ERA_BACKEND=convex` every Supabase call sits behind `onConvex()` (checked in `lib/supabase/server.ts`, `lib/data.ts`, `middleware.ts`, `auth/*`, `AccountMenu`, `lib/auth/client.ts`). The Supabase-only admin page (`/api/admin/auth-setup`) answers an error there. |
| three.js, Remotion, pdf-lib on the server | Browser-only; left out of the server bundle (the WebGL hero, the video player and DNA PDFs only run in the browser). The server renders no `<Player>` (it appears after hydration). |
| `next/og` (resvg WASM, ~650 KB gzip) | `src/app/opengraph-image.png` is the same image, pre-rendered (both targets). |
| Next 16 `proxy.ts` (Node middleware, ~480 KB gzip in OpenNext) | `src/middleware.ts` on the edge runtime (~100 KB); same code, Web APIs only. |
| next/image optimisation (sharp) | `images.unoptimized` on the Cloudflare build. |
| nodemailer / SMTP sockets | Server email goes through Resend when `RESEND_API_KEY` is set, otherwise through Convex: `gateway:call` → `server_mail_send` (`convex/rpc/mail.ts`) → `mailer.ts` (Gmail SMTP from a Convex Node action). Sign-in codes were already sent by Convex. |
| Vercel Cron | Cron Triggers (`17 6 * * *` sweep, `41 7 * * *` Kashier renewals, UTC); `worker.ts` `scheduled()` calls the same routes through the Worker with `Authorization: Bearer $CRON_SECRET`. |
| Turbopack's per-route chunk copies | The Cloudflare build uses webpack (`open-next.config.ts` `buildCommand`), with Tailwind through `postcss.config.mjs` (only active when `ERA_TARGET=cloudflare`). |

Things to know:

- **CPU (10 ms per request).** Static pages are served from assets (no CPU). API routes are mostly I/O (Convex, R2,
  Anthropic), which doesn't count. Server-rendered account pages (`/chat`, `/projects`, `/settings`) and the first
  request after a deploy (cold start) may exceed 10 ms; Cloudflare then answers **error 1102**. If that shows up in
  the Worker's logs, the fix is Workers Paid ($5/month, 30 s CPU): a paid service, owner's decision.
- **Site address.** `SITE_URL` (a plain variable in `wrangler.jsonc`) is read at run time by the server
  (`src/lib/site.ts`); redirects built from a request fall back to the request's own origin. Pages prerendered at
  build use `NEXT_PUBLIC_SITE_URL`, so set it as a build variable too (below). For a custom domain change both, the
  R2 CORS origins, `ERA_BOX_CALLBACK_BASE`, and Convex's `SITE_URL`.
- **Rate limits** are kept in memory per Worker isolate (weaker than on one server; same caveat as Vercel).

## Owner steps

### 1. R2
- `era-uploads` (private) exists with CORS. Make sure its CORS allows `https://eraai.live`
  (methods `PUT, GET, HEAD`, headers `*`, expose `ETag`).
- R2 → **Manage API tokens → Create API token** → *Object Read & Write*, bucket `era-uploads` → copy the
  Access Key ID and Secret Access Key (secrets below). They are only used to presign browser uploads and Era Box
  outputs, and for the Worker's own reads and writes (Era's Worker lives on its own account, so there is no binding).
- `era-media` (public): add `https://eraai.live` to its CORS (`GET, HEAD`), or the homepage tunnel
  can't draw the reels in WebGL.

### 2. Workers Builds (Workers & Pages → Create → Import a repository → this repo)

| Setting | Value |
| --- | --- |
| Project / Worker name | `era` (must match `wrangler.jsonc`) |
| Production branch | the Era branch (today `claude/vibrant-pascal-ikc1qk`) |
| Root directory | `/era-ai` |
| Build command | `npm run cf:build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Build caching | on; preview builds off |

Build variables (Settings → Build → Variables and secrets; inlined at build time). The first three already default
to these values on the Cloudflare build (`next.config.ts` `cloudflareEnv`); set them only to change them:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://eraai.live` |
| `NEXT_PUBLIC_ERA_BACKEND` | `convex` |
| `NEXT_PUBLIC_CONVEX_URL` | `https://giant-salamander-111.convex.cloud` |
| `NEXT_PUBLIC_LEGAL_NAME` | `Malek Essmat` |
| `NEXT_PUBLIC_LEGAL_ADDRESS` | `Palm Resort, 1st Settlement, New Cairo, Cairo 11865, Egypt` |
| `NEXT_PUBLIC_MEDIA_BASE` | optional; defaults to the era-media bucket on this build (`off` serves media from the Worker) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_VAT_ID`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_WEB3FORMS_KEY` | optional |

### 3. Worker secrets (Worker `era` → Settings → Variables and Secrets → Add → type **Secret**)
Plain settings (`SITE_URL`, `ERA_BACKEND`, `NEXT_PUBLIC_CONVEX_URL`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `PAYPAL_ENV`,
`OPS_EMAIL`, `ERA_BOX_DRIVER`, `ERA_BOX_CALLBACK_BASE`, …) come from `wrangler.jsonc`; `keep_vars` keeps anything
added in the dashboard across deploys.

| Secret | Who | Value |
| --- | --- | --- |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | owner | R2 API token for `era-uploads` (step 1) |
| `ANTHROPIC_API_KEY` | owner | read by nothing any more: remove it (going back to an older version can bring it back) |
| `GENESIS_CLAUDE_API_KEY` | owner | optional: the key with which the editor's chat may ask Claude what a typed message means, and nothing else. Use a key of its own workspace with a spending limit at Anthropic. Does nothing until the plain setting `GENESIS_CLAUDE_CHAT` is `on`; taking that setting away switches it off |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` | owner | PayPal app (sandbox for now) |
| `OLD_VERCEL_BLOB_TOKEN` | owner, temporary | old Vercel Blob read-write token; delete after the copy (step 5) |
| `ERA_SERVER_TOKEN` | lead | 48 hex (`openssl rand -hex 24`); its SHA-256 goes into Convex as `ERA_SERVER_TOKEN_SHA256` |
| `CRON_SECRET` | lead | `openssl rand -hex 32` |
| `BYOK_ENCRYPTION_KEY` | lead | Vercel's value if it had one (keeps saved customer keys readable), else `openssl rand -base64 32` |
| `ERA_BOX_SECRET` | lead | same value as the Modal app's secret (docs/era-box.md) |
| `ERA_BOX_MODAL_URL` | lead | the Modal endpoint URL (plain variable is fine) |
| `EPOCH_SERVICE_TOKEN` | owner | Era's engine's service token: the same value as the Epoch app's `EPOCH_SERVICE_TOKEN` on Modal (the epoch repo's deploy workflow derives it from its `MODAL_TOKEN_SECRET`). `EPOCH_API_URL`, `EPOCH_MODE=on` and `EPOCH_FEATURES=editing` are in `wrangler.jsonc`; until this secret is set Era's engine stays off. Optional: `EPOCH_WEBHOOK_SECRET` (dubs and other background jobs, not needed for editing) |
| optional | owner | `PEXELS_API_KEY`, `PIXABAY_API_KEY`, `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` (Workers AI images), `RESEND_API_KEY` + `EMAIL_FROM`, `KASHIER_MERCHANT_ID` / `KASHIER_API_KEY` / `KASHIER_SECRET` / `KASHIER_MODE`, `STRIPE_*`, `FAL_KEY` (paid per shot), `EPOCH_*`, `EARLY_ACCESS_CODE`, `ERA_OAUTH_SECRET` |

Not needed on the Worker: `SMTP_PASS` and the other `SMTP_*` (Convex sends the mail: keep them in the Convex
deployment's environment), Supabase keys, `BLOB_READ_WRITE_TOKEN`, `UPLOAD_SIGNING_SECRET` (local disk is off).

### 4. Convex (lead)
- Deploy the functions (adds `convex/rpc/mail.ts`): `npx convex deploy`.
- Environment: `SITE_URL=https://eraai.live` (links Era builds: payment returns, OAuth, the premium sweep callback),
  `ERA_SERVER_TOKEN_SHA256` = SHA-256 of the Worker's `ERA_SERVER_TOKEN`, and the `SMTP_*` values.

### 5. Copy the old Vercel Blob files (once)
Signed in as an admin, open `https://eraai.live/api/admin/migrate-blob` and reload it until it shows
`"done": true` (each call copies up to 3 files; `?batch=10` for more). Already-copied files are skipped, so it is
safe to repeat. Files keep their keys, so existing projects, records and renders find them. Then delete the
`OLD_VERCEL_BLOB_TOKEN` secret.

## Rolling back
`npx wrangler rollback` (or Worker → Deployments → Rollback). Vercel still builds with `next build` if it comes back.
Era Box on the owner's Mac: once Era states its requests' body hashes (`x-era-box-content-sha256`, since ee15ccdf),
the Mac's box refuses any job start without one, for good. Rolling back to a version before ee15ccdf therefore makes
every transcription and render fail ("Era Box refused the job (401: unauthorised: no body hash)") until the Mac's
`~/EpochLocal/era-box/.body-hashes` is deleted; delete it as part of such a rollback (the box picks that up at once).

## Live

The `era` Worker is built by Cloudflare Workers Builds from `claude/vibrant-pascal-ikc1qk` (root `/era-ai`, build `npm run cf:build`, deploy `npx opennextjs-cloudflare deploy`) and serves https://eraai.live (custom domain).

`https://era.eraai.workers.dev`, the Worker's own address, sends page loads (GET and HEAD) to the same path on
eraai.live with a 307 (`src/lib/workers-dev.ts`, called from `src/middleware.ts`). Everything under `/api`
(webhooks, crons, MCP, Era Box's callbacks), `/.well-known` and static files still answer on workers.dev, so a
caller still set to it keeps working (a tab already open there moves on its next navigation); preview builds
(`<branch>-era.eraai.workers.dev`) are other hosts and aren't redirected. Signed-in sessions are per address: someone
signed in only on workers.dev signs in again on eraai.live. An AI app connecting to MCP signs in at
`https://eraai.live/api/mcp` (the OAuth metadata names eraai.live, so a client set to workers.dev can't finish
signing in, as before). What a browser kept only on the workers.dev address (a signed-out visitor's DNA profiles and
brief, editor drafts, a reviewer's key for deleting their own comment) stays with that address and can't be opened
from eraai.live; a DNA profile downloaded as a PDF can be imported again there.
