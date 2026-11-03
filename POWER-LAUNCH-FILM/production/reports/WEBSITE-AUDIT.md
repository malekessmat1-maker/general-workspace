# Website audit: https://power-studio.vercel.app

Captured **read-only** on 2026-11-02 with Playwright and Chromium (`src/utilities/capture_site.cjs` and `capture_site2.cjs`). `ignoreHTTPSErrors` was set only on these capture contexts, because the agent proxy re-signs TLS. Nothing was submitted, changed or deployed. No checkout, login or upload was attempted.

## Captures (`assets/website/`)

**Screenshots, at 1920 and 3840** (3840 = 1920 CSS px at deviceScaleFactor 2):
- `screens/full-page-1920.png`: the whole page, 1920 wide
- `screens/hero-viewport-1920.png and hero-viewport-3840.jpg`
- `screens/intro-folder-1920.png`
- For each of top, work, services, pricing, how-it-works, boost, portal, about, faq and contact:
  - `screens/section-<id>-viewport-1920.png and section-<id>-viewport-3840.jpg (the 3840 captures are stored as JPEG q92 to save disk)`
  - `section-<id>-full-1920.png`: the element's full height

**Interaction recordings:**
- `video/intro-folder-click-and-scroll.mp4` (214 s, re-encoded from the Playwright WebM to H.264 to save disk): the real loading screen, a hover, a **click on the folder** (it opens and the three cards rise), then a smooth wheel-scroll through the hero, work, before/after, services and pricing.
- `video/hero-hover-drag-services-pricing.mp4` (80 s): the intro skipped, hero hovers, a card drag, the services modules hovered, then a pricing scroll.

**Cut segments used in the film** (`assets/footage/website/`, 1080p24):
- `web-folder-open.mp4`
- `web-folder-to-hero.mp4`
- `web-hero-to-work.mp4`
- `web-services.mp4`

**Brand assets:**
- `logos/power-icon.svg`: the site favicon and logo mark. A black rounded square with a "P" cut out and a red dot.
- `logos/power-og.png`: the OpenGraph image
- `fonts/GeistSans.woff2` and `GeistMono.woff2`: the site's self-hosted fonts. Geist is by Vercel, SIL OFL 1.1.

**DOM extraction:** `extracted/site-info.json`, with the text, colours, fonts, sections, links and media.

## Brand identity (as found)

| Token | Value | Where |
|---|---|---|
| Ink | `#0B0B0D` (rgb 11,11,13) | Primary text, the dark cards and footer, the logo mark |
| Paper | `#F7F7F7` | Page background (`theme-color` meta) |
| White | `#FFFFFF` | Surfaces |
| Red (accent) | `#E31737` (rgb 227,23,55) | The logo dot, the "Try us out" pill, accents, the folder |
| Light red | `#FF4D63` | Hover / secondary accent |
| Grey | `#8B8A87` | Secondary text |
| Panel greys | `#17171B`, `#E4E4E6`, `#EFEFF0` | Cards and borders |

- **Type:** GeistSans for all UI and headlines, with tight negative tracking and mixed weights ("Content that **commands attention**."). GeistMono for small uppercase labels ("SELECTED WORK · 01").
- **Logo:** the "P" mark plus the "POWER" wordmark in Geist bold.
- **Title:** "POWER — Content that commands attention"
- **Meta description:** "POWER is a premium content production studio: long-form and short-form editing, motion design and Blender 3D, content strategy, scripting and distribution."

## What exists on the page (exactly)

1. **Intro**
   - "LOADING SCENE". A 3D red leather folder with the "POWER" deboss.
   - "Click the folder to open · DRAG TO INSPECT · ESC TO SKIP · Skip intro". The label "CONTENT PRODUCTION STUDIO".
   - Opening the folder raises three cards: **EDITING · MOTION · GROWTH**.
2. **Nav:** Work · Services · Pricing · How It Works · About · Client login · Try us out · Get Started.
3. **Hero**
   - "Content that commands attention." with the sub-line "From the first frame to the final post, POWER turns your ideas and footage into content worth watching."
   - CTAs: "See What We Create" and "Find Your Plan".
   - "THREE DISCIPLINES: 01 — Editing, 02 — Motion, 03 — Growth", plus "DRAG A CARD · CLICK TO EXPLORE" and "EDITING · MOTION · STRATEGY · DISTRIBUTION".
4. **Selected Work · 01** ("Craft you can see in every frame.")
   - The site's own disclaimer: *"The talking-head pieces are spec edits of public interviews and podcasts, made to show the craft; they are not client work. Our client portfolio will be published here."*
   - Items:
     - Luxury talking-head edit (16:9, spec edit)
     - High-retention short (9:16, spec)
     - Animated subscribe button (1:1, motion)
     - Puppeteer — 3D chess film (Blender 3D)
     - Financial documentary (spec)
     - Podcast clip → Short (spec)
     - Neon podcast story (spec)
     - Masterclass intro — Eric Edmonds (spec)
     - Type 3 hybrid edit (motion)
     - Thumbnail design, animated (motion)
     - Thumbnail wall (motion)
     - 3D YouTube homepage (motion)
     - Curiosity gap explainer (motion)
     - Story beat with captions (motion)
     - Stream alerts & overlay (streamer pack)
     - YouTube end screen (motion)
     - Raw podcast → documentary (transformation, spec)
     - Raw clip → finished Short (transformation, spec)
   - **Before / After:** "Same moment. Three levels." Light / Medium / Complex, with a drag divider.
5. **Services · 03** ("Everything your content needs. Nothing it doesn't.") Six disciplines:
   - Long-form editing
   - Short-form editing
   - Motion design
   - Content strategy
   - Content production support
   - Distribution
   - Plus the line "POWER does not offer thumbnail design."
6. **Pricing · 04** ("Choose your level of POWER.") In EGP, with Long-form / Short-form tabs. Long-form:
   - Starter: 28,099 EGP, 4 videos
   - Growth: 42,199 EGP, 8 videos, "Most popular"
   - Full Power: 56,299 EGP, 12 videos, "Flagship"
   - Payment is via Kashier.
7. **How it works · 05** ("From checkout to published."): 8 steps.
   1. Choose your package
   2. Checkout
   3. Style test (BOOSTER)
   4. Upload
   5. Production (BOOST)
   6. Quality review
   7. Delivery
   8. Publishing (eligible packages)
8. **BOOST · 06:** "POWER's internal AI-powered production coordinator". It is labelled on the page as a **SIMULATION**: "INTEGRATIONS ARE CONFIGURED PER PROJECT … NO FILES LEAVE YOUR DEVICE".
9. **Client portal · 07** ("Your production, in one place."): upload, briefs, timecoded feedback, downloads.
10. **About · 08:** "Great content shouldn't be held back by the editing process." / "POWER — Create better. Grow faster." / "Team & studio photography is coming soon."
11. **FAQ · 09:** footage vs scripting, revisions, speed, posting, payment, uploads, Blender scope, BOOST and thumbnails.
12. **Contact · 10** ("Let's make something worth watching."): a form, phone or WhatsApp +20 122 911 9712, and a Refund & Cancellation Policy link.

## What the film uses (Act 8, 143–165 s)

- The **real folder intro** recording, opening and speed-ramped 2.4×.
- WebGL **depth layers** built from the real section screenshots: hero, work, services, how-it-works, boost, portal and pricing.
- A floating-screen shot of the real hero transition and the real services hover recording.
- The real **logo mark** (SVG path from the page) and the wordmark in Geist.
- The brand red `#E31737`, ink `#0B0B0D` and paper `#F7F7F7`.
- The URL **power-studio.vercel.app**.

**Not used, deliberately:**
- No prices, client names, metrics or claims appear as on-screen text.
- The spec-edit thumbnails of public figures are seen only as small, passing panels inside the depth layers. They are never isolated or labelled as clients.
- No features were invented.

## Inconsistencies on the site, flagged for the client (not used in the film)

- The "How it works" step 4 says "First edit in 24 hours — **unlimited revisions** guarantee". The FAQ says "Every edit comes with **3 set revisions**", and "Edits can be ready in as little as 5 hours and up to 72 hours".
- Services says "POWER does not offer thumbnail design". The Work grid shows "Thumbnail design, animated" and "Thumbnail wall" (labelled motion design).
- The About section says "Team & studio photography is coming soon." This is a placeholder visible on the live site.
