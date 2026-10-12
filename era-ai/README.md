# Era AI — website

Website and product for **Era AI**, a motion graphics and AI video studio. Visitors sign up (80 free
credits), then either **generate a video from a prompt** or **upload footage to edit** in a ChatGPT-style
composer, pick one of 26 **Looks** or 61 **templates**, set their style in the **Style Test** (motion types can be combined), and buy **credit packs** (plus the
one-time **Priority** add-on). Includes settings (profile, usage & billing, security, API keys), My
projects, an admin production queue, and an unpublished MCP server.

| Doc | What's in it |
| --- | --- |
| [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Brand, typography, colour, spacing, components, motion rules |
| [HANDOVER.md](./HANDOVER.md) | Integrations, content editing, deployment, items needing client approval |
| [QA_REPORT.md](./QA_REPORT.md) | What was tested, results, known limitations |
| [_progress/PROGRESS.md](./_progress/PROGRESS.md) | Build log and fail-safe recovery notes |

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · Motion (LazyMotion) ·
Zod · Lucide icons · Supabase (Auth + Postgres) · Vercel Blob (private uploads) · Stripe & Resend over
their REST APIs. Optional S3-compatible storage driver.

## Getting started

```bash
cd era-ai
npm install
cp .env.example .env.local   # optional in development
npm run dev                  # http://localhost:3000
```

Copy the Supabase values into `.env.local` (see `.env.example`). Without `BLOB_READ_WRITE_TOKEN`, local
uploads are written to `./.data/`. Without Stripe keys, the Buy buttons explain checkout isn't connected.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript rules) |
| `npm test` | Unit tests (Node's built-in test runner) |
| `npm run check` | All of the above, in order |

## Project structure

```
src/
  app/                 Routes (App Router)
    page.tsx           Home
    pricing/           Credit packs, Priority, rate card
    style-lab/         5-step Style Test
    create/            Prompt composer: generate from prompt, or edit uploaded footage
    login/ signup/ forgot-password/ reset-password/ auth/   Accounts (Supabase Auth)
    settings/ projects/ admin/                              Account area + admin production queue
    upload/            Redirects to /create?mode=edit
    checkout/success/  Post-payment confirmation (verifies the Stripe session)
    legal/             Terms, privacy, refunds
    api/               checkout · stripe/webhook · uploads (+/blob, /local) · projects · me · keys · files · mcp
    sitemap.ts robots.ts manifest.ts opengraph-image.tsx icon.svg
  components/
    brand/             Logo + mark
    layout/            Header, footer, theme toggle, providers
    ui/                Button, Choice groups, ColorField, Eyebrow, SectionHeader, Reveal
    previews/          Monitor, CaptionPreview, MotionPreview (all code-drawn, no stock media)
    looks/             LookScene (14 animated looks) + LookPill
    create/            Composer
    home/ pricing/ style-lab/ upload/ legal/
  content/             All copy & data: site, pricing, captions, motion, palettes, faq
  lib/                 supabase clients, projects (pricing + creation), credits, brief schema,
                       storage drivers, stripe, api keys, rate limiting, http helpers, notify
  proxy.ts             Session refresh + redirects for account pages (Next 16 "proxy")
  hooks/               media queries, saved brief
tests/                 Unit tests
scripts/autosave.sh    10-minute commit-and-push fail-safe used during the build
```

## Fail-safe

During the build, `scripts/autosave.sh` committed and pushed work every 10 minutes so progress could
be recovered if the session stopped. Run it again with `./scripts/autosave.sh 600` for any long editing
session.
