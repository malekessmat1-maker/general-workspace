# POWER — website, order flow, client portal & studio admin

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Three.js / React Three Fiber / Drei · GSAP + ScrollTrigger · Lenis · Lucide · PostgreSQL (PGlite locally).

## Run locally

```bash
cd power
npm install
npm run dev          # http://localhost:3000
```

No setup is needed for local development. The app uses an embedded PostgreSQL (PGlite) in `.data/pglite`, applies the migrations on first request, and seeds demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | admin@power.local | power-admin-demo |
| Project manager | pm@power.local | power-pm-demo |
| Editor | editor@power.local | power-editor-demo |
| Client | client@power.local | power-client-demo |

Useful URLs: `/?intro` forces the cinematic opening (it normally plays once per browser session and is skipped for deep links and reduced motion). Other pages: `/order`, `/login`, `/portal`, `/admin`.

Checks: `npm run typecheck`, `npm run build`, `npm run test:e2e` (Playwright; set `E2E_BASE_URL` and start the server with the demo switches from `.env.example`).

## BOOSTER (client portal)

**Buy flow:** the pricing "Choose" button opens `/checkout/<package>`. This creates a pending order (price from the server catalog) and redirects to Kashier, or to the local test checkout when Kashier isn't configured. When payment is confirmed (by the Kashier webhook or the redirect, whichever arrives first), the server creates the client's account, a BOOSTER workspace and a portal code like `PWR-7K3Q-X9MD`. The welcome page shows the code and an **Enter BOOSTER** button.

**Sign-in:** `/login` has one code box.
- **Client portal code:** opens that client's BOOSTER and nothing else.
- **Admin access code (`ADMIN_ACCESS_CODE`):** opens the studio.
- **Email/password:** still available for staff accounts.

**Sections inside BOOSTER**
- **Style test:** captions (18 styles + Custom), motion graphics (Type 1/2/3 + Custom), animations (yes/no, only shown for packages that include animations), and references (images or YouTube links). Uploads stay locked until it's finished; the server enforces this too.
- **Uploads:** chunked, resumable uploads up to `POWER_MAX_UPLOAD_GB` (default 20 GB), `.zip`/`.rar`/`.7z` accepted, or a Dropbox / Google Drive / WeTransfer link. Every upload or link sends a phone notification: "New file uploaded to client portal PWR-…".
- **Progress:** a live node graph. The nodes come from `PACKAGE_FEATURES` in `src/lib/catalog.ts`, so they always match what the client paid for. Staff drag a node's cable into DONE; the client sees it within about a second over Server-Sent Events. Staff can also post progress updates.
- **Completed:** staff upload the finished edit. It's released to the client immediately and counts one video against their package.

**Admin panel inside BOOSTER:** staff opening `/portal/projects/<id>` get admin controls: the client's style-test answers (and a reset button), connecting nodes, posting updates and uploading completed videos. Other places to manage clients:
- `/admin/projects`: search by portal code.
- `/admin/codes`: activate pre-issued codes.
- `/admin/notifications`: the inbox of every notification.

**Package → nodes** (edit `PACKAGE_FEATURES` in `src/lib/catalog.ts`):

| Package | Nodes |
|---|---|
| Long-form Starter | Captions, Color grading, Motion graphics |
| Long-form Growth | + Scripts |
| Long-form Full Power | + Animations, Scripts, Hooks |
| Short-form Starter / Growth | Captions, Color grading, Motion graphics |
| Short-form Full Power | + Posting |

**Pre-issued client codes:** `db/seed/client-codes.json` holds 200 codes (`C001`–`C200`), stored only as a 4-character lookup plus a salted scrypt hash of the secret part. The plaintext list is **not** in the repository; it was delivered separately as an Excel/PDF sheet. To use one, activate it under Admin → Client codes (pick the package), then give the client that row's code. On first sign-in it creates their workspace.

**Phone notifications:** set `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`, and/or `NTFY_TOPIC` (free ntfy app), and/or `TEAM_NOTIFY_WEBHOOK_URL`. Everything is also stored in `/admin/notifications`.

**Security note on the admin code:** a single dictionary word is weak. Sign-in is rate-limited, but anyone who guesses it gets full admin access. Use a long random phrase in production (for example four random words plus digits), and keep it only in the hosting provider's environment variables.

## Project map

| Area | Where |
|---|---|
| 3D folder intro (geometry, materials, camera timeline, 3D→DOM hand-off) | `src/components/intro/` |
| Procedural card artwork, shared by WebGL textures and DOM canvases | `src/lib/artwork.ts` |
| Nav, hero, interactive hero cards | `src/components/home/{Nav,Hero,HeroCards}.tsx` |
| Homepage sections (showcase, before/after, motion, services, pricing, process, BOOST, portal preview, about, FAQ, contact, footer) | `src/components/home/sections/` |
| Packages & prices (single source of truth, re-validated on the server) | `src/lib/catalog.ts` |
| Checkout, payments, welcome page | `src/app/checkout`, `src/app/welcome`, `src/app/pay`, `src/lib/server/payments`, `src/app/api/{checkout,payments,welcome}` |
| BOOSTER | `src/app/portal/projects/[id]`, `src/components/booster/`, `src/lib/server/{booster,notify}.ts`, `src/app/api/booster/`, `src/lib/styleOptions.ts` |
| Client portal, uploads, deliveries, revisions | `src/app/portal`, `src/components/portal`, `src/lib/server/storage`, `src/app/api/{uploads,assets,deliverables,projects,support}` |
| Admin dashboard (role-based) | `src/app/admin`, `src/components/admin`, `src/app/api/admin` |
| BOOST pipeline backend | `src/lib/server/boost.ts`, `src/app/api/boost/webhook` |
| Auth, access control, DB | `src/lib/server/{auth,access,db,seed}.ts`, `db/migrations/*.sql` |

### How the intro hands off to the page
The hero renders three invisible DOM card slots (`[data-card-slot]`). When the folder opens, the scene works out the camera's final pose and projects each slot's on-screen rectangle back into world space. Each 3D card flies along its own Bézier path, with quaternion-blended rotation, until it covers its slot exactly. Once the folder has left the frame, the canvas goes transparent and the page appears behind the cards. On the last frame the identical DOM canvases take over and the WebGL canvas is removed. Visitors can skip with the button or Esc, and replay from the hero. Reduced-motion users get the page directly and can still replay the intro.

## Deploy to Vercel

1. Import the repository in Vercel and set **Root Directory** to `power`.
2. Create a PostgreSQL database (Supabase, Neon or Vercel Postgres) and set `DATABASE_URL`. Migrations run automatically on first request, or you can run `DATABASE_URL=… npm run db:migrate`.
3. Set `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL` and `ADMIN_ACCESS_CODE`.
4. Configure S3 or Cloudflare R2 storage. Without it, uploads are refused on Vercel.
5. Add the provider credentials below as they become available, then redeploy.

All variables are documented in `.env.example`.

## Deploy to Cloudflare (Workers + R2 + Neon)

`npm run cf:build` builds the same app for Cloudflare Workers with `@opennextjs/cloudflare` (`wrangler.jsonc`, `open-next.config.ts`); `npm run cf:preview` runs it locally and `npm run cf:deploy` deploys it. It needs a real Postgres in `DATABASE_URL` (Neon's free plan works) and runs migrations with `npm run db:migrate` instead of at request time. The GitHub workflow `.github/workflows/power-cloudflare.yml` builds and deploys it. Owner setup, R2 buckets/CORS, optional `NEXT_PUBLIC_MEDIA_BASE` for the videos, migrations and rollback: [`docs/cloudflare.md`](docs/cloudflare.md).

## External services needed to go live

| Service | Purpose | Variables | Callback / notes |
|---|---|---|---|
| PostgreSQL | All data | `DATABASE_URL` | Required on Vercel |
| Kashier | Card payments (USD) | `KASHIER_MERCHANT_ID`, `KASHIER_API_KEY`, `KASHIER_MODE` | Server webhook → `/api/payments/kashier/webhook`. **Confirm the hash and signature field list against Kashier's current docs before going live** (flagged in `src/lib/server/payments/kashier.ts`). |
| Telegram bot or ntfy (free) | BOOSTER phone notifications | `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID` or `NTFY_TOPIC` | |
| S3 / Cloudflare R2 | Private footage & delivery storage | `S3_*` | Private bucket. CORS must allow PUT from the site and expose `ETag`. Add a lifecycle rule to abort incomplete multipart uploads. |
| Editing / render pipeline | BOOST automation | `BOOST_PIPELINE_WEBHOOK_URL`, `BOOST_WEBHOOK_SECRET` | Receives signed jobs and posts stage updates to `/api/boost/webhook` (`x-boost-signature`). |
| Slack (optional) | Team notifications | `TEAM_NOTIFY_WEBHOOK_URL` | |
| Resend (optional) | Contact-form email | `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | Messages are always stored in the database. |

## What is live, what is demo, what needs configuration

**Live and working now (verified in a browser)**
- The cinematic 3D folder intro on desktop and mobile, with skip, replay and a reduced-motion path.
- Every homepage interaction: nav, hero card tilt/drag/click, showcase filters and detail modal, before/after slider, service panels, pricing toggle and package selection, FAQ, and the contact form (stored in the database).
- One-click checkout for all six packages. Prices are recalculated on the server from the catalog. After payment, the client gets a portal code and a BOOSTER workspace.
- Accounts: scrypt-hashed passwords and signed HTTP-only session cookies. Roles (admin, PM, editor, client) are enforced on the server for every page and API route. A client opening another client's project gets a 404.
- Client portal: chunked, resumable uploads with validation, retry and cancel; folders, links, brief and notes; production timeline; timecoded revisions; approved downloads; support requests.
- Admin: overview, orders, clients, client codes, notifications, incoming footage, pipeline board with validated stage moves, editor assignment, review/approve/release, publishing status, quota, support, and role management.
- Revenue counts only payments confirmed by the provider (`paid`). Demo payments are shown separately as "not revenue".

**Demo only (clearly labelled on screen)**
- Payment sandbox (`/pay/demo/…`): records `demo_paid`, never `paid`. Turned off in production unless explicitly enabled.
- Portfolio pieces, before/after material, the BOOST simulator, the portal preview and the team photo slot are labelled demo or placeholder content. There are no invented clients, testimonials or statistics anywhere.
- BOOST without a pipeline URL runs in manual mode: events are tagged "simulated" and staff move stages by hand. No AI editing is claimed.

**Built, but needs credentials before it can be tested**
- Kashier checkout, callback and webhook verification.
- Telegram / ntfy / webhook phone notifications. Notifications are always stored in the admin inbox.
- S3/R2 multipart uploads and presigned downloads.
- Outbound and inbound BOOST pipeline webhooks.
- Resend email and Slack notifications.

**Known limitations**
- Login and contact rate limits are in-memory per server instance. Use a shared store (e.g. Upstash Redis) if you run several instances.
- "Invoices" are order records. Formal tax invoices depend on the payment provider.
- Local disk storage and PGlite are for development only.
