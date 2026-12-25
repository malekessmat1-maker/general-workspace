# Era UI: declutter proposal (for your decision — nothing below has been removed)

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
