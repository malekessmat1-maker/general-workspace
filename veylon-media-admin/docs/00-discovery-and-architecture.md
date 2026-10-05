# Veylon Media Admin — Discovery, Requirements Review & Architecture Proposal

**Status:** Draft v0.1, for review before Phase 1 (Requirements Lock)
**Date:** 2026-10-05
**Scope:** This is the "before building" deliverable from §75 of the spec. No application code has been written yet, as the spec asked.
**Companion file:** [`01-open-questions.md`](./01-open-questions.md). Every question I need answered is there, each with a recommended default.

---

## 0. TL;DR: the ten things that matter most

1. **The concept is right, and the hard part isn't the AI.** The hard parts are correctness (never cold-email a client, never double-send, never miscount money), deliverability (not burning the outreach domain) and evidence (never claiming something we didn't actually observe). The architecture below is designed around those three.
2. **Veylon has no custom domain yet.** The website runs on `veylonmedia.vercel.app` and the public contact address is a personal Gmail. Cold outreach at 35+/day **cannot** safely run from either. Buying a domain plus a separate outreach domain, and starting mailbox warm-up, is the first action. Warm-up takes 2–4 weeks, so it should start **in parallel with development, not after it**.
3. **The templates say "I watched [Video Title]", but the AI cannot honestly say that.** Your own rule is "never fake watching content". Either a human actually watches before an email with that claim is sent, or the wording changes to something true ("I went through your last few uploads…"), or we adopt a legitimate way for the system to process the video itself. This is the single most important outreach-policy decision (Q-D3).
4. **"I already spotted a few clips / wrote down a few things" must be true at send time.** I recommend the system generates those ideas (clip timestamps, thumbnail directions, edit notes) **before** sending and stores them. Then the claim is true, and when the creator replies "yes, send them", the follow-up is ready in one click.
5. **The website and the spec disagree in several commercially important places**: the free-trial scope, the price levels, whether long-form editing is a priced plan item, the brand-deal service, and who the sender is. See §1.2. You need to decide which source is authoritative.
6. **The 7-day free trial is the most expensive offer you have.** It includes 2 long-form edits and 15 clips per trial. If outreach runs at 35/day and the trial converts at even 2–3%, that's roughly one new trial per working day, which is likely more than production capacity. **Trial offers must be gated by a human-set capacity limit.**
7. **One linear status field is not enough.** "Where is this person in the funnel", "can we email them", "what is their outreach sequence doing" and "what is their client account doing" are four different facts. I propose separate state dimensions plus one derived "relationship stage" that matches your status list in the UI (§19).
8. **Getting business emails is the real bottleneck, not finding channels.** YouTube's "business email" sits behind a CAPTCHA and is not available through the API. Expect a meaningful share of qualified creators to have no findable email. That is why "35 qualified" must be defined precisely (Q-C1). I recommend the target be **35 outreach-ready creators**: qualified, with a verified contact, and with a validated message.
9. **Proposed stack:** a TypeScript monorepo; Next.js (UI) on Vercel; a Node worker service; PostgreSQL (Supabase) as the single source of truth; a Postgres-backed job queue (Graphile Worker) so state changes and their follow-on jobs commit atomically; Google Workspace + Gmail API for outreach mailboxes; Claude for analysis and writing. Estimated cost is about $100–200/month for infrastructure and about $300–850/month for AI at full volume, depending on model mix (§33–35).
10. **Recommended build order:** build the CRM, clients and finance core first, because they're valuable on day one even with zero automation, and they force the data model to be right. Then add research and outreach in **DRY RUN → REVIEW → LIVE** stages, each with an explicit quality gate (§37 and the appendix).

---

## 1. My understanding of Veylon Media Admin

### 1.1 What I learned from the website (veylonmedia.vercel.app, inspected 2026-10-05)

| Area | What the site says |
|---|---|
| Positioning | "A creative team. Built around you." / "Make the content. We make it count." / "Be the creator." Veylon is the team around a creator's content: strategy, editing, packaging, distribution, brand partnerships. The creator brings ideas and footage. |
| Tone | Calm, confident, craft-focused, creator-first. Short declarative lines. No hype, and it makes explicit **non-guarantees** ("Do you guarantee views or brand deals? No."). Results are carefully labelled "Veylon-reported". |
| Process | 01 Research & analytics → 02 Thumbnail design → 03 Long-form edit → 04 Publish & distribute → 05 Short-form. "10+ title directions, thumbnail concepts, long-form edit, 7+ short-form moments, publishing & distribution, learn & improve." |
| Services visible | Long-form editing & motion graphics; short-form clipping (Shorts/Reels/TikTok); thumbnails; title directions & hooks; descriptions, chapters, SEO, metadata, upload optimization; scheduling & account management; YouTube/TikTok/Instagram distribution; audience & competitor research; content pillars, positioning & calendars; CTR/retention/watch-time reviews; **brand deals & sponsorships** (targeting, outreach, negotiation, campaign coordination, delivery & payment tracking). |
| Plans (monthly) | **Build Momentum** $249.99 (shown as 15% off $299.99): 30 clips, up to 4 thumbnails, packaging for 4 uploads, multiple titles, descriptions/chapters/SEO, monthly review. **Scale Faster** $399.99 (20% off $499.99), "most popular": 60 clips, 8 thumbnails, 8 uploads packaged, competitor/topic research, weekly review, priority turnaround, brand-deal outreach support, sponsorship matching. **Become Unstoppable** $599.99 (30% off $849.99): 90 clips, 12 thumbnails, 12 uploads, content calendar, weekly analytics, faster turnaround, full brand outreach & pitching, sponsorship negotiation, campaign & payment coordination. |
| Trial | "A focused one-week free trial for suitable creators. We agree the scope and case-study permissions upfront. Then you decide." "There is no automatic paid renewal." |
| Proof / portfolio | Creators named: Roasbrez/Brezplug (lifestyle; clipping, top Short 54M views, others 35M and 31M, "Veylon-reported"), Daniel Baturin (finance), Rhino (personal brand), Electrofv (gaming), Haddy (fitness). Long-form edits listed for Austin Schneider, E1Farhan, Edmond Remington, Jeremy Moser, Marshall Crews, Richard Yu, DIGITAL INCOME PROJECT. "$23K brand-deal value closed in one month" (team-reported). |
| Team | The site names **Joseph Vu** as leading creative direction. Jana, Youssef and Malek are not named on the site. |
| Intake | The "Let's talk" form (creator/channel name, subscribers, posting frequency, current team, approximate monthly budget incl. "Under $500", biggest challenge, what Veylon should handle, plan, trial interest) builds a **mailto: draft to `yussufsarhan912@gmail.com`**. It is not a real form submission. |
| Contract posture | "Billing, notice and cancellation terms are set out in your individual agreement." "Deliverables and turnaround are confirmed in your agreement before work begins." Revisions are agreed per scope. |
| Missing | No custom domain, no privacy policy page found, no team page, no published case-study write-ups beyond the portfolio cards. |

### 1.2 Conflicts between the website and this spec (I need you to pick the authority)

| # | Topic | Website says | Spec / templates say | Why it matters |
|---|---|---|---|---|
| C1 | **Free-trial scope** | Scope is *agreed per creator* upfront, "for suitable creators" | A fixed list: 2 long-form edits, 2 thumbnails, 15 clips, posting, a dedicated clipping account, titles, descriptions, SEO, research, strategy | Outreach must not promise what the site says is negotiated. The fixed list also has a real production cost. |
| C2 | **Price level** | $249.99–$599.99/month self-serve plans | Example package "Full Content System $3,000/month" | Pipeline value, weighted forecasts and lead scoring ("ability to pay") all depend on this. Are there custom/enterprise packages above the public plans? |
| C3 | **Long-form editing** | Shown in the process and portfolio, but **not listed in any plan** | Editing outreach and the Full Package template sell editing | If a creator replies "how much for editing?", the system needs a price or a rule. |
| C4 | **Brand-deal service** | A major section with commission-based terms "agreed separately" | Not mentioned in the spec | A different revenue type (commission), a different counterparty (brands) and a different pipeline. In scope for V1? |
| C5 | **Sender / contact identity** | Inbound goes to Youssef's personal Gmail | Outreach is signed "Malek, Veylon" | Replies, follow-ups and threading must all live in one system-connected mailbox. |
| C6 | **Team** | Joseph Vu (creative direction) | Jana, Youssef, Malek | Who gets user accounts and roles. |
| C7 | **Template subject "want our content team for a week? FOR FREE!"** | The site's tone is calm, with no hype | Caps + exclamation | Spam-filter risk and a tone mismatch. I recommend rewording (the spec already allows the AI to adapt). |
| C8 | **Discounts** | "15/20/30% off" against a higher list price | Not mentioned | Finance must know whether clients are billed the list or the discounted price, and whether the discount expires. |

### 1.3 What the system is

Veylon Media Admin is **an operating system with one database and many workers**, not a chatbot with tools. Concretely:

- **One relational database** is the only source of truth. Every fact (creator, channel, contact, audit, score, message, reply, deal, client, package version, deliverable, invoice, payment, task, note, reminder, agent run, AI call, error) is a row, and every change is an **event** plus an **audit entry**, written in the same transaction.
- **Agents are job types.** Each of the 22 "agents" is a named, observable, retryable job handler that reads state, does one kind of work, and writes state back through the same domain services humans use. Most are deterministic code; about 8 call an LLM for judgment or writing (§7.3).
- **A daily cycle orchestrator** runs the agents in a defined order (§11), and a **System Supervisor** verifies each step actually happened.
- **Humans are first-class actors.** Every agent action is something a human can also do, override, pause or reverse. Manual changes outrank automated ones by default.
- **Daily Insights is a report over the event log**, not a separate data source. Numbers are computed by SQL; the AI only writes the narrative around numbers it is given, and every number it writes is checked against the source.

---

## 2. Important requirements that may be missing from the spec

| # | Missing requirement | Why it matters |
|---|---|---|
| R1 | **Inbound leads** (website form, referrals, DMs, existing network) | The site already has an intake form. Inbound leads are usually the highest-converting, and they should enter the same pipeline at RESPONDED/INTERESTED with priority 2, skipping discovery. The mailto: form should be replaced by a real POST into Veylon Admin. |
| R2 | **Trial lifecycle** as its own state, between ACCEPTED and ACTIVE_CLIENT | A trial has a scope, a case-study permission agreement, deliverables, a start/end date, a cost, and a conversion decision. Without it you can't measure whether trials produce good clients (spec §65 asks for exactly this). |
| R3 | **Production capacity limit on outreach** | Outreach volume should be throttled by what the team can deliver. A good month of replies can create more trials and onboardings than editors can handle. |
| R4 | **Contracts & case-study consent** | The site says terms live in individual agreements. You need to store signed agreements, the case-study permission and usage rights per client. |
| R5 | **Contractor/editor cost tracking** | Client profitability (§41) needs editor/designer payouts per deliverable or per client. Who are the editors, and how are they paid? |
| R6 | **Asset intake** | How footage reaches Veylon (Drive, Frame.io, Dropbox links), stored per project. |
| R7 | **Minors and brand safety** | Never contact creators who appear to be under 18, or "made for kids" channels. Exclude configured sensitive niches. This should be a hard gate. |
| R8 | **Sponsorship/brand CRM** (if C4 is in scope) | Brands as organizations, deals, commission %, payment tracking. |
| R9 | **Global suppression list that survives deletion** | If someone asks to be removed *and* asks for data erasure, you still need to remember never to email them. Store a hashed address plus domain in a suppression table separate from the CRM record. |
| R10 | **Contact role** | A business email on a big channel is often a **talent manager or sponsorship agency** ("for sponsorships: x@agency.com"). Pitching editing services to a sponsorship inbox is "wrong person" by design. Each contact needs a role: CREATOR_DIRECT / TEAM / MANAGEMENT / SPONSORSHIP_ONLY. |
| R11 | **Approved claims library** | Which proof points outreach may cite ("54M-view Short for Brezplug", portfolio links) and the exact allowed wording ("Veylon-reported"). The writer can only use claims from this library. |
| R12 | **Prompt/model versioning** | Every AI output records which prompt version and model produced it. Otherwise "learning which messages work" is impossible to interpret. |
| R13 | **A golden evaluation set** | 100–200 creators hand-labelled by Malek/Jana (qualified? which service? would you send this email?) to calibrate scoring and approve LIVE mode on evidence rather than gut feel. |
| R14 | **Kill switch** | One button that stops all outbound email immediately, checked at the moment of sending. |
| R15 | **Notification channel** | Where "Needs Your Attention" pings go (email digest, Slack, WhatsApp, push). A hot reply discovered at 11:44 is worth less if seen at 18:00. |
| R16 | **Timezones** | Each team member, each client and each prospect (estimated) has a timezone. Send windows and "contact again in January" depend on them. |
| R17 | **Data retention and erasure process** | GDPR-style requests, YouTube API data-storage rules (§32), and finance record retention (usually years) all pull in different directions. |
| R18 | **Re-engagement of past clients** | PAST_CLIENT is a sales opportunity, but not a cold one. It needs its own "win-back" outreach type with different rules from cold outreach. |
| R19 | **Upsell/expansion pipeline for existing clients** | Expansion MRR (§39) needs deals that belong to existing clients ("Scale Faster → Become Unstoppable"). |
| R20 | **Import of existing data** | Current clients, packages, invoices, past outreach, and anyone already contacted. Otherwise the duplicate guard starts blind and may re-pitch people you already talked to. |

---

## 3. Features I recommend adding

1. **Evidence-backed "proof artifacts" before send.** Clip candidates with timestamps, 2–3 thumbnail concept directions, 3–5 concrete edit notes, stored on the creator record. This makes the outreach truthful and the follow-up instant.
2. **"Ask Veylon"** (spec §70). Natural-language questions over the database using **read-only, typed tools** (search, timeline, named metrics), with citations linking to the records. Planned for V1.5, once the data exists.
3. **Approval inbox with keyboard flow** for REVIEW mode. Evidence on the left, draft on the right, `A` approve / `E` edit / `R` reject-with-reason. The rejection reasons feed learning. At 35/day this needs to take under an hour.
4. **Post-send sampling audit in LIVE mode.** A random ~10% of auto-sent emails are queued for human review after the fact. Quality drift becomes visible.
5. **Capacity board.** Editor/designer capacity versus committed deliverables (clients plus trials) for the next 2–4 weeks, with a limit on how many trial offers outreach may make.
6. **Win-back and upsell playbooks** as outreach types for past and existing clients, with their own rules.
7. **Client health score.** A deterministic score from overdue deliverables, days since contact, revision rate, invoice lateness and sentiment of recent messages, so churn risk appears before the renewal date.
8. **Category allocation as a bandit.** Discovery search budget is split across (niche × channel size) segments in proportion to observed performance, with a fixed exploration share. Strategy changes beyond a set limit become recommendations for approval, never silent changes.
9. **Weekly digest** in addition to the daily one: trend lines, experiments concluded, recommendations awaiting approval.
10. **Data-quality "repair log".** Every automatic repair is reversible and listed in Daily Insights.

---

## 4. Potential problems with the current approach

| # | Problem | Recommendation |
|---|---|---|
| P1 | **"35 qualified per day" as a hard quota creates pressure to lower the bar**, which the spec forbids. | Treat 35 as a *target with alerting*, not a constraint the system satisfies by relaxing thresholds. The Supervisor reports a shortfall and its cause (quota, no contacts, niche exhaustion); it never lowers the bar on its own. |
| P2 | **Most YouTube business emails are not available programmatically.** The "View email address" button is CAPTCHA-protected and not in the API; scraping it breaches YouTube's terms. | Use emails in channel descriptions, creators' own websites/link pages, and **manual lookup tasks for HOT leads only** (a human can legitimately click the button). Optionally evaluate a licensed creator-data provider later. Expect to inspect ~150–250 channels per day for 35 outreach-ready creators. |
| P3 | **YouTube API quota.** Default is 10,000 units/day; `search.list` costs 100 units (≈100 searches/day max), while `channels/videos/playlistItems.list` cost 1 unit per call of up to 50 IDs. | Use search sparingly as a *seed*, and expand by cheap traversal (uploads playlists, featured channels, podcast guests named in descriptions). If needed, apply for a quota increase, which involves a compliance audit. |
| P4 | **Transcripts/video content of other people's videos.** The official captions API only downloads captions for videos you own. Downloading videos or captions with scraping tools breaches YouTube's terms. | Decide on a legitimate method (Q-I4). Options: (a) metadata + thumbnails + description + chapters only (fully compliant, weaker on editing/clip claims); (b) a commercial transcript provider (check its terms); (c) a model API that officially accepts public YouTube URLs (e.g. Google's Gemini supports this; verify current terms); (d) a human watches in REVIEW mode. My default: (a) + (d) for V1, evaluate (c). |
| P5 | **Editing critiques without watching the video are not credible.** Pacing and "pattern interrupts" can't be judged from a title and thumbnail. | V1: **Editing outreach requires a human to confirm** the editing observation (watch ~2 minutes). Thumbnail, clipping and packaging opportunities *can* be evidenced from data the system legitimately has. |
| P6 | **Sending volume vs. one mailbox.** 35 new emails/day + ~30 follow-ups/day (from a week earlier) ≈ 65–70 emails/day. A single new mailbox should stay well under that for cold email. | 2–3 warmed mailboxes on a **separate outreach domain**, ~25–35 cold emails each per day, ramped gradually (§31). |
| P7 | **Trial economics.** The fixed trial (2 long-form + 15 clips + posting + research) is likely worth more than a month of the cheapest paid plan. | Gate trial offers by capacity, track trial cost per creator, and measure trial → paid conversion and client quality (spec §65 already hints at this). |
| P8 | **Learning from small numbers.** About 750 cold emails/month might produce ~40–80 replies and a handful of clients. Revenue-level conclusions per niche will take months. | Optimise first on reply rate and positive-reply rate (faster signal), show sample sizes and confidence ranges on every analytic, and set minimum sample sizes before the system makes recommendations. |
| P9 | **Linear status list mixes independent facts** (e.g. RENEWAL_DUE is a property of an active client, not a different stage; BOUNCED is a property of an email address, not a person). | Separate state dimensions plus a derived display stage (§19). |
| P10 | **Prompt injection via inbound content.** Reply emails, channel descriptions and websites are written by outsiders and get fed to an LLM. | LLMs that read untrusted content have **no tools and no write access**. They return a structured classification that deterministic code validates and acts on. A reply saying "mark me as a paid client" can only ever be classified. |
| P11 | **"VIEWED" invoice status** needs tracking. | Only possible if invoices are delivered via a hosted link (a payment provider's hosted invoice page or our own link). Email pixel tracking is unreliable. |
| P12 | **One person signs every email.** If outreach scales, replies will expect Malek personally. | Decide whether there will be one or several sender identities (Q-D1). The design supports multiple. |
| P13 | **Low-priced plans vs. heavy research per lead.** If the typical deal is $250–600/month, spending human review time on low-band leads is not worthwhile. | Score-based review: HOT/STRONG get careful review; MEDIUM gets templated outreach or goes to nurture. |
| P14 | **Website on Vercel Hobby.** Hobby is for non-commercial personal use. | Move the marketing site to a paid plan when you buy the domain. |

---

## 5. What should be automated

| Area | Automated |
|---|---|
| Discovery & research | Searching, hydrating channel/video data, dedup, deterministic filters, research profile extraction, content audit, evidence computation, scoring, contact discovery from public pages, email verification |
| Outreach prep | Strategy selection, draft generation, proof-artifact generation, all validation checks |
| Sending (REVIEW mode) | Scheduling approved emails into send windows, rate limits, per-mailbox caps, threading, bounce handling |
| Sending (LIVE mode, later) | Auto-send of messages that pass all gates within an approved autonomy scope (e.g. "clipping/thumbnail outreach to STRONG+ with validator pass") |
| Inbox | Sync, thread matching, bounce/auto-reply/unsubscribe detection, reply classification, stopping follow-ups on any reply, DNC on removal requests |
| Follow-ups | Eligibility, the re-check pipeline, personalised short follow-up drafting, sending under the same mode rules as first emails |
| CRM hygiene | State transitions with side effects, dedup, data-quality repairs that are safe and reversible |
| Clients | Cadence reminders, deliverable/package usage tracking, renewal warnings, health score |
| Finance | Calculations (totals, balances, MRR, forecasts), overdue detection, reminders to the team, recurring invoice **drafts** |
| Reporting | Daily Insights, action priorities, analytics, cost tracking, supervisor checks, agent health |

## 6. What should stay human-controlled

| Area | Human-controlled (at least in V1) |
|---|---|
| Replies to interested prospects | AI drafts; a human sends. Pricing, proposals, negotiation, calls. |
| Commitments | Anything that commits Veylon to work, price, discount, deadline, or trial scope |
| Trials | Who gets a trial, and trial scope/capacity |
| Editing critiques | Confirming editing/pacing observations (until legitimate video analysis exists) |
| Finance | Issuing/sending invoices (until you approve automation), recording manual payments, refunds, credit notes, write-offs, sending payment reminders to clients |
| Client communication | All client-facing messages (AI may draft) |
| DNC lifting, reopening declined leads, deleting data | Owner/Admin only, with a reason |
| Strategy changes | Niche priorities, scoring weights, thresholds, autonomy scope: recommendations only, approved by a human |
| Safety mode | Switching DRY RUN → REVIEW → LIVE, per strategy and per mailbox |

---

## 7. Proposed system architecture

### 7.1 High-level picture

```
                         ┌───────────────────────────────────────────────┐
  Team (browser/mobile)  │  WEB APP (Next.js on Vercel)                   │
  Jana / Youssef / Malek │  Dashboard · Action Center · CRM · Clients ·   │
  ──────────────────────►│  Finance · Insights · Agents · Settings        │
                         │  Server actions → Domain services (shared pkg) │
                         └──────────────┬────────────────────────────────┘
                                        │ same domain code, same DB
                         ┌──────────────▼────────────────────────────────┐
                         │  POSTGRES (single source of truth)             │
                         │  CRM · research · outreach · sales · clients · │
                         │  finance · events · audit_log · jobs queue ·   │
                         │  settings/knowledge (versioned) · search index │
                         └──────────────▲────────────────────────────────┘
                                        │ jobs enqueued in the SAME transaction
                         ┌──────────────┴────────────────────────────────┐
                         │  WORKER SERVICE (Node, always-on)              │
                         │  Orchestrator (daily cycle DAG + cron)         │
                         │  Agent job handlers (22 logical agents)        │
                         │  Integrations: YouTube API · Gmail API ·       │
                         │  web fetch · email verifier · Claude API ·     │
                         │  payment provider webhooks                     │
                         └───────────────────────────────────────────────┘
  Webhooks in: Gmail push (Pub/Sub) · payment provider · website intake form
  Observability: Sentry · structured logs · heartbeat monitor · agent_runs table
```

### 7.2 Design rules

1. **Domain services own all writes.** `crm.transitionStage()`, `outreach.approveMessage()`, `finance.recordPayment()` and similar functions are the only way state changes, whether called by a human click or an agent. Each validates permissions, applies the state machine, writes the change, writes an event and audit row, and enqueues follow-on jobs, **all in one transaction**.
2. **Deterministic guards are centralised.** For example, `canSendCold(creatorId, contactId)` is one function, called at draft time, approval time **and again at the moment of sending**. There is also a database-level guard (a trigger rejects inserting an outbound cold message for a creator with a client account or a suppression match), so there is defense in depth.
3. **Idempotency everywhere.** Every job has an idempotency key; every outbound message has a unique `(enrollment_id, step)`; we generate the email's `Message-ID` ourselves and record it *before* calling Gmail, so a crash mid-send is reconciled by searching Sent for that ID instead of sending twice.
4. **LLM output is data, never an action.** Every LLM call returns schema-validated JSON (structured outputs), stored with model, prompt version, token counts and cost. Code decides what to do with it.
5. **Configuration is data.** Services, offers, prices, approved claims, brand voice, templates, niches, score weights, thresholds, send caps and the safety mode are versioned rows in the database, editable in Settings, never hardcoded. Website changes are applied by editing the Veylon Knowledge Base, not code.

### 7.3 The 22 agents mapped to implementation

D = deterministic code, L = LLM, H = hybrid (deterministic frame + LLM judgment).

| # | Agent | Type | Trigger | Main output |
|---|---|---|---|---|
| 1 | Discovery | D (+bandit allocation) | Nightly + top-up runs | Candidate channels (deduped) |
| 2 | Creator Research | H | Per candidate passing prefilter | Research profile (channel stats, cadence, links, products, sponsors, socials) |
| 3 | Content Audit | L (vision + text) on D-computed evidence | Per researched creator | Findings with evidence references |
| 4 | Qualification | H: deterministic formula, some components LLM-assessed | After audit | Score 0–100, band, component breakdown, explanation |
| 5 | Contact Discovery | D (+L extraction from pages) | For HOT/STRONG/MEDIUM | Contacts with source, role, confidence, verification |
| 6 | Outreach Strategist | L constrained by D rules (e.g. trial only if capacity) | Per outreach-ready creator | Chosen strategy + reasoning + alternatives rejected |
| 7 | Outreach Writer | L | After strategy | Draft + proof artifact |
| 8 | Outreach Validation | D checks + L critic (separate prompt) | After draft, again before send | Pass/fail per check, reasons |
| 9 | Email Sending | D | Send windows | Sent messages, delivery status |
| 10 | Inbox Monitoring | D | Gmail push + every 10–15 min poll | Inbound messages matched to threads |
| 11 | Reply Classification | D rules first, then L | Per inbound message | Category, confidence, extracted dates/asks |
| 12 | Follow-Up | D eligibility + L personalisation | Hourly scan | Follow-ups queued/sent/cancelled |
| 13 | CRM Manager | D | Event-driven | Consistent states, side effects |
| 14 | Sales Pipeline | D | Event-driven + daily | Deals, stages, probabilities, pipeline value |
| 15 | Client Success | D (+L drafts) | Daily | Check-in reminders, health score, renewal flags |
| 16 | Production/Deliverables | D | Daily + event-driven | Usage vs entitlements, overdue flags |
| 17 | Finance | **D only** | Daily + webhooks | Invoice states, overdue, MRR, forecasts |
| 18 | Reminder | D | Every 5–15 min | Due reminders → Action Center / notifications |
| 19 | Daily Insights | D facts + L narrative | Every morning | Stored daily report |
| 20 | Analytics | D | Nightly rollups | Metric tables, cohorts, recommendations |
| 21 | Data Quality | D rules | Morning + evening | Issues, safe repairs, escalations |
| 22 | System Supervisor | D | Throughout the day + end of cycle | Cycle verification, alerts |

The Agents screen reads from `agent_runs` / `jobs` to show each agent's state, last success, failures, retries, queue depth, volume and cost.

---

## 8. Frontend recommendation

**Next.js (App Router) + React + TypeScript + Tailwind + shadcn/ui**, deployed on Vercel (you already use Vercel).

- **Tables:** TanStack Table (leads, pipeline, invoices, with saved views and filters). **Data fetching:** React Server Components for reads, server actions for mutations, all validated with zod.
- **Global search:** a `⌘K` command palette (cmdk) over the unified search index (§10.4). Typing "John" shows creators, clients, emails, notes, invoices and projects together.
- **Charts:** Recharts (or visx) following one consistent palette. **Forms:** react-hook-form + zod, with the same schemas as the backend.
- **Live updates:** low volume, so polling or Supabase Realtime on the Action Center and Inbox is enough.
- **Layout:** desktop-first for operators. The Action Center, Inbox and client quick-view must work well on a phone, because hot replies arrive when people aren't at a desk.
- **Navigation (from spec §52, grouped):** *Today* (Dashboard, Daily Insights, Action Center) · *Acquisition* (Leads, Pipeline, Outreach/Approvals, Inbox, Follow-Ups) · *Clients* (Clients, Projects, Deliverables, Tasks, Calendar) · *Finance* (Invoices, Payments, Revenue) · *Intelligence* (Analytics, Recommendations) · *System* (Agents, System Health, Settings, Knowledge Base, Audit Log).

## 9. Backend recommendation

**TypeScript end-to-end (Node 22 LTS) in one monorepo**, so the UI, API and workers share the same domain code and types.

```
veylon-media-admin/
  apps/web        Next.js UI + server actions + webhook routes
  apps/worker     job runner, orchestrator, cron, integrations
  packages/db     schema (Drizzle ORM), migrations, seed
  packages/core   domain services: state machines, guards, finance math (pure, heavily unit-tested)
  packages/ai     prompts (versioned), output schemas, LLM client, cost accounting, eval harness
  packages/integrations  youtube, gmail, verifier, payments, web-fetch
  packages/ui     shared components
```

- **Why not Python?** Nothing here needs Python's data/ML ecosystem. One language across UI and workers halves the maintenance cost for a small team.
- **ORM:** Drizzle (SQL-first, typed, plain SQL migrations you can read and review).
- **Money math:** integer minor units (cents) with explicit currency, never floats; a small tested `Money` module.
- **LLM access:** the official Anthropic SDK with structured outputs and the Batch API for overnight work (§35).

## 10. Database recommendation

**PostgreSQL** (managed: Supabase, or Neon/RDS). It is relational with strong constraints, has JSONB for AI outputs, full-text and trigram search built in, pgvector for semantic search later, and it can also host the job queue.

### 10.1 Core tables (abridged)

**Identity & CRM**: `users`, `roles`, `user_roles` · `creators` (the person or brand identity) · `channels` (platform, external_id **UNIQUE**, normalized_url **UNIQUE**) · `contacts` (type, normalized value **UNIQUE per type**, role, source_url, confidence, verification_status, found_at) · `organizations` · `notes` · `tasks` · `reminders` · `attachments` · `tags`

**Research**: `discovery_runs`, `discovery_queries` · `channel_snapshots` (stats over time) · `videos`, `video_snapshots` · `research_profiles` (versioned) · `audits` (versioned; model, prompt_version) · `opportunities` (primary/secondary service, observation, evidence[], why_veylon, human_status) · `qualification_scores` (score, band, components, explanation, config_version, actor)

**Outreach**: `veylon_knowledge` (services, offers, approved claims, voice rules; versioned) · `strategies` and `templates` (versioned) · `campaigns` · `enrollments` (one outreach sequence for one contact) · `outbound_messages` (draft → approved → scheduled → sending → sent / failed; model, prompt_version, human-edit diff) · `validation_results` · `mailboxes` (caps, health, warm-up stage) · `suppression_list` (hashed email + domain, reason, source; survives record deletion) · `email_threads`, `inbound_messages`, `reply_classifications`

**Sales**: `deals` (stage, probability, expected monthly/one-time value, currency, lost_reason, revisit_at; a creator can have several over time) · `meetings` · `proposals`

**Clients & delivery**: `client_accounts` · `client_contacts` · `client_preferences` · `communication_cadences`, `client_touchpoints` · `package_catalog` (versioned offers) · `subscriptions` + `subscription_versions` (terms, price, billing cycle, effective_from/to; **old versions never overwritten**) · `entitlements` (e.g. 20 Shorts per billing period) · `projects` · `deliverables` · `trials` · `agreements` (contracts, case-study consent)

**Finance**: `billing_entities` · `tax_rates` · `invoice_series` · `invoices`, `invoice_lines` · `credit_notes` · `payments`, `payment_allocations` (one payment can settle several invoices, and vice versa) · `refunds` · `expenses` (optionally linked to client/project) · `contractor_costs` · `fx_rates` · `mrr_movements` (monthly)

**Operations**: `events` · `audit_log` · `jobs` (queue) · `agent_runs`, `agent_run_steps` · `llm_calls` (tokens, cost, latency, purpose, entity) · `api_usage` (YouTube units, verifier credits) · `daily_cycles` · `daily_reports` (immutable versions) · `dq_issues` · `recommendations` · `settings` (versioned)

### 10.2 Conventions
- IDs: ULIDs (sortable, safe to expose). Timestamps: `timestamptz` in UTC. Business dates (invoice due date, renewal date) are `date` values plus an explicit timezone where relevant.
- Money: `amount_minor bigint` + `currency char(3)`; reporting conversions store the FX rate used.
- Soft-delete only for CRM records; financial documents are **never deleted**, only cancelled or credited.
- Every table carries `created_by_actor`, `updated_by_actor` (human user id, agent name, or system).

### 10.3 Events and audit
- `events`: `(id, occurred_at, actor_type, actor_id, entity_type, entity_id, type, payload, correlation_id, causation_id, idempotency_key UNIQUE)`. This one table powers the **CRM timeline**, the **event feed**, **Daily Insights** and analytics.
- `audit_log`: field-level `(who, what entity, field, old, new, at, source, reason)` for major changes, as listed in spec §61.

### 10.4 Search
A `search_documents` table (entity type, id, title, body, `tsvector`, trigram index) is kept in sync by the domain services. It covers creators, channels, contacts, notes, messages, invoices, projects and packages. Semantic search (pgvector) is a V2 addition for "what did Creator X tell us six months ago"-style questions.

## 11. Workflow / orchestration

**One orchestrator, defined as a DAG of steps per day**, recorded in `daily_cycles` and `daily_cycle_steps`. Each step is a job; downstream steps start when upstream ones succeed (or are marked "skipped with reason"). The Supervisor reads this table.

Proposed daily cycle (times in Veylon's timezone, all configurable):

| Time | Step | Spec items |
|---|---|---|
| 00:30–05:30 | Discovery → Research → Audit → Qualification → Contact discovery → Strategy → Draft → Validation (via the overnight **Batch API**, half price) | 11–19 |
| 06:00 | Inbox full sync (push sync also runs all day) → reply processing → stop inappropriate follow-ups | 1–3 |
| 06:15 | Client checks: cadences, package usage, deliverables, renewals | 5–7, 9 |
| 06:20 | Finance checks: invoices due/overdue, payment reconciliation | 8 |
| 06:30 | Tasks and reminders due today | 10 |
| 06:35 | Data Quality pass #1 | 22 |
| 06:45 | Daily Insights for **yesterday** + today's action priorities | 24–26 |
| 07:00 | Approval queue ready (REVIEW mode) / send scheduling (LIVE) | 20 |
| Throughout the day | Sends in recipient-local business windows; follow-ups re-checked just before each send; inbox push; reminders | 4, 20, 21 |
| 18:00 | Discovery top-up if below target; analytics rollups; Data Quality pass #2; Supervisor end-of-day verification | 22–23, 26 |

Why discovery runs **overnight**: in REVIEW mode, humans approve drafts in the morning and sends go out in recipients' business hours. Running overnight also allows the Batch API discount.

**Why not Temporal?** It is excellent for durable workflows but adds a cluster (or a paid cloud tier) and concepts the team must operate. At hundreds of jobs per day, a Postgres-backed queue plus a DAG table gives the same reliability. The domain-service boundary keeps a later migration possible.

## 12. Queue architecture

**Graphile Worker** (a Postgres-backed job queue; pg-boss is an equivalent alternative).

- **Transactional enqueue:** a stage change and the jobs it triggers commit together or not at all. This prevents bugs like "client marked ACTIVE, but the job to cancel follow-ups was never queued".
- **Named queues with concurrency limits:** `youtube` (respects the quota budget), `llm` (respects rate limits and the cost budget), `email-send:<mailbox>` (serial per mailbox, with jittered spacing), `inbox`, `finance`, `default`.
- **Retries** with exponential backoff and a per-job maximum. After that, jobs go to a **dead-letter state** shown on the Agents screen with a "retry" button.
- **Job keys** for idempotency and dedup (e.g. `followup:<enrollment_id>:1` can only exist once).
- **Cron:** recurring cron schedules (daily cycle kick-off, hourly follow-up scan, 10-minute inbox poll fallback, reminder ticks).
- **Rate limiting:** token buckets stored in Postgres per external API and per mailbox.
- **Budgets:** an LLM daily spend ceiling and a YouTube unit ceiling. Reaching one pauses that queue and raises an alert. It never silently degrades quality.

## 13. YouTube research approach

1. **Seeding (expensive, ~100 units per search):** about 40–60 searches/day across the configured niche keyword sets, with filters (recent `publishedAfter`, `relevanceLanguage`, `regionCode`, video duration). Each query returns up to 50 results. Query performance (new qualified channels per 100 units) is tracked, so poor queries are retired.
2. **Expansion (cheap):** featured channels (`channelSections`), guests and collaborators named in descriptions of qualified channels' videos, and inbound/referral sources. A licensed creator database can be added later if contact coverage is the bottleneck.
3. **Hydration (≈1 unit per call of up to 50 IDs):** `channels.list` (stats, country, description, uploads playlist), `playlistItems.list` (latest ~50 uploads), `videos.list` (duration, views, likes, comments, tags, publish dates).
4. **Derived metrics (code, not LLM):** upload cadence (30/90 days), last upload date, median views of recent long-form, views/subscriber ratio, outliers (videos at 3× the channel median, which shows what works), Shorts estimate (duration ≤ 180 s plus heuristics), long-form/Shorts mix, growth from successive snapshots.
5. **Deterministic prefilter before any LLM spend:** subscriber/view bands, active in the last N days, language, country allowlist, "made for kids" excluded, excluded niches, already in database (dedup), already a client or suppressed.
6. **Compliance:** follow the YouTube API Services Terms and Developer Policies. They limit how long API data may be stored without refreshing (currently 30 days for most data). The design refreshes stats for active records and keeps only our own derived analysis for archived ones. **Verify this against the current policy during Phase 2.**

## 14. Content-analysis approach

**Evidence first, judgment second.**

1. **Evidence pack (code):** last 10–15 uploads with titles, durations, view counts relative to the channel median, publish times, descriptions (chapters present? links? SEO?), thumbnail images, Shorts counts per period, cross-platform links found.
2. **Thumbnail/packaging audit (LLM vision):** thumbnails compared as a set, plus the channel's own top performers versus underperformers (consistency, readability at mobile size, face/emotion, text load, title–thumbnail redundancy).
3. **Clipping opportunity:** computed facts ("2 Shorts published during the period of the last 9 long-form videos; long-form average 52 min") plus, **if a legitimate transcript source is approved**, timestamped clip candidates.
4. **Editing opportunity:** flagged as *hypothesis* only. It needs human confirmation in V1 (P5).
5. **Output schema per finding:** `{dimension, observation, evidence:[{type, ref (video id / timestamp / URL), detail}], severity, confidence, veylon_service}`, plus `strengths[]` and `do_not_claim[]`.
6. **Evidence verifier (code):** every cited video ID must exist in the evidence pack, and every number quoted must match a value computed by code. Findings that fail are dropped, not "fixed".
7. **Proof artifact** for the chosen opportunity (clip list / thumbnail directions / edit notes), stored and ready to send.

## 15. Contact-discovery approach

Sources, in order:
1. The channel description (regex extraction of emails).
2. Links in the description and on the creator's own website: contact, about, business and link-in-bio pages. Fetch politely, respect `robots.txt`, extract with code plus a small LLM step for messy pages.
3. **Manual lookup tasks** for HOT leads with no email found (YouTube's business email button, Instagram bio). A person does this legitimately, and the result is recorded with its source.
4. (Optional, later) A licensed creator-data provider.

For every contact store: value, type, **role** (creator direct / team / management / sponsorship-only), source URL, date found, confidence, verification status (MX check plus a third-party verifier), last verified.

**Never** guess addresses (`firstname@domain`), never scrape logged-in platforms, and never use a "sponsorship-only" address for service outreach unless a human approves it.

## 16. Email provider recommendation

**Outreach: Google Workspace mailboxes on a separate outreach domain, sent through the Gmail API.**
- Real 1:1 mailboxes: replies land in a normal inbox the team can also open, threads are native, and messages look like a person wrote them (because a person or a supervised system did).
- Using an *Internal* OAuth app inside your own Workspace avoids Google's external-app verification for the restricted Gmail scopes.
- 2–3 mailboxes (e.g. `malek@` on `getveylon.com` / `veylonteam.com`, whichever you choose) with caps, warm-up and health tracking.
- Alternatives: Microsoft 365 (equivalent via Graph API), or a cold-email platform (Instantly/Smartlead) for built-in warm-up and rotation. The cost of the latter is a second source of truth for threads, so I recommend it only if warm-up proves difficult.

**Transactional email (invoices, payment reminders, system notifications): Postmark or Resend** from the **main** domain. Note that these providers' acceptable-use policies generally prohibit cold outreach, so the two streams must stay separate.

## 17. Inbox-sync architecture

- **Push:** Gmail `users.watch` → Google Cloud Pub/Sub → our webhook → enqueue `inbox.sync(mailbox, historyId)`. **Fallback:** a poll every 10–15 minutes using `history.list` from the last stored `historyId`. A full re-scan runs if history expires.
- **Matching, in order:** Gmail `threadId` of a message we sent → `In-Reply-To`/`References` headers containing our own `Message-ID`s → sender address matches a known contact → sender domain matches a known creator domain → unmatched messages go to a **triage queue** (never dropped).
- **Pre-classification (deterministic):** bounces (DSN parsing → mark the address BOUNCED and stop that contact), auto-replies (`Auto-Submitted`, out-of-office patterns → pause, don't stop), unsubscribe/removal phrases (high recall → suppress immediately; a human can review ambiguous cases).
- **Any genuine human reply stops all scheduled follow-ups for that creator, immediately**, whatever its classification. Classification decides what happens next, not whether we stop.
- **LLM classification** into the spec §22 categories, multi-label, with confidence and extracted fields ("contact me in January" → revisit date; "what are your prices?" → PRICING_REQUESTED). Low confidence goes to human triage.
- Sent mail done by humans directly in Gmail (outside the app) is also synced, so the timeline is complete.

## 18. Follow-up implementation

1. When an initial email is sent: `followup_eligible_at = sent_at + 7 days`.
2. An hourly job finds eligible enrollments and schedules each into the **next send window in the recipient's local business hours** (weekend skipping configurable).
3. **At execution time** the Follow-Up Agent runs the full guard, in this order: **fresh inbox sync** of that mailbox → check all known addresses and domains of the creator for any inbound message since the first send → manual CRM stage (any human-set stage beyond WAITING cancels) → suppression/DNC → client account exists → another active enrollment → global/mailbox pause → safety mode. If any check fails, it cancels with a recorded reason.
4. The follow-up is sent **as a reply in the same thread** (`In-Reply-To`/`References`, "Re:" subject), short, personalised to the original opportunity, and validated like a first email.
5. **Maximum follow-ups is configurable**; the default is 1, as in the spec. After that the enrollment ends as `COMPLETED_NO_REPLY` and the creator moves to nurture with a revisit date (e.g. 90 days), unless configured otherwise.

## 19. CRM state model

### 19.1 Separate dimensions (the key design decision)

| Dimension | Lives on | Values (editable list) | Notes |
|---|---|---|---|
| **Relationship stage** (what the UI shows; your list from §25) | creator | DISCOVERED … PAST_CLIENT, ARCHIVED | Mostly *derived* from the dimensions below, but humans can set it directly and side effects follow. |
| **Research state** | creator | DISCOVERED, RESEARCHING, AUDITED, QUALIFIED, REJECTED, NURTURE | Owned by research agents. |
| **Contactability** (sticky, outranks everything) | creator + contact | OK, DO_NOT_CONTACT, UNSUBSCRIBED, BOUNCED (per address), WRONG_PERSON (per address), LEGAL_HOLD | Only Owner/Admin can lift DNC, and a reason is required. |
| **Enrollment state** | enrollment | SCHEDULED, SENT, WAITING, FOLLOW_UP_DUE, FOLLOW_UP_SENT, COMPLETED_NO_REPLY, STOPPED(reason) | One per outreach sequence. |
| **Deal stage** | deal | RESPONDED, INTERESTED, PORTFOLIO_REQUESTED, PRICING_REQUESTED, CALL_REQUESTED, MEETING_SCHEDULED, PROPOSAL_SENT, NEGOTIATING, WON, LOST(reason), MAYBE_LATER(revisit_at) | A creator can have several deals over time (first sale, upsell, win-back). |
| **Account state** | client account | TRIAL, ONBOARDING, ACTIVE, PAUSED, ENDED | RENEWAL_DUE is a **flag** derived from dates, not a state. |

### 19.2 Derived eligibility (never stored as a hand-edited flag)
`coldOutreachEligible = contactability OK ∧ no client account in {TRIAL, ONBOARDING, ACTIVE, PAUSED} ∧ no open deal ∧ no inbound reply in the last N days ∧ no active enrollment ∧ not contacted in the last cool-off period ∧ research state QUALIFIED`. Past clients are excluded from *cold* outreach and handled by the win-back playbook.

### 19.3 Manual overrides and precedence
- Humans may move any record to any stage. Some moves require a reason (e.g. reopening a DECLINED lead).
- Every change records `actor_type` (HUMAN / AGENT / SYSTEM). **Agents never override a more recent human change** with an automated one, unless the transition is on an allowlist (e.g. a new inbound reply can move a human-set WAITING to RESPONDED). Agents never touch DNC or client stages.

### 19.4 Side effects (examples)
| Transition | Automatic side effects |
|---|---|
| → ACCEPTED / ONBOARDING / ACTIVE_CLIENT (any path, including manual) | Stop all enrollments; cancel scheduled follow-ups; remove from outreach queues; mark the open deal WON; create the client account if missing; create onboarding tasks; event "converted"; sales history preserved |
| → DECLINED with "not now / try in January" | Deal → MAYBE_LATER with `revisit_at`; reminder created |
| → DECLINED "not interested" | Stop; cool-off (configurable, e.g. 12 months) before any new outreach, and then only with human approval |
| "Remove me" / unsubscribe | DNC + suppression list immediately; all queued messages cancelled; human-visible confirmation |
| Bounce | Address marked BOUNCED; enrollment stopped; alternate contact used only after human approval |
| WRONG_PERSON | Address marked; if they named the right person, a task is created to add that contact |

## 20. Client-management architecture

- **Client account** = the creator identity plus commercial relationship: business details, contacts (with preferred channel and timezone), assigned account manager, preferences/notes, promises made, special requirements, assets/links, team members, health score.
- **Cadences** are rules per client: weekly check-in, monthly strategy review, renewal conversation N days before renewal. A `client_touchpoints` log (manual entries plus synced emails) feeds the "not contacted in 8 days" reminders.
- **Health score (deterministic):** days since last touchpoint versus cadence, overdue deliverables, revision rate, late invoices, and recent sentiment (LLM-classified from client emails, only as an input). Shown as Healthy / Watch / At-risk with reasons.
- **Relationship timeline:** the same event log as the prospect timeline, so sales history and client history form one chronology.

## 21. Project / deliverable architecture

- **Subscription → billing periods → entitlements** (e.g. 20 Shorts, 4 long-form, 4 thumbnails per period). **Projects** group work (e.g. "October content", "Trial week"). **Deliverables** carry type, client, project, period, owner, deadline, status (NOT_STARTED → IN_PROGRESS → IN_REVIEW → CLIENT_REVIEW → REVISION_REQUESTED → APPROVED → DELIVERED), revision count, links and completion date.
- **Usage = deliverables DELIVERED in the period** against entitlements. The Production Agent projects forward: "20 Shorts owed, 11 delivered, 6 days until renewal → at current pace, 6 will be missing" → an Action Center item at priority 1 (client emergency) when the risk is real.
- **Carry-over rules** for undelivered units (expire, roll over, credit) are configurable per package. **You need to define these** (Q-B6).

## 22. Invoice / payment architecture

- **Veylon Admin is the invoice of record**; payment providers are payment rails. Invoices have structured lines (quantity, rate, discount, tax), totals computed by tested code, and immutable numbering assigned **at issue time** (drafts have no number) from a gapless per-entity series (e.g. `VMA-2026-0001`), using a locked counter row.
- **Issued invoices are immutable.** Corrections are made by credit note plus a new invoice; cancellation keeps the number. PDFs are rendered from HTML (Playwright or React-PDF), stored in versioned object storage, and attached to the record.
- **Statuses:** DRAFT → READY → SENT → (VIEWED, if a hosted link is used) → PARTIALLY_PAID → PAID; side branches OVERDUE (derived from due date and balance), CANCELLED, REFUNDED.
- **Payments:** stored per spec §35 (fees, net, reference, method), **allocated** to one or more invoices. Provider webhooks (Stripe/PayPal/Wise, once chosen) create payments automatically and idempotently (keyed by provider transaction ID). Bank transfers are recorded manually, or imported from a statement later.
- **Recurring billing:** the Finance Agent creates **draft** renewal invoices N days ahead for human approval (auto-send only if you enable it).
- **Reminders:** due-soon, due-today, overdue, missing deposit and failed recurring payment create Action Center items with a polite **draft**. Nothing is sent to the client automatically unless you define rules (Q-G10, G11).

## 23. Revenue architecture

Definitions are fixed in code and shown in the UI so nobody has to wonder what a number means:

| Metric | Definition |
|---|---|
| Invoiced | Sum of issued invoice totals by **issue date** (excluding cancelled; credit notes subtract) |
| Collected | Payments received by **payment date**, net of refunds (gross and net of fees both available) |
| Outstanding | Balance on issued, unpaid invoices |
| Overdue | Outstanding where the due date has passed |
| MRR | Sum of active recurring subscriptions, normalised to monthly (quarterly ÷ 3, etc.). **Excludes one-time projects and $0 trials.** |
| MRR movements (monthly) | New, Expansion, Contraction, Churned, Reactivation, Net change, computed from subscription version history |
| Forecast | Three separate buckets, **never mixed**: **Confirmed** (issued invoices plus contracted recurring periods), **Expected** (renewals likely per history), **Pipeline** (deal value × stage probability) |
| Pipeline value | Total open deal value; weighted value = value × probability. Default probabilities (RESPONDED 5%, INTERESTED 15%, CALL 30%, PROPOSAL 45%, NEGOTIATING 60%) are editable and later calibrated from actual outcomes. |
| Client profitability | Revenue − direct costs (editor/designer payouts, attributable tools) = gross profit, margin % |
| LTV | Total collected to date, active months, average monthly value; **estimated** LTV only once churn data covers enough clients (shown with a warning otherwise) |

Multi-currency: amounts are kept in their original currency; reports convert to a base currency using the stored daily rate for the transaction date.

## 24. Analytics architecture

- Facts come from `events` plus the domain tables. Nightly jobs build **rollup tables** (daily metrics by segment) and **cohorts** keyed by *send week* (replies, meetings, clients and revenue all attributed back to the send cohort).
- **Attribution:** each deal and client keeps a link to the outreach that started it (strategy, template family, custom-or-template, subject, niche, size band, country, mailbox, prompt version). Inbound and referral sources are tagged separately.
- **Every rate is shown with its sample size and a confidence range**, and the UI greys out conclusions below a minimum sample.
- **Experiments:** subject or opening variants can be randomly assigned with a holdout, so "custom beats template" is measured rather than guessed.
- **Recommendations** (spec §65) are rows: `{claim, evidence, sample size, effect size, proposed change}` with Approve/Dismiss. Approval creates a versioned settings change. Nothing changes silently.

## 25. Daily Insights architecture

1. **Facts (SQL only):** at 06:45 the agent computes a `facts.json` for the previous day and comparison periods (counts, money, rates, lists of notable entities, issues, supervisor results).
2. **Narrative (LLM):** the executive summary and highlights are written **only from `facts.json`**.
3. **Number validation (code):** every number or amount in the narrative must appear in `facts.json`. If not, the narrative is regenerated, or the summary falls back to a deterministic template.
4. **Storage:** `daily_reports` keeps the facts, narrative and version immutably. Regeneration creates a new version, and history views (Today, Yesterday, 7d, 30d, Quarter, Custom) compare snapshots (e.g. "Response rate 8.2% → 11.5%").
5. **Sections** follow spec §46–49: executive summary, everything that happened (drill-down links into filtered lists), event feed, finance block, Action Required Today (ranked, §50), and system health.
6. **Delivery:** in-app, plus an optional email/Slack/WhatsApp digest (Q-F4).

### 25.1 Action Center ranking (spec §49–50)
Items are generated by rules (each with a dedupe key, so the same issue never appears twice) and ranked by **priority class** (1 client emergency … 8 operational warning, as in your list), then **urgency** (overdue > due today > due soon), then **value** (client MRR or deal value). Each item has an owner, a suggested next action, an optional AI draft, and Snooze/Done/Assign actions. Done items record who resolved them and how.

---

## 26. Authentication & permissions

- **Sign-in:** Google sign-in restricted to Veylon's Workspace domain (once it exists), with mandatory 2-step verification enforced in Workspace. Implemented with Supabase Auth (or Auth.js). No shared accounts.
- **Roles** (from spec §63) plus record-level **assignment** (lead, client, task, project, deliverable). Enforcement happens in the domain services, with Postgres row-level security as a second layer on finance tables.

| Capability | OWNER | ADMIN | SALES | ACCOUNT_MGR | FINANCE | EDITOR | RESEARCHER | VIEWER |
|---|---|---|---|---|---|---|---|---|
| Leads, research, scores | ✎ | ✎ | ✎ | 👁 | — | — | ✎ | 👁 |
| Approve/send outreach | ✓ | ✓ | ✓ | — | — | — | — | — |
| Change safety mode / autonomy | ✓ | — | — | — | — | — | — | — |
| Lift DNC, delete records | ✓ | ✓ | — | — | — | — | — | — |
| Clients & packages | ✎ | ✎ | 👁 | ✎ (assigned) | 👁 | 👁 (assigned) | — | 👁 |
| Deliverables | ✎ | ✎ | 👁 | ✎ | — | ✎ (assigned) | — | 👁 |
| Prices, invoices, payments | ✎ | ✎ | 👁 (prices) | 👁 | ✎ | — | — | — |
| Settings, knowledge base | ✎ | ✎ | — | — | — | — | — | — |

(✎ edit, 👁 view, ✓ allowed, — none. Final matrix to be confirmed, Q-F2.)

## 27. Hosting recommendation

| Component | Recommendation | Why |
|---|---|---|
| Web app | Vercel Pro | You already use Vercel; zero-ops deploys and preview environments |
| Worker | Railway or Render (always-on container) | Long-running jobs, Gmail push handling, cron. Serverless time limits don't fit. |
| Database + auth + file storage | Supabase Pro (region near the team, or EU if GDPR applies) | Managed Postgres with daily backups, auth, storage for invoice PDFs and agreements |
| Backups off-site | Cloudflare R2 or Backblaze B2 | Independent copy (§29) |
| Errors / logs / uptime | Sentry · Better Stack (or Axiom) · heartbeat monitor | §28 |

Three environments: **local**, **staging** (seeded with fake data, DRY RUN forced on, so it can never send real email) and **production**.

## 28. Monitoring & logging

- **Errors:** Sentry in web and worker, with release tracking.
- **Logs:** structured JSON logs (pino) with `correlation_id` (daily cycle / job / request), shipped to Better Stack or Axiom. Never log email bodies or tokens at info level.
- **Business monitoring lives in the app:** the Agents screen (runs, failures, retries, queue depth, last success, throughput, cost) and the System Health page (mailbox health, bounce/complaint rates, quota usage, LLM spend vs budget, backup status).
- **Dead-man's switch:** the worker pings an external heartbeat monitor at the end of each critical step. If the morning cycle doesn't report by 07:30, someone is alerted **outside** the app (because the app may be what's broken).
- **Alert thresholds:** bounce rate > 3% per mailbox per day → auto-pause that mailbox; any critical agent failed twice → alert; LLM spend > 80% of daily budget → alert; inbox not synced for 60 minutes → alert.

## 29. Backup strategy

- **Managed daily backups** (Supabase Pro) plus **point-in-time recovery** (a paid add-on). I recommend PITR before invoices go live, since financial records are the data you can least afford to lose.
- **Nightly encrypted `pg_dump`** to R2/B2 in a separate account: 30 dailies, 12 monthlies, 7 yearlies (finance retention).
- **Object storage** (invoices, agreements) with versioning and no hard delete.
- **Quarterly restore drill** into staging, verified by a script that checks row counts and recomputes invoice totals and balances.
- **Config/knowledge base** is versioned in the database, and exported to the repo weekly as an extra safety net.

## 30. Security concerns

1. **Prompt injection** from replies, channel descriptions and websites (P10). LLMs reading untrusted text have no tools and no write access, outputs are schema-validated, and system prompts treat that content as data.
2. **OAuth tokens** (Gmail, payment providers) encrypted at rest with an app-level key held in the platform secret manager, with least-privilege scopes, rotated on staff departure.
3. **Secrets** live only in Vercel/Railway/Supabase secret stores; never in the repo, never in logs, and never sent to the LLM.
4. **Inbound email rendering:** HTML sanitised and remote images blocked by default in the Inbox UI.
5. **RBAC enforced server-side**; finance fields hidden from roles without access; every export logged.
6. **Audit log is append-only** (no update/delete grants for the app role).
7. **Webhooks verified** (Pub/Sub tokens, payment provider signatures), with replay protection via idempotency keys.
8. **Personal data minimisation:** store only what's useful for outreach and service delivery; no scraping of private profiles.
9. **Account security:** Workspace 2-step verification, session timeouts, and immediate offboarding of departing staff (revoke sessions and mailbox access).
10. **Dependency hygiene:** lockfiles, Dependabot/Renovate, CI checks.

## 31. Email deliverability concerns

| Topic | Plan |
|---|---|
| Domains | Never cold-email from the main brand domain. Use 1–2 lookalike outreach domains (e.g. `getveylon.com`) that redirect to the main site. |
| Authentication | SPF, DKIM and DMARC on every sending domain (DMARC starting at `p=none` with reports, then tightened); custom tracking domain not needed (see below) |
| Warm-up | 2–4 weeks of low, genuine volume before cold sends. Start at ~5–10 cold/day/mailbox and add ~5/day per week, up to a ceiling of ~25–35/mailbox/day. |
| Content | Plain text, no images, **no links in the first email** (portfolio link offered on reply), no attachments, short. Avoid hype markers ("FOR FREE!", all caps). Every message unique and genuinely personalised, which is your strategy anyway. |
| Tracking | **No open-tracking pixels.** They hurt deliverability, and Apple Mail Privacy Protection makes opens unreliable. Measure replies instead. |
| List quality | Verify every address before sending; never send to unverified or catch-all addresses without human approval; keep bounces < 2%. |
| Volume shape | Randomised spacing, recipient-local business hours, per-mailbox daily caps, weekday-only if you prefer. |
| Complaints | Keep the spam complaint rate as close to zero as possible. Google's sender guidelines require < 0.3%, and the bulk-sender rules (one-click unsubscribe etc.) apply from 5,000/day to Gmail users, far above your volume, but the opt-out line still matters (§32). |
| Health monitoring | Google Postmaster Tools on each domain; automatic pause on bounce spikes; weekly placement spot-checks. |
| Reply handling | Fast human replies to interested prospects. Engaged threads also improve sender reputation. |

## 32. Legal / compliance concerns

**This is not legal advice. I recommend a short review by a lawyer in Veylon's jurisdiction before LIVE mode.** Key areas:

1. **Where Veylon is established and where recipients are** decide which rules apply (Q-H1, Q-C2).
   - **US (CAN-SPAM):** accurate headers, non-deceptive subject, a **physical postal address** in commercial emails, a working opt-out honoured within 10 business days. Cold B2B email is otherwise allowed.
   - **EU/EEA (GDPR + national e-privacy rules):** legitimate-interest assessment documented; **Art. 14 notice** (tell people where you got their data and how to object; a one-line privacy link in the email is the usual approach); data-subject rights. Some countries (e.g. Germany) are much stricter on unsolicited B2B email.
   - **UK (UK GDPR + PECR):** sole traders count as "individual subscribers", for whom unsolicited marketing email generally needs prior consent. Many UK creators are sole traders, so UK targeting needs a policy decision.
   - **Canada (CASL):** implied consent can exist when an address is conspicuously published, the message relates to the person's business role, and they haven't said they don't want unsolicited messages. Otherwise, consent is needed.
   - **Australia (Spam Act):** similar conspicuous-publication inferred consent, plus identification and unsubscribe requirements.
   → The system supports a **per-country rules table** (allowed / allowed with conditions / blocked) that the sender guard enforces.
2. **Privacy policy:** the website currently has none. You need one before outreach, covering prospect data.
3. **YouTube API terms:** data storage/refresh limits, no downloading of videos/captions outside permitted features (§13, P4).
4. **Platform terms:** no scraping of Instagram/TikTok/LinkedIn behind logins or against their terms.
5. **Minors:** do not contact creators who appear to be under 18; exclude "made for kids" channels.
6. **Truthfulness:** claims about results must be accurate and labelled as the website does ("Veylon-reported"). Never imply work done that wasn't.
7. **Trial and case-study agreements:** written consent for documenting a creator's content and results, including usage rights and duration.
8. **Finance:** invoice legal requirements, VAT/sales tax, and record retention (often 5–10 years) depend on jurisdiction (Q-G1–G4). Erasure requests don't override legal retention of financial records.
9. **Data retention policy:** e.g. non-responding prospects anonymised after 24 months, suppression hashes kept indefinitely, finance records kept per law.

## 33. Expected infrastructure cost (monthly, USD, approximate; verify at purchase)

| Item | Estimate |
|---|---|
| Vercel Pro (1 seat) | ~$20 |
| Supabase Pro | ~$25 (+ PITR add-on when finance goes live) |
| Worker hosting (Railway/Render) | ~$7–25 |
| Sentry / logs / heartbeat | $0–50 (free tiers likely sufficient at first) |
| Off-site backup storage | < $5 |
| Google Workspace: 2–3 outreach mailboxes (+ team mailboxes you'd want anyway) | ~$7–9 per mailbox → ~$20–30 |
| Domains (main + 1–2 outreach) | ~$3 (≈$30–40/yr) |
| Email verification (~1,000–1,500 checks/month) | ~$5–15 |
| Transactional email (Postmark/Resend) | $0–15 |
| Optional warm-up tool | $0–50 |
| **Total** | **≈ $90–200/month**, not counting PITR |

## 34. Expected API cost (non-AI)

| API | Cost |
|---|---|
| YouTube Data API v3 | **$0** within quota (10,000 units/day default). The plan uses ~5,000–8,000/day. |
| Gmail API / Pub/Sub | ~$0 at this volume |
| Payment providers | Per-transaction fees (vary by provider/country; e.g. card processing is typically ~3% + fixed fee). These hit revenue, not infrastructure. |
| Transcript source (if approved) | $0–50/month depending on option |
| Licensed creator database (optional, later) | ~$150–1,000+/month; only if contact coverage is the bottleneck |

## 35. Expected AI cost

Assumptions (per day, 30 days/month): ~100 channels triaged by LLM after the free deterministic prefilter, ~55 deep audits (12 thumbnails ≈ 15k image tokens + metadata/transcript excerpts ≈ 35k input tokens each), ~40 strategy+drafts, ~40 validations, ~30 follow-ups, ~15 reply classifications + drafts, client drafts, Daily Insights, and ~20 "Ask Veylon" questions. Output estimates include reasoning tokens. Current list prices per million tokens (input/output): **Opus 5.5 $4/$20 · Sonnet 5.5 $2/$10 · Haiku 4.5 $1/$5**. The Batch API halves the price for non-urgent (overnight) work, and prompt caching cuts repeated system prompts/knowledge-base input substantially.

| Model plan | List price | With overnight Batch API + caching |
|---|---|---|
| **A. Opus 5.5 for every step** (the highest quality; my recommendation for the calibration phase) | ≈ $27/day ≈ **$825/month** | ≈ **$450–500/month** |
| **B. Mixed:** Haiku 4.5 for triage and reply classification, Sonnet 5.5 for audit and writing, Opus 5.5 for validation, Insights and Ask Veylon | ≈ $15/day ≈ $460/month | ≈ **$300–350/month** |

- **Per outreach-ready creator: ≈ $0.40–0.80** of AI. One client at even the lowest plan pays for roughly a month of AI.
- **Recommendation:** start on Plan A while calibrating against the golden set (§2 R13). Then move individual steps to cheaper models **only where an evaluation shows no quality loss**. That's your decision to make with the data in front of you, not something the system does silently.
- All LLM calls are logged with tokens and cost, so the Cost page shows **actual** spend per agent, per lead and per client within the first week, replacing these estimates.

## 36. Scalability concerns

Raw compute is not the constraint; volume here is tiny for Postgres. The real limits, in order:
1. **Human review time** in REVIEW mode (~35–70 approvals/day ≈ 45–90 minutes).
2. **Production capacity** to serve new clients and trials (R3, P7).
3. **Mailbox capacity and domain reputation** (add mailboxes gradually; never spike).
4. **Contact coverage** (P2), the main reason throughput might fall short of 35/day.
5. **YouTube quota** (fine at this volume; an audit is needed only for higher quotas).
6. **Niche saturation:** at ~35 creators/day, a narrow niche/size band runs out within months, so the discovery bandit keeps exploring.
7. **LLM rate limits/spend:** controlled by the queue concurrency and budget ceilings.
Growth path: more mailboxes and senders, multiple outreach domains, a licensed creator database, read replicas only if analytics ever get heavy (unlikely before thousands of clients).

## 37. What should wait until V2

- Autonomous replies or negotiation with prospects (V1 drafts only)
- Multi-channel outreach (Instagram/X/LinkedIn DMs). Those platforms restrict automation; V1 supports manual logging only.
- Semantic memory (pgvector) and a full "Ask Veylon" assistant (V1.5 gets basic typed-tool Q&A)
- Client portal (clients see deliverables, approve, pay)
- Contractor portal and automated payouts
- Accounting sync (Xero/QuickBooks), bank-feed reconciliation
- E-signature integration (V1: upload signed PDFs)
- Automatic sending of payment reminders and invoices (V1: drafts + one click)
- Frame-level video analysis, beyond whatever legitimate method is approved for V1
- Learned (statistical) lead-scoring model, replacing the weighted formula once there are enough outcomes
- Sponsorship/brand-deal CRM, **unless** you say it's V1 (C4)
- Native mobile app (V1: responsive web + notifications)

## 38. Questions for you

All questions, each with a recommended default, are in **[`01-open-questions.md`](./01-open-questions.md)**. The ones that **block** early phases are:

| Blocks | Question IDs |
|---|---|
| Starting domain + mailbox warm-up (should start now) | E1–E4 |
| Data model & state machine lock (Phase 1–4) | A1–A8, B1–B6, C1, D5 |
| Outreach generation (Phase 13–14) | D1–D4, D6–D9, A1, A3, I4 |
| Sending (Phase 15) | E1–E6, H1–H3, C2 |
| Finance (Phase 22–25) | all of section G |

---

## Appendix A. Build order: your 34 phases grouped into milestones with exit gates

Your phase order is sound. I suggest **grouping them into milestones that each deliver something usable**, and moving the CRM/client/finance core *before* the acquisition automation. Those parts are valuable immediately, lower-risk, and they force the data model to be right before agents start writing to it.

| Milestone | Phases | Delivers | Exit gate |
|---|---|---|---|
| **M0. Requirements lock & infrastructure** | 1–2 | Answers to the open questions; architecture sign-off; **domain + Workspace + mailbox warm-up started**; privacy policy drafted | You sign off this doc v1.0 |
| **M1. Foundation & CRM core** | 3–7, 26 | DB, state machines, events/audit, auth/roles, creators/contacts/notes/tasks/reminders, timeline, global search, **import of existing data** | Team uses it daily as the CRM; no data lives in side spreadsheets |
| **M2. Clients, delivery & finance core** | 19–25 | Client conversion, client profiles, packages (versioned), deliverables, invoices (PDF), payments, revenue dashboard, MRR | One full month of real invoices and payments reconciles to the cent |
| **M3. Research engine (DRY RUN)** | 8–12 | Discovery, research, audit, qualification, contact discovery, evidence verifier, golden-set evaluation | ≥ 90% agreement with human labels on "worth contacting"; zero unsupported claims in a 50-lead sample |
| **M4. Outreach (REVIEW mode)** | 13–18 | Strategist, writer, proof artifacts, validator, Gmail sending on approval, inbox sync, reply classification, follow-ups, pipeline | 2+ weeks in REVIEW with ≥ 90% of drafts approved with no or minor edits, 0 factual errors, bounce < 2% |
| **M5. Intelligence & operations** | 27–30 | Daily Insights, Action Center, analytics, agents screen, supervisor, data-quality agent, cost tracking | Daily report verified against manual counts for 7 consecutive days |
| **M6. Controlled LIVE** | 31–34 | End-to-end tests, then LIVE enabled per strategy, per mailbox, with caps, post-send sampling and the kill switch | Weekly quality review; autonomy expanded one strategy at a time |

Throughout every milestone: unit tests for all deterministic logic (state transitions, eligibility, money math, dates/timezones), integration tests against sandboxed APIs, and an evaluation set for every LLM step (golden inputs → graded outputs), re-run whenever a prompt or model changes.
