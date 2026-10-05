# Veylon Media Admin — Open Questions

**Companion to:** [`00-discovery-and-architecture.md`](./00-discovery-and-architecture.md)
**How to answer:** reply in chat with the question IDs (e.g. "A1: website wins"), or edit this file under each question. If you're happy with a **Default**, just say "default" for that ID. Nothing below will be assumed silently: anything still unanswered when its phase starts will be asked again.

⛔ = blocks an early phase (see §38 of the main doc).

---

## A. Website vs. spec: which is authoritative?

- **A1 ⛔ Free-trial scope.** The website says the one-week trial scope is *agreed per creator*. The template promises a fixed list (2 long-form edits, 2 thumbnails, 15 clips, posting, a dedicated clipping account, titles, descriptions/chapters, SEO, research, strategy). Which is true, and may outreach list the deliverables?
  *Default:* outreach mentions a free week "with a scope we agree together". The fixed list is shared only after a positive reply, and only with human approval.
- **A2 ⛔ Price levels.** Public plans are $249.99 / $399.99 / $599.99 per month. The spec's example is a $3,000/month package. Do custom or higher-tier packages exist? What is a typical deal size?
  *Default:* the three public plans plus a "Custom" package priced per deal.
- **A3 ⛔ Long-form editing.** It isn't in any public plan, but editing outreach sells it. Is it an add-on? Included in custom packages? What does it cost (per video, per minute)?
- **A4 Brand-deal / sponsorship service.** Is this part of Veylon Media Admin V1 (brands, deals, commission tracking), or later?
  *Default:* V2. In V1, only a "sponsorship interest" note on client records.
- **A5 ⛔ Sender identity.** Outreach is signed by Malek, but the website's inbound goes to Youssef's Gmail. Who is the outreach sender, and where should inbound applications go?
  *Default:* Malek is the sender; website applications post directly into Veylon Admin.
- **A6 Team.** The website names Joseph Vu (creative direction). Should Joseph get a user account? Who else?
- **A7 Template tone.** May the system reword hype-style elements such as "FOR FREE!" in subjects, to match the website's calmer tone and protect deliverability?
  *Default:* yes.
- **A8 ⛔ Discounts.** Are the "15/20/30% off" prices what clients actually pay? Permanently or for a period? Should invoices show list price minus discount?

## B. Offer, services, packages

- **B1 ⛔ Exact service list** Veylon sells today, including any not on the website (e.g. motion graphics, audio work, social management, channel branding)?
- **B2 ⛔ Current packages and prices**, including any existing clients on non-standard terms.
- **B3 Trial capacity.** How many free trials can the team run at once, and per month? What does a trial roughly cost you internally?
  *Default:* maximum 2 concurrent trials; trial offers stop when that is reached.
- **B4 Trial eligibility.** Who qualifies for a trial (minimum size, score band, niche)?
  *Default:* score ≥ 85 and human approval for each trial offer.
- **B5 Billing cycles.** Monthly only? Upfront? Deposits for custom work?
- **B6 Unused deliverables.** If a client's monthly package includes 20 Shorts and only 15 are delivered, what happens: roll over, expire, credit, or deliver late?

## C. Targeting

- **C1 ⛔ Definition of the daily 35.** Does "35 qualified" mean (a) qualified by score only, or (b) qualified **and** with a verified contact **and** a validated message ready ("outreach-ready")?
  *Default:* (b), with (a) also reported.
- **C2 ⛔ Target countries** of creators (affects legal rules, §32).
  *Default:* US, Canada, Australia first; EU and UK only after a legal review.
- **C3 Target languages.**
  *Default:* English only for V1.
- **C4 Ideal channel size** (subscribers and recent average views), and hard minimum/maximum.
  *Default:* 20K–1M subscribers; recent median long-form views ≥ 5K; active in the last 30 days.
- **C5 Excluded niches / content types** (e.g. kids, gambling, adult, politics, crypto promotions, controversial commentary).
- **C6 Shorts-only creators.** Target them, or long-form creators only?
  *Default:* long-form-first creators (clipping needs long-form source material).
- **C7 Seed niche priorities.** Start with the spec's full niche list equally, or weighted (e.g. finance, business, real estate, education first, matching your portfolio)?
  *Default:* weighted toward niches where Veylon already has portfolio proof.

## D. Outreach policy

- **D1 ⛔ Sender identities.** One sender (Malek) or several (Malek, Youssef, Jana)? Same or different signatures and titles?
- **D2 ⛔ Approved proof points** the writer may cite (e.g. "a Short for Brezplug reached 54M views, Veylon-reported", portfolio creators by name). Do you have permission to name those creators in outreach?
- **D3 ⛔ The "I watched [Video Title]" claim.** The system cannot watch videos itself. Choose one:
  (a) a human watches at least part of the video before any email claiming that is sent;
  (b) wording changes to what's literally true ("I went through your last few uploads", "I was looking at [Video Title]");
  (c) adopt a legitimate automated video-understanding method (see I4) and allow wording that matches what it actually analysed.
  *Default:* (b) for automated drafts; (a) for HOT leads and all editing-outreach.
- **D4 ⛔ "I already spotted a few clips / have ideas".** OK to make the system generate those ideas *before* sending, so the claim is true and the reply can be sent instantly?
  *Default:* yes, this is a requirement.
- **D5 ⛔ Follow-ups.** Exactly one follow-up after 7 days, or a second one (e.g. after 14 days)?
  *Default:* one.
- **D6 Re-contact rules.** After "no reply" or "not interested", how long before the creator can be contacted again (and only with human approval)?
  *Default:* no reply → nurture, revisit after 90 days; not interested → 12 months.
- **D7 Send days and hours.** Weekdays only? A preferred window in the recipient's local time?
  *Default:* Mon–Thu, 09:00–12:00 recipient-local.
- **D8 ⛔ Opt-out and legal footer wording** (postal address, one-line opt-out, privacy link). Which postal address can be used?
- **D9 REVIEW → LIVE criteria.** Are the gates in Appendix A of the main doc acceptable (≥ 90% drafts approved with no or minor edits, 0 factual errors, bounce < 2%, 2+ weeks)?

## E. Email infrastructure

- **E1 ⛔ Domain.** Do you own a domain for Veylon (e.g. `veylonmedia.com`)? If not, which name should we buy?
- **E2 ⛔ Outreach domain(s).** OK to buy 1–2 lookalike domains only for outreach (e.g. `getveylon.com`) that redirect to the main site?
  *Default:* yes, 1 to start.
- **E3 ⛔ Mail platform.** Google Workspace (recommended) or Microsoft 365? Does Veylon already have either?
- **E4 ⛔ Warm-up.** OK to start mailbox warm-up now, in parallel with development?
  *Default:* yes.
- **E5 Mailbox count and caps.** Start with 2 outreach mailboxes at max 25–35 cold emails/day each after warm-up?
- **E6 Existing outreach history.** Has Veylon already contacted creators (from which addresses)? Can that history be exported for dedup?

## F. Team, roles, notifications

- **F1 ⛔ Users** (names, emails, roles from: OWNER, ADMIN, SALES, ACCOUNT_MANAGER, FINANCE, EDITOR, RESEARCHER, VIEWER) and their timezones.
- **F2 Permission matrix.** Is the draft matrix in §26 of the main doc right? In particular: should SALES see prices? Should EDITORs see client contact details?
- **F3 Who approves what** in REVIEW mode (outreach approvals, trial offers, invoices, refunds)?
- **F4 Notification channel** for urgent items (hot reply, client emergency): email, Slack, WhatsApp, push? And when should the Daily Insights digest arrive?
  *Default:* in-app + email digest at 07:00 Veylon time; urgent items by email immediately.
- **F5 Veylon's operating timezone** (for "today", the daily cycle and reports).

## G. Finance (required before invoicing is deployed)

- **G1 ⛔ Legal billing entity** issuing invoices (company name or individual), and registration number if any.
- **G2 ⛔ Billing address.**
- **G3 ⛔ Country / jurisdiction** of the billing entity.
- **G4 ⛔ VAT / sales-tax status** (registered? number? reverse-charge for foreign clients?). I won't assume any tax treatment.
- **G5 ⛔ Invoice numbering** requirements (format, per-year reset, existing sequence to continue from).
  *Default:* `VMA-YYYY-NNNN`, gapless, continuing from your last invoice number.
- **G6 ⛔ Currencies** you invoice in, and a single **base reporting currency**.
  *Default:* USD invoicing and reporting.
- **G7 ⛔ Payment methods** accepted (bank transfer, Stripe, PayPal, Wise, other), and which accounts exist today.
- **G8 Integrations.** Which providers should be connected for automatic payment recording?
- **G9 ⛔ Payment terms** (e.g. due on receipt, Net 7, Net 14; deposits; upfront for monthly plans).
- **G10 Auto-send invoices?**
  *Default:* no. Drafts are prepared and a human clicks send.
- **G11 Auto-send overdue reminders?**
  *Default:* no. A draft plus Action Center item; a human sends.
- **G12 Costs.** How are editors/designers paid (per deliverable, hourly, salary)? Should their costs be tracked per client for profitability?
- **G13 Existing financial records** to import (clients, invoices, payments since when)?

## H. Compliance & data

- **H1 ⛔ Where is Veylon established** (country of the business and of the team)? This determines GDPR applicability and data-hosting region.
- **H2 ⛔ Privacy policy.** OK to draft one for the website covering prospect data (for a lawyer to review)?
- **H3 Legal review.** Will you have a lawyer review outreach compliance and the trial/case-study agreement before LIVE?
- **H4 Data retention.** OK with the default policy: non-responding prospects anonymised after 24 months, suppression hashes kept indefinitely, finance records kept as required by law?

## I. Technology, budget, data

- **I1 ⛔ Budget ceilings** per month for infrastructure and for AI.
  *Default:* AI $600/month, infrastructure $200/month, with alerts at 80%.
- **I2 AI model plan.** Plan A (Opus 5.5 everywhere during calibration, ~$450–500/month with batching) or Plan B (mixed, ~$300–350/month)? See §35.
  *Default:* Plan A during calibration, then per-step downgrades only where evaluations show no quality loss, each approved by you.
- **I3 Stack.** Any objection to the recommended stack (Next.js + Node worker + Supabase Postgres + Vercel/Railway)? Any existing accounts I should use (Vercel team, GitHub org)?
- **I4 ⛔ Video content analysis method** (see P4 in the main doc):
  (a) metadata + thumbnails + descriptions only (fully compliant);
  (b) a commercial transcript provider (terms to be checked);
  (c) a model API that officially accepts public YouTube URLs (e.g. Gemini; terms to be checked);
  (d) human review for video-level claims.
  *Default:* (a) + (d) in V1, evaluate (c) during M3.
- **I5 Existing tools and data.** Where does Veylon's data live today (Google Sheets, Notion, Airtable, a CRM)? What should be imported in M1?
- **I6 Golden set.** Can Malek and Jana spend ~3 hours labelling ~150 creators (worth contacting? which service? would you send this draft?) during M3? Quality gates depend on it.
- **I7 Repository.** OK to build Veylon Media Admin in this repository (`general-workspace/veylon-media-admin`), or would you prefer a dedicated private repository?
  *Default:* a dedicated private repository `veylon-media-admin`.
