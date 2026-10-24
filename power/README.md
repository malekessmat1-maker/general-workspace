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

## Project map

| Area | Where |
|---|---|
| 3D folder intro (geometry, materials, camera timeline, 3D→DOM hand-off) | `src/components/intro/` |
| Procedural card artwork, shared by WebGL textures and DOM canvases | `src/lib/artwork.ts` |
| Nav, hero, interactive hero cards | `src/components/home/{Nav,Hero,HeroCards}.tsx` |
| Homepage sections (showcase, before/after, motion, services, pricing, process, BOOST, portal preview, about, FAQ, contact, footer) | `src/components/home/sections/` |
| Packages & prices (single source of truth, re-validated on the server) | `src/lib/catalog.ts` |
| Order flow, payments, agreements, onboarding | `src/app/order`, `src/app/pay`, `src/lib/server/{payments,esign}`, `src/app/api/{orders,payments,agreements}` |
| Client portal, uploads, deliveries, revisions | `src/app/portal`, `src/components/portal`, `src/lib/server/storage`, `src/app/api/{uploads,assets,deliverables,projects,support}` |
| Admin dashboard (role-based) | `src/app/admin`, `src/components/admin`, `src/app/api/admin` |
| BOOST pipeline backend | `src/lib/server/boost.ts`, `src/app/api/boost/webhook` |
| Auth, access control, DB | `src/lib/server/{auth,access,db,seed}.ts`, `db/migrations/*.sql` |

### How the intro hands off to the page
The hero renders three invisible DOM card slots (`[data-card-slot]`). When the folder opens, the scene works out the camera's final pose and projects each slot's on-screen rectangle back into world space. Each 3D card flies along its own Bézier path, with quaternion-blended rotation, until it covers its slot exactly. Once the folder has left the frame, the canvas goes transparent and the page appears behind the cards. On the last frame the identical DOM canvases take over and the WebGL canvas is removed. Visitors can skip with the button or Esc, and replay from the hero. Reduced-motion users get the page directly and can still replay the intro.

## Deploy to Vercel

1. Import the repository in Vercel and set **Root Directory** to `power`.
2. Create a PostgreSQL database (Supabase, Neon or Vercel Postgres) and set `DATABASE_URL`. Migrations run automatically on first request, or you can run `DATABASE_URL=… npm run db:migrate`.
3. Set `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
4. Configure S3 or Cloudflare R2 storage. Without it, uploads are refused on Vercel.
5. Add the provider credentials below as they become available, then redeploy.

All variables are documented in `.env.example`.

## External services needed to go live

| Service | Purpose | Variables | Callback / notes |
|---|---|---|---|
| PostgreSQL | All data | `DATABASE_URL` | Required on Vercel |
| Kashier | Card payments (USD) | `KASHIER_MERCHANT_ID`, `KASHIER_API_KEY`, `KASHIER_MODE` | Server webhook → `/api/payments/kashier/webhook`. **Confirm the hash and signature field list against Kashier's current docs before going live** (flagged in `src/lib/server/payments/kashier.ts`). |
| Dropbox Sign | Legally binding e-signature | `DROPBOX_SIGN_API_KEY`, `DROPBOX_SIGN_CLIENT_ID`, `DROPBOX_SIGN_TEST_MODE=false` | Callback → `/api/agreements/webhook`. Signers receive an email link (embedded signing would need the `hellosign-embedded` library). |
| S3 / Cloudflare R2 | Private footage & delivery storage | `S3_*` | Private bucket. CORS must allow PUT from the site and expose `ETag`. Add a lifecycle rule to abort incomplete multipart uploads. |
| Editing / render pipeline | BOOST automation | `BOOST_PIPELINE_WEBHOOK_URL`, `BOOST_WEBHOOK_SECRET` | Receives signed jobs and posts stage updates to `/api/boost/webhook` (`x-boost-signature`). |
| Slack (optional) | Team notifications | `TEAM_NOTIFY_WEBHOOK_URL` | |
| Resend (optional) | Contact-form email | `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | Messages are always stored in the database. |
| Legal review | Service agreement | — | `src/lib/agreement.ts` is a template marked "have counsel review before use". |

## What is live, what is demo, what needs configuration

**Live and working now (verified in a browser)**
- The cinematic 3D folder intro on desktop and mobile, with skip, replay and a reduced-motion path.
- Every homepage interaction: nav, hero card tilt/drag/click, showcase filters and detail modal, before/after slider, service panels, pricing toggle and package selection, FAQ, and the contact form (stored in the database).
- The order flow for all six packages. Prices are recalculated on the server from the catalog.
- Accounts: scrypt-hashed passwords and signed HTTP-only session cookies. Roles (admin, PM, editor, client) are enforced on the server for every page and API route. A client opening another client's project gets a 404.
- Client portal: chunked, resumable uploads with validation, retry and cancel; folders, links, brief and notes; production timeline; timecoded revisions; approved downloads; support requests.
- Admin: overview, orders, clients, agreements, incoming footage, pipeline board with validated stage moves, editor assignment, review/approve/release, publishing status, quota, support, and role management.
- Revenue counts only payments confirmed by the provider (`paid`). Demo payments are shown separately as "not revenue".

**Demo only (clearly labelled on screen)**
- Payment sandbox (`/pay/demo/…`): records `demo_paid`, never `paid`. Turned off in production unless explicitly enabled.
- Demo agreement acknowledgement: records `demo_signed`, labelled "not a legally verified electronic signature". Turned off in production unless explicitly enabled.
- Portfolio pieces, before/after material, the BOOST simulator, the portal preview and the team photo slot are labelled demo or placeholder content. There are no invented clients, testimonials or statistics anywhere.
- BOOST without a pipeline URL runs in manual mode: events are tagged "simulated" and staff move stages by hand. No AI editing is claimed.

**Built, but needs credentials before it can be tested**
- Kashier checkout, callback and webhook verification.
- The Dropbox Sign request and webhook.
- S3/R2 multipart uploads and presigned downloads.
- Outbound and inbound BOOST pipeline webhooks.
- Resend email and Slack notifications.

**Known limitations**
- Login and contact rate limits are in-memory per server instance. Use a shared store (e.g. Upstash Redis) if you run several instances.
- "Invoices" are order records. Formal tax invoices depend on the payment provider.
- Local disk storage and PGlite are for development only.
