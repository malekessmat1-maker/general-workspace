# LEVEL ONE — storyboard / shot list

All 3D is one Three.js canvas (`film/`), switched by time. "Hands" = rigged WebXR generic-hand models
re-skinned as toon game hands. HUD / cards / spark text = HTML + GSAP overlay in `index.html`.
Times in seconds. Canvas 1920x1080 @ 30 fps. Total 62.0 s.

| # | Time | Shot (POV) | 3D scene | Hands | Overlay / post | Sound |
|---|------|-----------|----------|-------|----------------|-------|
| 1 | 0.0–1.0 | Black | — | — | — | fridge hum, clock tick, keystrokes start |
| 2 | 1.0–3.0 | Looking down at keyboard, CTRL+Z x3 | DESK | both typing (per-finger key presses, keycaps go down + glow) | fade up, faint HUD: STAMINA (red blink), 02:47 AM, QUEST | heavy keystrokes |
| 3 | 3.0–5.0 | Tilt up to monitor: nightmare NLE timeline, MEDIA OFFLINE, "Rendering… 3% · 6 hours" | DESK (monitor canvas texture) | hands stay on keys (world-anchored) | HUD | room tone |
| 4 | 5.0–6.0 | Glance left: cold coffee, 3 cans, sticky note "DUE 9AM!!!" | DESK | — | focus pull to note | |
| 5 | 6.0–7.0 | Back to screen; right hand drags mouse, clip snaps wrong, timeline shifts | DESK | right hand on mouse | | tired exhale |
| 6 | 7.0–8.0 | Playhead turns orange, drifts off the timeline; mouse jiggle does nothing | DESK | mouse jiggle | | low swell |
| 7 | 8.0–9.6 | Screen bulges toward camera (vertex displacement), orange line bends out | DESK | 9.0 both hands shoot up, brace, knuckle strips flare | CA + lens distortion ramp | air sucked out |
| 8 | 9.6–11.0 | PULLED IN: push into pixels → RGB subpixel tunnel, clip streaks, speed streaks | TUNNEL | — | radial motion blur, VHS tearing, white rush | pixel crunch, whoosh → SILENCE |
| 9 | 11.0–11.6 | Black, blink | — | — | eyelid mask | silence |
| 10 | 11.6–13.0 | Eyes open on the timeline world: track-roads to horizon, monoliths (real ERA clips), waveform dunes, timecode moon | WORLD | — | eyelid open, focus pull | ambient pad |
| 11 | 13.0–14.0 | Hands rise, palms up, turn over | WORLD | palms-up → turn | | |
| 12 | 14.0–15.0 | Whip left / right / up to the moon; "…what?" hand | WORLD | right hand "…what?" | whip motion blur | whooshes |
| 13 | 15.0–16.0 | HUD boots: ERA // LEVEL 1: THE EDIT, OBJECTIVE, RENDER 0% | WORLD | | HUD boot | power-on chime |
| 14 | 16.0–18.5 | Spark rises from the track, writes "Long night?" — half-wave — "Tell me what you want." → glass prompt bar + holo keyboard | WORLD | half-wave | light-written text | spark pings |
| 15 | 18.5–22.0 | ABILITY 1 Prompt → Full Motion: types "30-second launch for my coffee brand." ENTER; monoliths flip to kinetic type FRESH./BOLD./YOURS., bar chart erupts, logo blooms in the sky | WORLD | typing on holo keys | ABILITY UNLOCKED card | 120 BPM score starts, sting |
| 16 | 22.0–26.0 | ABILITY 2 AI Director: raw clips rain like loot; hand sweeps; clips slam onto the tracks; pop-ups fly past; +1,000 XP | WORLD | sweep | card, XP counter | loot chimes, slams |
| 17 | 26.0–29.0 | ABILITY 3 Captions: words fly as projectiles onto a talking-head monolith (real f03 caption looks); two-finger swipe → weapon wheel | WORLD | two-finger swipe | card, weapon wheel | zips |
| 18 | 29.0–33.0 | ABILITY 4 16 Editing Looks: run through portals VHS / FILM BURN / GLITCH / SPEED RAMP / WHIP PAN; each re-skins the world | WORLD | (arms out of frame, head-bob run) | post: VHS, burn, glitch, ramp | portal whooshes |
| 19 | 33.0–35.0 | ABILITY 5 Brand colours: orbs Ember/Signal/Night Drive/Pastel Pop; grab Ember → recolour shockwave | WORLD | reach + grab | card | shockwave |
| 20 | 35.0–38.0 | ABILITY 6 Every format: pinch → world folds 16:9 → 9:16 phone canyon (real 9:16 ERA clip walls) → 1:1 → back | WORLD | pinch | aspect mask in post, card | folds |
| 21 | 38.0–41.0 | ABILITY 7 Just ask: head tilt, types "make the intro punchier." → world re-cuts, zoom snap, "Done." (real f04 re-style clip) | WORLD | typing | card | bass hit |
| 22 | 41.0–43.0 | BOSS rises: colossal cracked RENDER BAR "6 HOURS REMAINING"; ground shakes | WORLD | brace | shake | boss drop, rumble |
| 23 | 43.0–44.0 | Types "export." | WORLD | typing | | keys |
| 24 | 44.0–45.6 | Spark beam → bar fills 0→100% | WORLD | | RENDER bar HUD fills | beam charge |
| 25 | 45.6–47.0 | Bar shatters into instanced voxels / pixel confetti; QUEST COMPLETE stats, Rank: S | WORLD | | stats card | shatter, fanfare |
| 26 | 47.0–49.0 | Spark at eye level: "Your idea in." / "A finished video out." | WORLD | | spark text | warm chord |
| 27 | 49.0–50.2 | Warm rectangle (live render of the bedroom) opens; hand reaches, touches | WORLD + DESK render target | reach/touch | | |
| 28 | 50.2–51.0 | Pulled backwards through the pixels | TUNNEL (reverse) | | VHS tear | reverse whoosh, thud |
| 29 | 51.0–53.0 | Desk 03:01 — monitor plays the finished ERA video | DESK | hands on keys | HUD clock 03:01 AM | room tone, warm chord |
| 30 | 53.0–54.2 | Glance at note; hand peels and crumples it | DESK | crumple | | paper crumple |
| 31 | 54.2–55.0 | Hands lace behind head (fingers at top edge), tilt up | DESK | behind head | | satisfied exhale |
| 32 | 55.0–59.0 | END CARD: spark builds "era" + AI; "Your idea in. A finished video out."; "Start creating →" morphs to eraaistudio.vercel.app | — | — | HTML end card | logo shimmer |
| 33 | 59.0–62.0 | Stinger: dark monitor, "ready for level 2?" types itself, playhead flickers orange, CUT | DESK | — | | typing, cut |

Intentional blacks: 0.0–1.0 (open), 11.0–11.6 (blink), 2-frame blinks, 55.0–55.3 (hard cut to end card), 61.8–62.0 (final cut).

## Verification log (final: `era-level-one.mp4`, from `renders/master-r2.mp4` via `scripts/finalize.sh`)
- blackdetect (pix<0.06, >=0.1s): 0.0–1.17 cold-open black (by design) · 11.0–11.7 the blink + silence after the pull (by design) ·
  55.0–55.97 end card, the spark alone on black before the logo writes (by design) · 59.0–60.8 stinger, dark room / dark monitor while
  "ready for level 2?" types (low luma by design; text is visible) · 61.8–62.0 final cut to black (by design).
- freezedetect (>=0.8s): 0–1.1 (open black) · 55.03–55.83 (spark on black) · 57.3–58.37 (end-card hold before the URL morph). All intentional.
- silencedetect: 11.0–11.6 only (the scripted total silence after the pull).
- Contact sheets: `renders/v3/sheet-*.jpg` (overview 41 frames + pull, where-am-I, ability 2, ability 4, boss, exit, end).

---

# v2 — "more real and professional" (`era-level-one-v2.mp4`)

Real world = graded Mixkit stock (see CREDITS.md) with composited screen UI; inside the screen = Three.js, letterboxed 2.39:1.

| Time | Shot | Source | Notes |
|------|------|--------|-------|
| 0.0–1.0 | Black, room tone fades in | — | |
| 1.0–3.0 | POV typing on a backlit keyboard, CTRL+Z | Mixkit 51609 | keyboard Foley; thin desk HUD (STAMINA / 02:47 / QUEST) |
| 3.0–5.0 | The real monitor: messy NLE, MEDIA OFFLINE, "Rendering… 3% · 6 hours", DUE 9AM!!! note on the bezel | Mixkit 51602 + tracked corner-pin UI | screen keyed (tracked matte), UI softened to sit in the plate |
| 5.0–6.0 | Cold coffee | Mixkit 818 | |
| 6.0–6.6 | Hand on the mouse | Mixkit 43539 | clicks |
| 6.6–8.0 | Monitor: clip snaps wrong, timeline shifts; playhead turns orange and drifts | 51602 + UI | exhale, ping |
| 8.0–9.75 | The pull: digital bulge (SVG displacement) + push-in on the real frame; orange line escapes toward the lens; 9.0 the GAME hands shoot up, silhouetted, knuckles flare (Three.js with alpha over the footage) | 51602 + UI + CG hands | air sucked out, screen whine |
| 9.62–10.15 | Dive into the real subpixels (macro of a cursor) | Mixkit 3829 | |
| 10.1–11.0 | CG pixel tunnel | Three.js | warm exposure bloom, never pure white |
| 11.0–11.6 | Black / silence / blink | — | |
| 11.6–50.3 | Inside the edit (all beats as v1): dark wet reflective floor (planar reflection), dark-glass monoliths with screens, moon shadows, fog; orange only for ERA (spark, his track, playhead, beam, knuckles) | Three.js | 2.39:1; HUD in the bars; compact ability tiles |
| 50.3–50.85 | Reverse tunnel | Three.js | |
| 50.85–51.05 | Out of the real pixels | Mixkit 3829 reversed | |
| 51.05–52.6 | Real hand on the keyboard — a faint orange glow across the real knuckles | Mixkit 51615 + composite | thud, room tone, 03:01 |
| 52.6–53.65 | The real monitor plays the finished ERA video | 51602 + real ERA clip (f03) corner-pinned | |
| 53.65–54.4 | The crumpled note lands in the bin | Mixkit 39846 | paper crinkle Foley |
| 54.4–55.0 | Steam off the mug — satisfied exhale | Mixkit 808 | |
| 55.0–59.0 | End card (era + AI, tagline, pill → URL) | HTML | |
| 59.0–61.85 | Stinger on the real dark monitor: "ready for level 2?" types itself; playhead flickers | 51602 + UI | cut to black 61.85 |

Deviation from the script (by necessity of real stock): the "hands behind the head / tilt to the ceiling" beat is played as the
note landing in the bin and the steaming mug with a satisfied exhale.

## v2 verification log (final `era-level-one-v2.mp4` from `renders/master-v2-r3.mp4`)
- blackdetect: 0–1.0 cold-open black · 11.0–11.7 blink + silence · 55.0–57.27 end card (spark writing on black, low mean luma) · 58.87–59.0 end-card fade · 61.87–62.0 final cut. All intentional.
- freezedetect: 0–1.0 (open) · 55.07–56.0, 56.17–57.3, 57.3–58.77 end-card holds (only small type/pill moves). Intentional.
- silence: 0–0.37 (room tone fade-in) · 11.0–11.6 (scripted silence).
- `hyperframes check`: lint 0 errors (9 Studio-structure advisories); runtime/layout/contrast pass in every range (0–15 @3 samples; 15–20, 20–26, 26–33, 33–39, 39–47, 47–62 @1 sample — the full-film single run exceeds the CLI's fixed 120 s browser deadline on SwiftShader).
- Sheets: `renders/v2-final/sheet-*.jpg` (overview + pull/real→CG, where-am-I, abilities 2 and 4, boss, exit/return, end).

---

# v3 — "more realistic, deep and clear" + the twist (`era-level-one-v3.mp4`, 76.45 s, 24 fps)

Clock: v3 time. World shots reuse the v2 scene logic through `toV2(t)` in `film/main.js` (t−4.4 before 20.15; held 20.15–22.15 for the awe beat; t−6.4 after).

| v3 time | Shot | Idea (sound off) | Sound |
|---|---|---|---|
| 0–1.0 | black → room | 2:47 AM | room tone |
| 1.0–3.2 | POV typing, backlit keys (51609) | he's grinding | mech keys, CTRL+Z ×3 |
| 3.2–5.6 | tracked monitor: NLE, "MEDIA OFFLINE", render 3 %, DUE 9AM!!! note | it's broken and late | clock ticks, error blip |
| 5.6–6.6 | cold mug (818) | been here for hours | ceramic clink |
| 6.6–8.8 | phone in hands (41638) + toast "Dana · Client — where's the edit?? need it by 9am", shakes 7.05/7.75 | the stakes | notification, buzz ×2 |
| 8.8–10.4 | monitor: Render Sequence modal, "Estimated: 6 h 02 min", cursor hovers on Render | impossible | stare, exhale 9.15, mouse drift |
| 10.4–11.0 | hand on mouse (43539) | click | click 10.68 |
| 11.0–14.2 | monitor: the playhead escapes, the screen bulges, the game hands shoot up and brace (motion blur, screen-coloured rim/fill, contact shadow, shake) | pulled in | swell, whine, cloth 13.38, glitch 14.0 |
| 14.02–15.4 | real pixels dive → tunnel | through the screen | boom + whoosh 14.45 |
| 15.4–16.0 | black | — | silence |
| 16.0–20.15 | timeline world arrival, 2.39:1 | where am I? | wind, pad |
| 20.15–22.15 | **awe**: camera tilts up to the timecode moon and holds | quiet wonder | wind, low chord, far shimmer |
| 22.15–52 | HUD boot, abilities 1–7 (bigger cards, one idea per shot) | what ERA does | v2 score from the drop |
| 52–57.25 | render-bar boss → exit window | finish | boss, shatter, fanfare, reverse whoosh |
| 57.25–59.0 | reversed pixels → real hand with the baked knuckle light wrap | back, changed | thud, keys, glow hum |
| 59.0–60.05 | monitor: finished video "the hardest part" | it's done | soft sting |
| 60.05–60.8 | the DUE note in the bin (39846) | deadline beaten | paper |
| 60.8–61.4 | steaming mug (808) | relief | exhale |
| 61.4–62.5 | night city through the window (40654) | leans back | warm chord |
| **62.5** | **FREEZE** on that frame (micro-scale 1→1.012) | — | hard silence → heartbeat 62.8, 63.38 |
| 63.55–64.7 | pull back: the frame was the preview of ERA's own editor (prompt, stats, V2 tags, V1 thumbnails, A1 waveform, playhead parked at the end) | it was a clip all along | braam, tension ticks |
| 64.85 | status "✓ Edited by ERA · 62s · 214 cuts · 0 keyframes by hand" | ERA made it | ✓ ping |
| 66.0–67.4 | playhead rips back to 00:00 with a reversed supercut of the film in the preview (glitch frames) | rewind | tape scrub of the film's own mix + glitch hits |
| 67.4 | slam to black | — | slam |
| 67.62–68.4 | "Everything you just watched…" (word by word) | — | 4 hits |
| 68.75 | "…was edited by **ERA.**" (orange, light sweep) | — | big hit + braam + sting |
| 69.6–70.2 | "Every cut. Every frame. One prompt." | — | 3 hits |
| 70.6–74.2 | end card: era + AI, "Your idea in. *A finished video out.*", Start creating → eraaistudio.vercel.app | — | pad, shimmer |
| 74.2–76.45 | stinger: "ready for level 2?" on the monitor, flicker, cut | — | ticks, buzz |

Deviations from the spec: the "hands behind head" lean-back is shown as the steaming mug + the window view (no stock clip with a clean
POV lean-back passed the licence/quality check); the client notification is a screen-space toast over the phone clip rather than
composited onto the phone's own screen.

## v3 verification log (final `era-level-one-v3.mp4` from `renders/master-v3.mp4`, `DUR=76.45 bash scripts/finalize.sh … 4300`)
- `npx hyperframes lint`: 0 errors; 12 warnings, all `nested_structure_needs_subcomposition` (same as v1/v2; intentional single-file build).
- `npx hyperframes check --samples 3 --timeout 60000` in ranges 0–15.5 / 15.5–40 / 40–62.5 / 62.5–70.6 / 70.6–76.45: all passed. One contrast warning (toast icon, 2.22:1) fixed afterwards by darkening its green (#34c759 → #1e8a3c). Info only: canvas at frame edge (intentional full-bleed WebGL), `#ty-sweep` outside its parent (intentional light sweep), SwiftShader ReadPixels console messages.
- ffprobe: H.264 High, 1920×1080, 24 fps, yuv420p; AAC LC 48 kHz stereo; 76.458 s; 43,298,781 bytes (41.3 MiB).
- Loudness: −14.1 LUFS integrated, true peak −1.4 dBTP.
- Twist assets built from the v3 draft render (`renders/draft-v3.mp4`, deleted after use); freeze hand-off checked on the final file: 62.467 (city plate) and 62.633 (freeze.jpg) are visually identical.
- Contact sheets of the final MP4: `renders/verify-v3/` (overview, desk 0.5–15.5 every 0.375 s, brace 12.8–14.6 every frame, awe, abilities, return 56.5–62.6 every 4 frames, twist 62.3–71 every 4 frames, end/stinger). Scan output: `renders/verify-v3.txt`.
- Black (all intentional): 0–1.0 opening black; 15.42–16.08 the silent beat after the tunnel; 67.46–68.79 small white type on black (words make up under 2 % of pixels); 70.63–72.88 the end-card logo build on black (as in v2).
- Freeze ≥ 0.8 s (all intentional, none over 1.71 s): 0–1.0 black; 62.5–63.42 THE FREEZE (0.92 s, 1→1.012 micro-scale is below the detector threshold); 64.67–66.0 the editor holding before the rewind (1.33 s; the timecode is static here); 68.92–70.63 the type hold (line 3 arrives inside it; small changes fall below the detector threshold); 70.63–71.54 logo build; 72.5–74.21 end-card hold (as in v2).
- Silence: 0–0.44 head; 15.40–16.00 the designed silence; 62.50–62.80 the hard cut to silence before the heartbeat.
