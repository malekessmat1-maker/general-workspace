# Demo redesign — branch `claude/era-demo-redesign`

A review build of the clarity, pricing and evidence pass. It is **not** deployed to production; the
live site still runs `claude/vigilant-newton-gzok6z`. Run locally with `npm ci && npm run build && npm start`.

## What was verified against the code first

| Topic | What the code actually does |
| --- | --- |
| Billing basis | Ideas and graphics: 3 credits per second of the **finished** length. Edits: credits per minute of the **uploaded footage** (cut 20, +pop-ups 30, +hybrid 60, +full motion 120, +retention 60), prorated, minimum 10. Server-priced in `lib/projects.ts`. |
| Insufficient balance | `server_create_project` refuses with 402; nothing is charged and the project isn't created. |
| Who produces work | Footage edits are always produced by the Era team (`footageEdit: false`). Ideas/graphics are generated automatically only when `VIDEO_PROVIDER` is on; otherwise the team produces them too. |
| Revisions | Only for generated motion videos (`/edit`), `REVISION_CREDITS` = 10. |
| Auto-refill | Works only with Stripe (saved card, off-session). The active checkout (Lemon Squeezy / PayPal) can't do it. |
| Priority | Only sorts Priority projects first in the team's `/admin` queue. Nothing speeds up generation. |
| Export minutes, 4K tiers, Discord/priority support, premium-model tiers, bring-your-own keys | Not implemented anywhere. |
| Credit expiry | Refund policy: credits don't expire while the account is open. |

## Implemented

**Pricing truth (shared source)** — `lib/pricing-guide.ts` computes every explanation, example and pack
summary from the real rates; `lib/credits.ts` and `lib/brief.ts` now import with relative paths so the
tests exercise the real code. Input- vs output-length billing is stated wherever a price appears. Vague
"~7–15 videos" ranges and quantity blurbs are gone; packs show computed examples (Take: "5 fifteen-second
videos, or about 12 minutes of footage cut and captioned"). Unenforced plan features were removed.

**Composer** — three intentions (Create from an idea · Edit my footage · Animate a graphic) mapped onto the
unchanged outputs (`lib/intents.ts`). Editing exposes pacing (natural/retention), motion (none, pop-ups,
hybrid, full, or "From my Style Test") and states that captions are included. Essentials first; aspect,
look, references, voice/music and the retention plan sit under "More settings". The cost, its basis and the
Create button are always visible.
- Example prompts now set the length they mention (the 30-second example sets 30 s / 90 credits).
- A length written in the prompt that disagrees with the control is flagged, and sending is blocked until
  the customer picks one (`lib/prompt-settings.ts`).
- Starter examples fit the 80 free credits; the 30 s example shows its 90-credit cost.
- A positive but insufficient balance shows the exact shortfall before sending; nothing is charged.
- Compatibility: `?output=`, `?mode=`, drafts and the API are unchanged; `?intent=` is new. The API gains an
  optional `motionTypes` field (priced and stored with the brief).

**Pricing page** — calculator and worked examples first; Take/Scene/Sequence up front with Feature/Studio
behind "Compare larger packs"; one-time purchase wording. The auto-refill opt-in appears **only** when the
provider really supports it (Stripe), is off by default and states trigger (< 10 credits after spending),
amount (same pack), how to turn it off (Settings) and limits (one at a time, no other cap). Otherwise the
page says there are no automatic charges. Priority is described as production-queue priority, explicitly not
priority support or faster generation. Orange-led instead of the blue glow.

**Homepage** — promise + one CTA + the playable skate edit; three curated examples (one plays at a time);
how it works (honest about who produces what, switches automatically when instant generation is on); a
compact caption preview with the speed line; pricing examples + free start; an "About the examples" note;
FAQ; final CTA. The full catalogues moved to `/looks`, `/captions` and `/motion` (old `/#looks`-style links
redirect). Header: one orange **Create** button; numbering removed; sign-up is secondary.

**Evidence and claims** — samples relabelled "Illustrative · made by hand by the Era team" (they were labelled
"Real samples · made with VIVI 2.0" and three said "Generated from one prompt", which nothing in the repo
supports). Removed: "around half the wait", "connect to our render servers first", "most-watched
short-form style", "3–8 minutes" (four places), the "AI Director · edit plan" label on the hand-made demo,
"Most chosen" badges. The skate demo is consistently 16.5 s.

**Chat** — logged-out visitors see what Chat does (ideas → video in the conversation, follow-ups make new
versions for 10 credits, footage edits use Create) before being asked to sign in. Conversations remain
protected.

**Style Test** — "Choice n of 6", then "Review"; a "Use recommended" preset; six curated options per step with
"Show all"; "Skip to review" keeps valid defaults; looks play on hover/focus only; selections reach Create
("Style Test attached", motion "From my Style Test").

**Accessibility / media** — dim text raised (axe WCAG A/AA: clean on /, /create, /pricing, /style-lab, /looks,
/captions, /chat in light and dark); sample videos are tap-to-play, one at a time, with an error message if a
file fails; look tiles keep their poster; reduced motion respected; mobile headline keeps "video out." together;
the long edit-plan list is hidden on phones.

**Config** — support email and canonical origin come from `NEXT_PUBLIC_CONTACT_EMAIL` and
`NEXT_PUBLIC_SITE_URL` (the example file no longer suggests an unowned domain). No email or domain invented.

## Verification
- `npm test`: 63 passing, including `tests/demo-flow.test.ts` (example/length sync, the 30 s bug, free-allowance
  fit, rates, billing basis, pack summaries, composer/server motion precedence, shortfall, mode round-trips,
  legacy URLs, Style Test brief → pricing, legacy briefs without caption speed).
- `tsc`, `eslint`, `next build`: clean.
- Browser (Chromium, 1440 and 390 px): no horizontal overflow or console errors on /, /create, /pricing,
  /style-lab, /looks, /captions, /motion, /chat; composer flows; Style Test → Create; broken-media fallbacks.
- Not exercisable here: logged-in states (insufficient-balance banner shown to a real account, checkout,
  uploads) — covered by unit logic and existing mocks only.

## Remaining dependencies (need you)
1. **Auto-refill with the current checkout** — needs Stripe, or a Lemon Squeezy subscription/usage model, wired
   end to end. Until then the site correctly says purchases are one-time.
2. **Plan features you asked for earlier** (export minutes, 4K, Discord, premium models, bring-your-own keys) —
   removed from the cards because nothing enforces them. Re-add only once they exist.
3. **Retention rate (60/min) and other rates** remain `CLIENT-APPROVAL`.
4. **Real evidence** — to replace illustrative clips with proof we need: a customer's (or your own) source
   footage + the delivered edit + the settings chosen + credits charged + turnaround, with permission to publish.
   A raw/edited toggle can then use that pair. No testimonials or metrics were invented.
5. **Instant generation** is off unless `VIDEO_PROVIDER` is set; the copy adapts automatically.
6. **Preview deployments** may not have the Supabase/payment env vars (Vercel env scope), so sign-in and
   checkout may not work there — pages and pricing logic do.
