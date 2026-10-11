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
