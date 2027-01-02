# POWER on Cloudflare (Workers + R2 + Neon Postgres)

POWER can run on Cloudflare Workers through [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare), with
Cloudflare R2 for files and any PostgreSQL (Neon's free plan works) for data. The Vercel build (`next build`) is
unchanged, so both targets can coexist while you switch.

| Piece | Where | Free tier |
|---|---|---|
| Site + API | Cloudflare Worker `power` (`wrangler.jsonc`) | Workers Free: 100,000 requests/day, Worker ≤ 3 MB gzip, **10 ms CPU per request** |
| Static files | Workers static assets (`.open-next/assets`) | included, ≤ 25 MiB per file |
| Database | Neon (or any Postgres) via `DATABASE_URL` | Neon Free |
| Client footage & deliveries | private R2 bucket, S3 API (`S3_*`) | R2: 10 GB, no egress fees |
| Site videos (optional) | public R2 bucket, `NEXT_PUBLIC_MEDIA_BASE` | same |

Measured locally (OpenNext 1.20.16, wrangler 4.158.0): **Worker = 9,461 KiB raw / 1,877 KiB gzip**, under the 3 MB
free-plan limit.

## What changes on Cloudflare (and why)

| Doesn't run on Workers | What POWER does there |
|---|---|
| PGlite (embedded WASM Postgres writing to `.data/`) | Not bundled: the Cloudflare build aliases `@electric-sql/pglite` to an empty module. `DATABASE_URL` is required; without it pages that need data show the same "database not configured" state as on Vercel. |
| Migrations read from `db/migrations` at request time (no file system on Workers) | The build bundles them into `db/migrations.bundle.json`; the Worker applies any missing ones on its first request (a single fast check after that). `npm run db:migrate` still works for applying them ahead of a deploy. |
| `db/seed/client-codes.json` read with `fs` | Bundled at build time (hashes only). Demo accounts stay off: they are only seeded when `NODE_ENV` isn't production or `POWER_SEED_DEMO=true`. |
| Sharing one DB socket between requests | The Worker opens a small `postgres` client per request (TCP via `nodejs_compat` / `cloudflare:sockets`). |
| Local-disk uploads | Refused unless R2/S3 is configured, exactly like on Vercel. |
| In-memory push for live BOOSTER progress | Disabled; the SSE stream's once-a-second database poll delivers changes (tested). |
| `next/og` image generation (resvg + yoga WASM, ~600 KB gzip) | Replaced by the identical pre-rendered `src/app/opengraph-image.png` (for both targets). |
| next/image optimization (sharp) | The Cloudflare build sets `images.unoptimized` (the site uses plain `<img>` anyway). |
| Videos larger than you want to ship as Worker assets | Optional `NEXT_PUBLIC_MEDIA_BASE` (below). |

Things that work but behave differently:

- **CPU limit on the free plan.** Workers Free allows 10 ms of CPU per request. Password and portal-code sign-in use
  scrypt, which costs more than that, and a cold server render of the homepage may too. If Cloudflare answers some
  requests with error 1102 ("Worker exceeded resource limits"), the fix is Workers Paid ($5/month, 30 s CPU). That
  is a paid service: decide before enabling it.
- **Rate limits** for sign-in and the contact form are kept in memory per Worker isolate, so they are weaker than on
  a single server (same caveat as Vercel, see README).
- **Static pages** (`/`, `/try`, `/refund-policy`, …) are pre-rendered at build and served from the assets
  (`staticAssetsIncrementalCache` in `open-next.config.ts`); there is no ISR, so no KV/R2 cache bucket is needed.

## Commands (run in `power/`)

```bash
npm run cf:build     # next build for Workers + OpenNext bundle + static cache (POWER_TARGET=cloudflare)
npm run cf:preview   # cf:build, then run the Worker locally in workerd (uses power/.dev.vars)
npm run cf:deploy    # cf:build, then deploy (needs `npx wrangler login` or CLOUDFLARE_API_TOKEN)
npm run cf:size      # after cf:build: wrangler dry run, prints "Total Upload … / gzip …"
npm run db:migrate   # apply db/migrations to DATABASE_URL (idempotent)
npm run media:upload # upload public/media videos to R2 (see below)
```

For `cf:preview`, put local values in `power/.dev.vars` (git-ignored), e.g. `DATABASE_URL=postgres://…`,
`AUTH_SECRET=…`, `ADMIN_ACCESS_CODE=…`.

## Owner steps (one time)

### 1. Cloudflare account
1. Sign up at <https://dash.cloudflare.com/sign-up> (Free plan). Verify the email.
2. Note the **Account ID**: dashboard → Workers & Pages → right-hand sidebar ("Account ID").

### 2. Database (Neon, free)
1. Sign up at <https://neon.tech> → **New project** (Postgres 16 or newer, region close to your users, e.g. Frankfurt
   for Egypt/Europe).
2. Dashboard → **Connect** → choose the **pooled** connection (host contains `-pooler`) and copy the string. It looks like
   `postgresql://USER:PASSWORD@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`. This is `DATABASE_URL`.
   Keep `sslmode=require`. The code already uses `prepare: false`, which pooled (PgBouncer) connections need.
3. From a laptop, create the tables once:
   ```bash
   cd power && npm ci
   DATABASE_URL='postgresql://…' npm run db:migrate
   ```
   (The GitHub workflow also runs this before every deploy; it only applies new files.)

Any other Postgres works the same way (Supabase, a VPS, …). Optional: Cloudflare Hyperdrive can pool connections in
front of it; not needed to start.

### 3. R2 buckets
Dashboard → **R2 Object Storage** → enable R2 (the free tier still asks for a payment method; you're only charged
above the free limits).

**a) Private bucket for client footage and deliveries** (`power-files`):
1. **Create bucket** → name `power-files`, location Automatic. Leave public access **off**.
2. Bucket → **Settings → CORS policy** → add:
   ```json
   [
     {
       "AllowedOrigins": ["https://YOUR-SITE-DOMAIN"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   (Browsers upload parts straight to R2 with presigned URLs and need to read `ETag`.)
3. Bucket → **Settings → Object lifecycle rules** → add a rule to *abort incomplete multipart uploads* after 7 days.
4. R2 overview → **Manage R2 API tokens → Create API token** → permission **Object Read & Write**, limited to
   `power-files`. Copy the **Access Key ID**, **Secret Access Key** and the **S3 endpoint**
   `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`. These become:

   | Variable | Value |
   |---|---|
   | `S3_BUCKET` | `power-files` |
   | `S3_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
   | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | from the token |
   | `S3_REGION` | `auto` (already set in `wrangler.jsonc`) |

**b) Optional public bucket for the site videos** (`power-media`, about 100 MB). Without it, the videos are served
as Worker static assets, which also works (every file is under 25 MiB).
1. Create bucket `power-media` → **Settings → Public access** → enable the **r2.dev subdomain** (fine for testing, rate
   limited) or, better, **Connect a custom domain** such as `media.your-domain.com` (needs the domain on Cloudflare).
2. CORS (only needed if a script fetches the files; plain `<video>` playback doesn't need it):
   ```json
   [{ "AllowedOrigins": ["https://YOUR-SITE-DOMAIN"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 86400 }]
   ```
3. Create a separate R2 API token with Object Read & Write on `power-media` and upload:
   ```bash
   cd power
   R2_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com R2_BUCKET=power-media \
   R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… npm run media:upload   # add -- --dry-run to preview
   ```
4. Set the GitHub **variable** `NEXT_PUBLIC_MEDIA_BASE=https://media.your-domain.com` (no trailing slash). On the next
   build, video URLs point there, `/media/*.mp4|webm` redirects there, and the videos are left out of the Worker
   assets. Images stay on the site because some are drawn into canvases. Re-run `media:upload` whenever videos change.

### 4. Cloudflare API token for GitHub Actions
Dashboard → **My Profile → API Tokens → Create Token** → template **Edit Cloudflare Workers** → Account Resources:
your account; Zone Resources: your domain (or all zones) → Create. Minimum it needs: *Account · Workers Scripts ·
Edit* and *Account · Account Settings · Read* (add *Zone · Workers Routes · Edit* for a custom domain).

### 5. GitHub secrets and variables
Repository → **Settings → Secrets and variables → Actions**.

Secrets (required for the workflow to deploy; without them it posts a notice and skips):

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | token from step 4 |
| `CLOUDFLARE_ACCOUNT_ID` | from step 1 |
| `DATABASE_URL` | Neon pooled connection string |
| `AUTH_SECRET` | `openssl rand -base64 48` |
| `ADMIN_ACCESS_CODE` | long random phrase (see README security note) |

Optional secrets (uploaded to the Worker only when set): `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `KASHIER_MERCHANT_ID`, `KASHIER_API_KEY`, `KASHIER_MODE`, `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_CHAT_ID`, `NTFY_TOPIC`, `NTFY_TOKEN`, `TEAM_NOTIFY_WEBHOOK_URL`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`,
`CONTACT_FROM_EMAIL`, `BOOST_PIPELINE_WEBHOOK_URL`, `BOOST_WEBHOOK_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

Variables (inlined at build time): `NEXT_PUBLIC_SITE_URL` (e.g. `https://power.workers.dev` URL or your domain),
`NEXT_PUBLIC_MEDIA_BASE` (optional).

Never commit any of these; `wrangler.jsonc` holds only non-secret vars.

### 6. Deploy
- GitHub → **Actions → "power → Cloudflare" → Run workflow** (or push a change under `power/` to `main`). The workflow:
  typecheck → `db:migrate` → `cf:build` → `wrangler deploy` with `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_ACCESS_CODE`
  as Worker secrets → uploads the optional secrets that are set.
- Or from a laptop: `npx wrangler login`, then `npx wrangler secret put DATABASE_URL` (and the others), then
  `npm run cf:deploy`.
- The site appears at `https://power.<your-subdomain>.workers.dev`. For your domain: Worker → **Settings → Domains &
  Routes → Add → Custom domain** (the domain must be on Cloudflare DNS). Then update `NEXT_PUBLIC_SITE_URL`, the R2
  CORS origins, and the Kashier callback/webhook URLs (`/api/payments/kashier/webhook`).

## Migrations

- Migrations are plain SQL files in `db/migrations`, applied in name order and recorded in `schema_migrations`.
  `npm run db:migrate` is idempotent: it applies only files not yet recorded.
- Every target (Cloudflare included) applies missing migrations on first use, from `db/migrations.bundle.json`, which
  `next.config.ts` regenerates on each build. Write migrations to be re-runnable (`if not exists`).
- Order for a release that adds a migration: run `db:migrate` first (the workflow does), then deploy. Keep migrations
  additive (new tables/columns with defaults) so the previous Worker version keeps working against the new schema;
  that's what makes rollback safe.
- The Vercel/Node target still migrates on first request as before.

## Rolling back

- **Worker code:** `npx wrangler deployments list` shows recent versions; `npx wrangler rollback` returns to the
  previous one (or `npx wrangler rollback <version-id>`). Dashboard alternative: Worker → **Deployments** → pick a
  version → **Rollback**.
- **Database:** migrations are forward-only (no down files). To undo data damage, use Neon's restore / branching
  (Project → Branches → restore to a point in time, within your plan's history window), or write a new corrective
  migration. Take a `pg_dump "$DATABASE_URL" > backup.sql` before risky releases.
- **Media:** unset `NEXT_PUBLIC_MEDIA_BASE` and redeploy to serve the videos from the Worker again.
- **Back to Vercel:** nothing was removed; Vercel still builds with `next build`. Set the same `DATABASE_URL` there to
  share the database, then point DNS back.

## Live setup (Workers Builds)

The live Worker is built by Cloudflare Workers Builds from this repository (no GitHub Actions secrets needed):

| Setting | Value |
| --- | --- |
| Root directory | `/power` |
| Build command | `npm run cf:build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Build variable | `NEXT_PUBLIC_MEDIA_BASE` = the public URL of the `power-media` R2 bucket |
| Build caching | on; preview builds off |

Runtime secrets (`DATABASE_URL`, `AUTH_SECRET`, `ADMIN_ACCESS_CODE`) live on the Worker (Settings → Variables and Secrets)
and survive deploys. New migrations apply themselves on the first request after a deploy.

## Client code sheet

`db/seed/client-codes.json` holds the client portal codes as a lookup, a salted hash (for sign-in) and the code sealed
with a key derived from the admin access code (so Admin → Client codes can reveal them after the admin types that
code). The plaintext sheet never goes in the repository. To issue a new sheet (or after changing the admin access
code): `ADMIN_ACCESS_CODE='…' node scripts/gen-client-codes.mjs 100 ~/codes.json`, commit the seed file, deploy.
The studio also accepts the code the current sheet was sealed with as the admin access code.
