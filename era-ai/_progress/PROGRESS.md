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

## VIVI 2.0 + samples + pricing (2026-10-11) — done
- [x] Model name VIVI 2.0 (`MODEL_NAME` in `src/lib/credits.ts`), chip in the composer, hero eyebrow
- [x] Four outputs under the chat box: Motion graphics, AI Director, Single graphic (5/10/15 s), Just edit my video; one price function `outputCredits` used by composer, API preview and server; project titles carry the output
- [x] “Watch VIVI direct a real edit.” panel replaces the hero timeline (`EditPlan.tsx`)
- [x] Hero background: 18 s tilted wall rendered from Era's own 12 samples (`public/hero/wall.mp4`)
- [x] 12 real-footage samples (4 per motion type) in the motion section (`src/content/samples.ts`, `public/samples`)
- [x] Cinematic credit pricing in site colours (`CreditPricing.tsx`) on home + /pricing: one-time / auto-refill toggle, calculator, Priority
- [x] Checkout passes auto-refill: card saved for off-session use, order tagged
- [ ] Auto-refill recharge when credits hit zero — needs Stripe keys + a test-mode run (and a look at `server_record_purchase` for non-Checkout payments)

## 18 more samples (2026-10-11) — done
- [x] 9 brand/ad samples (skin, doc, roof, parcel, food, tokyo, viral, fur, walk) and 9 creator/AI samples (podc, vlog, teach, compound, silk, intro, essay, study, react), approved by the client
- [x] Motion section now has 10 samples per type with an All / For brands & ads / For creators & YouTube filter; generated ones are badged “Generated · no footage”

## 2026-10-12 — White-label video provider (Motionvid), mock-tested, off by default
- [x] Provider adapter (documented endpoints only), job service, branded statuses, webhook verification, signed reference links
- [x] Routes: create / status / file / revise / webhook / sweep / admin; reference-image uploads
- [x] Project page with live status, preview, download, versions and "Request changes"; admin attention panel
- [x] Migration file written and verified on a local Postgres — NOT applied to Supabase
- [x] 18 new mock-only tests (26 total) pass; typecheck, lint, build pass
- [ ] Client: apply migration, set MOTIONVID_API_KEY / MOTIONVID_WEBHOOK_SECRET / CRON_SECRET / VIDEO_PROVIDER, run first live test
