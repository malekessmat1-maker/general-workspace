# Era UI: declutter proposal

## Decision (2026-11-22)
You said: "do whatever u think is best and professional". Applied with the calm brand revision (see
`era-ai/DESIGN_SYSTEM.md` §0):

| # | Item | Done? | Why |
|---|---|---|---|
| 1 | Chat suggestions 9 → 4 | **Applied** (4 chips) | Keeps the box near the middle |
| 2 | "$0" button into Options | Not yet | The prompt box is being reworked for phones right now; moving its controls in parallel would collide. Next pass |
| 3 | Effort switch into Options | Not yet | Same reason as 2 |
| 4 | One hint line under the box | Not yet | Same reason as 2 |
| 5 | Create redirects to Chat | **Skipped** | Sign-in and many links land on /create with `mode`, `look` and `output`; Chat can't take those yet. Create is slimmer instead (6, 7) |
| 6 | Remove the pricing columns on Create | **Applied** | Pricing lives on /pricing |
| 7 | One row of looks on Create | **Applied** (4 looks; link to the style test) | |
| 8 | Shorter homepage | **Applied**: opener with real Era edits → prompt box → how it works → examples → pricing → privacy → FAQ → final call | 20,400 px → 7,500 px |
| 9 | My projects contradiction | **Applied**: "Chats" and "Projects" lists; "No projects yet" only when both are empty | Thumbnails left for later |
| 10 | Voice cards that aren't on yet | **Applied**: hidden until switched on (plan upsell still shows) | |
| 11 | Clips options | **Applied**: how many + length shown, the rest under "More options" | |
| 12 | Settings help card | Left as is | Fine as it is |
| 13 | One-line footer on app pages | **Applied** | |
| 14 | "[Legal name] · [Business address]" in footer | **Applied**: the footer shows "Era AI · Cairo, Egypt" until the real name/address env vars are set | The legal-notice page still shows the placeholders, because the law needs the real details there: set `NEXT_PUBLIC_LEGAL_NAME` and `NEXT_PUBLIC_LEGAL_ADDRESS` |
| 15 | Nav numbers | **Applied**: removed; "Edit" dropped from the top bar (Studio covers it; still in the footer) | |

Also: the homepage no longer opens on hand-made POWER spec edits (it shows Era's own sample edits); the page-change wipe
and the scroll timeline rail are gone; one accent colour (Ember) in both themes.

---

## Original proposal

Screenshots ("before", live site, 1440 px wide) are in
`/tmp/claude-0/-home-user/e6506e68-d393-5fc4-947f-fbc1e6b3bdcd/scratchpad/ui/before/`.
"After" shots of what was already changed are in `.../scratchpad/ui/after/`.

Already done (not removals): one Claude-style prompt box in Chat and Create, its settings
tucked behind an **Options** chip; the chats sidebar collapses to a rail (Ctrl/Cmd+B) and the
editor panel can be hidden in Chat. Everything that was in the box is still there.

Reply with the numbers you want and I'll do them.

## Chat / Studio (`chat.png`)
1. **Empty-state suggestions: 9 chips → 4.** They push the box down and scroll inside the panel.
2. **The green "$0" button next to Send.** It's a second send button with a different price; confusing
   next to the credit cost. Proposal: move it into Options as "Free browser preview".
3. **Effort switch (Lite / Medium / High) is always visible.** Proposal: move it into Options too,
   showing just the cost next to Send (like the model picker in Claude).
4. **Hint lines under the box** ("Enter to send…" + credits + exports today): keep one line —
   credits only; keyboard hints go in the Send button tooltip (already there).

## Create (`create.png`)
5. **Create duplicates Chat.** Same headline ("What are we making?"), same box, same job. Proposal:
   make Create redirect to Chat with the prompt (the homepage hero box already hands off to Chat).
6. **Three explainer columns (An edit / AI clips / Plans) under the box** — pricing copy that's also on
   /pricing. Remove from Create.
7. **"Need inspiration? Start from a look" grid** — keep, but only one row (4 looks).

## Homepage (`home.png`, 20,000 px tall)
8. **Long dark scroll sections** (caption demo, sample grids, "Made with Era", two before/after
   sliders, language strip). It reads as very long and partly empty while animations load.
   Proposal: hero → one before/after → one row of samples → pricing teaser → footer (about a third
   of the length).

## My projects (`projects.png`)
9. **28 near-identical "Edit these clips into one short video…" rows *and* a "No projects yet" card
   below them.** The two lists contradict each other. Proposal: one list (chats and projects together),
   with a thumbnail, the real title and date; the empty state only when both are empty.

## Voice (`voice.png`)
10. **"Clone your voice" and "Dub a video" show "isn't switched on for your account yet".**
    Proposal: hide both until they're on (they come back automatically when the switch is on), or
    show one "Coming soon" line instead of two cards.

## Clips (`clips.png`)
11. **Many option groups visible at once** (how many, length, shape, edit style, focus, music,
    stock b-roll). Proposal: show *how many* and *length*; the rest behind "More options".

## Settings (`settings.png`)
12. Fine as is. "Help improve Era's editor" card could move under Privacy.

## Every signed-in page
13. **The full marketing footer (40+ links) under app pages** (Chat, Projects, Settings, Voice, Edit).
    Proposal: a one-line footer on app pages (© · Terms · Privacy · Support); the big footer stays on
    marketing pages.
14. **Footer shows placeholders: "Era AI · [Legal name] · [Business address]".** These need your real
    legal name and address (or remove the line). I didn't change it — tell me what to put.
15. **Top nav numbers ("01 Studio", "02 AI Video"…)** — stylistic; proposal: drop the numbers.

## Not changed on purpose
- Legal pages (Terms / Privacy / Refunds) name the AI and hosting providers. That's a legal disclosure
  (sub-processors), so it stays; it's not on product screens.
- The Creators page prompt and the AI Video / Clips "focus" fields are forms with their own layout,
  not chat boxes, so they kept their look.
