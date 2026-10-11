# Era AI — QA report

Tested on 2026-10-11 against the local dev server and a local production build (`next start`),
using headless Chromium (Playwright) and Lighthouse 12. **Not tested:** Safari/Firefox, real iOS/Android
devices, live Stripe/S3/Resend (no credentials available), screen readers (VoiceOver/NVDA).

## Automated checks — all passing

| Check | Result |
| --- | --- |
| `tsc --noEmit` | 0 errors |
| `eslint .` | 0 errors, 0 warnings |
| `npm test` (8 unit tests: pricing math, product lookup, file-type validation, filename sanitising, rate limiter) | 8/8 pass |
| `next build` | Success; all marketing pages statically prerendered |

## Lighthouse (production build, local)

| Page | Perf (mobile) | Perf (desktop) | A11y | Best practices | SEO | CLS |
| --- | --- | --- | --- | --- | --- | --- |
| Home | 88–91 | 100 (LCP 0.8 s) | 96 | 100 | 100 | 0.002 |
| Pricing | 88–95 | — | 98 | 100 | 100 | 0 |
| Style Test | 87–89 | — | 100 | 100 | 100 | 0 |
| Upload | 89–92 | — | 100 | 100 | 100 | 0 |

Ranges are across repeated runs. Mobile LCP is 3.0–3.9 s under Lighthouse's simulated slow-4G + 4×
CPU profile, above the 2.5 s target. The cost is the live, looping previews and the three web fonts that
define the brand. Already applied: `content-visibility` on offscreen sections, compositor-only playhead,
CSS-only previews that pause offscreen, LazyMotion, non-critical fonts not preloaded, `display: optional`
for body text. Next lever if needed: drop the `wdth` axis from Bricolage (saves ~80 KB) or serve
pre-rendered video loops for the previews.

Accessibility deductions: on Home and Pricing, axe reports two Type tab labels at 3.17:1 against `#12110F`.
On screen those labels sit on the paper background at 5.2:1; the wrong background comes from
`content-visibility: auto` skipping layout during the audit. Verify with a manual contrast check
after deployment.

## Functional tests

| Flow | Result |
| --- | --- |
| Nav links, footer links, anchor links (`/#captions`, `/#motion`, `/#process`, `/#faq`, `/pricing#priority`) | Pass |
| Mobile menu (`<dialog>`): open, Esc/close button, closes on navigation | Pass |
| Light/dark toggle; preference persists; no flash on reload | Pass |
| Caption showcase: style list + animation chips update the monitor live | Pass |
| Motion type tabs: click and ←/→ keys; previews per type | Pass |
| Palette band recolours previews | Pass |
| Style Test: all 6 steps, back/next, progress bar jumps to visited steps only | Pass |
| Style Test: motion step blocks "Next" with an explained error when no element is chosen | Pass |
| Style Test: custom palette with picker + hex validation | Pass |
| Style Test: draft restores on reload at the same step | **Fixed during QA** (Strict Mode overwrote the draft) — pass |
| Review: edit links, notes, credit estimate, saved brief appears on Upload | Pass |
| Upload: file picker, progress bar, completion state | Pass |
| Upload: unsupported type (.txt) rejected with message | Pass |
| Upload: submit with missing email/title shows field errors and moves focus | Pass |
| Upload: project submission returns a reference (e.g. `ERA-ANFR3U`) and writes the record | Pass |
| Buy buttons without Stripe keys: honest "not connected" message + mailto | Pass |

## API and security tests (curl)

| Case | Expected | Result |
| --- | --- | --- |
| Request upload target for `.exe` | 415 | Pass |
| PUT to signed local URL | 200, file stored | Pass |
| Reuse the same upload URL | 409, original file kept | **Fixed during QA** (the original file was being deleted) — pass |
| Tampered upload token | 403 | Pass |
| Body size ≠ signed size | 400 | Pass |
| Submit project referencing a missing upload | 409 | Pass |
| Invalid project payload | 400 with per-field issues | Pass |
| Checkout POST with foreign `Origin` | 403 | Pass |
| Checkout with Stripe unconfigured | 503 `payments_unconfigured` | Pass |
| Rate limiting | Unit-tested; in-memory per instance | Pass |
| Security headers (HSTS, nosniff, frame DENY, referrer, permissions, COOP) | Set in `next.config.ts` | Configured |

**Not verified (needs credentials):** real Stripe Checkout redirect and webhook delivery (signature
verification follows Stripe's documented scheme but has not run against Stripe), S3 presigned uploads
and bucket CORS, Resend emails.

## Responsive and visual review

Screenshots reviewed at 1440×900, 1280×900 and 390×844 in light and dark themes: home, pricing, style
test (all steps), upload, mobile menu. Issues found and fixed:
- Header CTA showed on small phones (class conflict) → hidden below 640 px.
- Hero eyebrow wrapped awkwardly on mobile → shortened and set to no-wrap.
- Silhouette and kinetic type overflowed 16:9 preview tiles → sizes now scale by container height too.
- Caption preview text too small in tiles → base sizes raised about 35%.
- Caption words ran together in some styles → explicit word spacing.
- Tracked-label example clipped at the frame edge → repositioned.
- Upload success message mentioned a style brief when none was attached → now conditional.

No horizontal overflow at 390 px (`scrollWidth === innerWidth`).

## Known limitations

- No customer accounts: credit balances are not shown on-site. Orders and projects are matched by email
  (see HANDOVER.md §6).
- The style brief is stored in the visitor's browser until they submit it with an upload.
- Single-request uploads are capped at 5 GB per file. Very large files need multipart upload (phase 2).
- In-memory rate limiting resets on restart and isn't shared between instances.
- `npm audit` reports 5 high-severity advisories in `braces`, reached only through the dev-only ESLint
  plugin (`eslint-config-next` → `fast-glob`). Nothing in the production bundle is affected. The only
  available "fix" is a downgrade to Next 14 tooling, so it was not applied.
