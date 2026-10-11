# Era AI build — progress log

Recovery: while building, `scripts/autosave.sh` commits and pushes all work every 10 minutes to branch
`claude/vigilant-newton-gzok6z`. To resume, check out that branch, read this file, and continue from
the first unchecked item.

## Plan
- [x] Repo scaffold + autosave fail-safe
- [x] Next.js app scaffold (TS, Tailwind v4, Motion)
- [x] Design system tokens, fonts, light/dark theme
- [x] Brand: logo, favicon, OG image
- [x] Homepage
- [x] Pricing (5 packs + Priority) + Stripe checkout API + webhook
- [x] Style Lab (captions → animation → colour/size → motion → palette → brief)
- [x] Upload (drag & drop, storage drivers, project submission)
- [x] Legal pages, sitemap, robots, metadata
- [x] QA: build, lint, typecheck, unit tests, Playwright screenshots, Lighthouse, fixes
- [x] Docs: README, DESIGN_SYSTEM, QA_REPORT, HANDOVER, .env.example

## Next (needs client input)
- [ ] Approve credit rates, pack names, legal copy, contact email/domain (HANDOVER.md §5)
- [ ] Stripe + S3/R2 + Resend credentials
- [ ] Decide on accounts / credit balances (HANDOVER.md §6)
- [ ] Deploy

## Phase 2 (2026-10-11) — done
- [x] Supabase project `era-ai` (auth, credits ledger, projects, orders, API keys, RLS); veylon-staging paused to free the slot
- [x] Vercel Blob private store for uploads; env vars set on Vercel
- [x] Login / signup / reset / callback; header credits + account menu; Settings (profile, usage & billing, security, API); My projects; Admin queue
- [x] Admin unlimited lifetime credits for malek.essmat1@gmail.com (after email confirmation); free plan 80 credits
- [x] ChatGPT-style composer: Generate from prompt / Edit my footage (footage required); server-side pricing
- [x] 26 animated Looks + gallery + Look step in Style Test
- [x] Cinematic hero (looks wall + drifting cards) inspired by the client's reel
- [x] Unpublished MCP server (/api/mcp, MCP_ENABLED)
- [x] Deployed and verified live (upload → project → credits)
- [ ] Client: Supabase Site URL/redirects + custom SMTP; Stripe keys; delete QA users

## Motion library (2026-10-11) — done
- [x] 208 original, code-drawn motion styles in 26 categories (General + 25 fields), `src/content/motionLibrary.ts`
- [x] Homepage section “Full motion for every field” with category tabs; “Use this style” opens the Style Test with it selected
- [x] Style Test → Motion → Part C picker; saved as `brief.motion.styleId`; shown in live preview, review and admin brief
- [x] Inspiration log: `_progress/motion-references.md` (Pinterest pins as references only — nothing copied)

## Hybrid motion samples (2026-10-11) — done
- [x] 29 real Mixkit clips installed (`public/stock/hybrid`, 6 s, 432×540, WebM + MP4 + poster), credited on /legal/credits
- [x] 93 hybrid samples (`src/content/hybrid.ts`): Pop-ups 29, Full motion 31, Hybrid 33 (incl. Mixed media), graphics placed beside the subject
- [x] Hover (desktop) / tap (touch) / focus (keyboard) to play; still frame otherwise
- [ ] Text behind subject — 10 samples held back pending client decision (needs per-clip cut-out masks)
