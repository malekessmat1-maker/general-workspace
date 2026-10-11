# Era AI — website

Marketing site and ordering flow for **Era AI**, a motion graphics and video editing studio.
Visitors choose a style in the **Style Test**, **upload** footage, and buy **credit packs** (plus the
one-time **Priority** add-on).

| Doc | What's in it |
| --- | --- |
| [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Brand, typography, colour, spacing, components, motion rules |
| [HANDOVER.md](./HANDOVER.md) | Integrations, content editing, deployment, items needing client approval |
| [QA_REPORT.md](./QA_REPORT.md) | What was tested, results, known limitations |
| [_progress/PROGRESS.md](./_progress/PROGRESS.md) | Build log and fail-safe recovery notes |

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · Motion (LazyMotion) ·
Zod · Lucide icons · AWS SDK v3 (S3-compatible storage) · Stripe & Resend over their REST APIs.

## Getting started

```bash
cd era-ai
npm install
cp .env.example .env.local   # optional in development
npm run dev                  # http://localhost:3000
```

With no environment variables set, everything works locally except card payments:
uploads and project submissions are stored on disk in `./.data/`, and the Buy buttons explain that
checkout isn't connected yet.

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
    upload/            Drag-and-drop uploader + project submission
    checkout/success/  Post-payment confirmation (verifies the Stripe session)
    legal/             Terms, privacy, refunds
    api/               checkout · stripe/webhook · uploads · uploads/local/[token] · projects
    sitemap.ts robots.ts manifest.ts opengraph-image.tsx icon.svg
  components/
    brand/             Logo + mark
    layout/            Header, footer, theme toggle, providers
    ui/                Button, Choice groups, ColorField, Eyebrow, SectionHeader, Reveal
    previews/          Monitor, CaptionPreview, MotionPreview (all code-drawn, no stock media)
    home/ pricing/ style-lab/ upload/ legal/
  content/             All copy & data: site, pricing, captions, motion, palettes, faq
  lib/                 brief schema, storage drivers, stripe, rate limiting, http helpers, notify
  hooks/               media queries, saved brief
tests/                 Unit tests
scripts/autosave.sh    10-minute commit-and-push fail-safe used during the build
```

## Fail-safe

During the build, `scripts/autosave.sh` committed and pushed work every 10 minutes so progress could
be recovered if the session stopped. Run it again with `./scripts/autosave.sh 600` for any long editing
session.
