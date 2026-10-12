# ERA AI Studio redesign — delivery report (2026-10-12)

Branch `claude/keen-babbage-71b5o7` (based on the production branch `claude/vigilant-newton-gzok6z`).
Framework and hosting unchanged: Next.js 16 on Vercel, Supabase, Vercel Blob.

## References — what was and wasn't inspected

- **Existing site and repository:** inspected in full (live site at desktop/tablet/mobile, all routes; source).
- **Reference video** (YouTube 6J1VMy3FuwY, "The Easiest Way to Make a Practical Claude AI Website in 2026"):
  I could read its title, description and chapter list through the YouTube API, but **I could not watch it** —
  this environment can't play video from YouTube. I applied its stated approach (deliberate design references,
  strong media, an animated background video, complete user flows) without copying its businesses, hosting or
  features.
- **Feedback screenshots:** **none were attached to this conversation.** I worked from the written list of fixes.

## Completed

| # | Requirement | Where | Evidence |
| --- | --- | --- | --- |
| 1 | Type 1 + 2 + 3 selectable together, in saved state, navigation, preview, brief and submission | `lib/brief.ts`, `style-lab/*`, `lib/credits.ts`, `lib/projects.ts`, `api/projects` | `tests/brief.test.ts`; `recordings/01-…`; `submission-payload.json` (`types: [type1,type2,type3]`) |
| 2 | Motion screen rebuilt: grouped multi-select types with real sample edits, elements grouped per type, 4:5 cards, template step, live preview cycling every selected element | `style-lab/Steps.tsx`, `LivePreview.tsx` | `after/*style-test-4-motion*` |
| 2 | Cartoon presenter removed; every motion element previews on licensed footage | `previews/Monitor.tsx`, `MotionPreview.tsx` | `after/*style-test-4-motion-elements*` |
| 3 | Floating Deck removed (home, selectors, login) → new **Contact Sheet** look; saved ids map safely | `content/looks.ts`, `auth/AuthShell.tsx` | `tests/templates.test.ts`; built bundle contains only the alias key |
| 4 | Caption styles retyped; every style compared on one shot and one line | `content/captions.ts`, `CaptionPreview.tsx` | `after/*style-test-1*` |
| 5 | 15 genuinely distinct caption animations, each with a production timing spec shown in the brief | same | `caption-animations-filmstrip.jpg`, `recordings/04-animations.mp4`, `tests/captions.test.ts` |
| 6 | Podcast demo replaced: new 4-shot studio edit; overlays, captions and edit plan driven by one timeline | `content/podcastDemo.ts`, `demo/*` | `podcast-sync-check.txt` (7/7 within ±0.15 s; cuts verified by frame difference), `recordings/03-demo.mp4` |
| 7 | Template library de-duplicated: 208 recoloured styles → **61 distinct compositions** (26 sample edits + 35 graphics) in 18 fields; ads, beauty, events, corporate, finance, news, music, sports and gaming each have ≥ 2 | `content/templates.ts`, `/templates` | `tests/templates.test.ts` (composition uniqueness), `after/*templates*` |
| 8 | Pricing redesigned around credits, resolution (Starter 1080p, others 4K — enforced server-side), template and feature access, support; no invented prices; recurring billing not activated (auto-refill now defaults off) | `content/pricing.ts`, `pricing/*`, `lib/account.ts` | `tests/resolution.test.ts`, `after/*pricing*` |
| — | Homepage in the requested 7-part order; cinematic hero with the exact headline, copy and actions | `app/page.tsx`, `home/*` | `after/*home-*`, `recordings/02-homepage.mp4`, `06-mobile.mp4` |
| — | Consistent identity across Create, Style Test, Templates, Pricing, Login/Signup, Projects, Settings, Chat (shared tokens) | `globals.css`, `ui/*` | `after/*` |

What the 208 → 61 audit found: 129 old styles were recolours/re-wordings of 35 compositions (e.g. seven
"map route" cards with different colours); 35 more were other variants of a kept kind; 44 were crude drawn
characters, products, splashes, towers and whiteboards and were removed. Old ids still resolve
(`content/legacyTemplateIds.ts`).

## Blocked, unverified or needing a decision

- **Pricing decisions (not invented):** monthly plans and prices, monthly credits, monthly exports, per-tier
  support, combined-motion rate, free-tier resolution, and the "Starter" name — see HANDOVER.md §11.
- **Signed-in screens (Projects, Settings, Chat, Admin) not visually verified:** I had no test credentials and did
  not create accounts in the production database. They use the shared tokens and were code-audited; the
  Create submission was verified with a mocked session.
- **H.264 in this sandbox:** the test browser can't decode H.264, so I added VP9 WebM sources everywhere and
  verified playback through those. Real Chrome/Safari/Firefox play either.
- **Footage edits are fulfilled by the production team**; the video-provider integration is still off. Caption
  animations and motion choices reach the team as the brief (with timing specs), not as an automated render.
- **Production deploy** was not changed; the branch deploys as a Vercel preview.

## Tests and checks

- `npm run typecheck`, `npm run lint`, `npm test` → **58/58 pass** (25 new tests), `next build` passes.
- Browser QA on the production build at 1440×900, 820×1180 and 390×844: 21 views × 3 = 63 captures, **no horizontal
  overflow, no console errors, no failed requests** (`qa-sweep.txt`).
- Keyboard: skip link, header, choice groups (arrows), checkboxes (space), visible 2 px focus rings.
- Reduced motion: hero film and demo hold still, no caption or section animation, previews show finished frames.
- Contrast: every text/background token pair ≥ 5.2:1 (WCAG AA).

## Asset sources

All footage: **Mixkit**, Mixkit Stock Video Free License (commercial use and modification allowed, attribution
not required — credited on `/legal/credits`). License field verified as `#videoFree` on each clip page.

| Asset | Source | Used for |
| --- | --- | --- |
| Hero film (graded, 12 s) | Mixkit 49643, 49646 | Homepage hero, login image |
| Podcast edit (4 shots, 12 s, 9:16) | Mixkit 44028, 44036, 44031 | Live demo, "Studio podcast cut" template |
| Caption test shot | Mixkit 44028 | Every caption style/animation preview |
| Presenter loops | Mixkit 44036, 44050 | Motion element previews, scene backgrounds |
| Contact Sheet frames | Mixkit 49643, 44028, 49646, 44050, 44031, 49644 | Contact Sheet look |
| Sample edits (25) | Mixkit clips listed on `/legal/credits` | Template library (pre-existing; labelled as sample edits on stock footage) |
| Fonts | Geist, Geist Mono, Instrument Serif, Anton — Google Fonts (OFL), self-hosted by `next/font` | UI, headlines, captions |

Removed: 14 Pexels caption backgrounds, the 18-s "wall" hero, and 5 samples (the weak podcast clip and four
near-duplicate text-behind edits).

## Files

- `before/` — live site before the redesign (desktop, tablet, mobile).
- `after/` — new build, same viewports plus every Style Test step, templates, pricing, auth.
- `recordings/` — 01 Style Test multi-select → submit · 02 homepage · 03 demo controls · 04 caption animations ·
  05 template library · 06 mobile homepage.
