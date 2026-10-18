# Era AI · onetake launch film: decisions

30 s · 16:9 · 1920×1080 · 30 fps. Made with the onetake skill without the user, so every creative call below was
made from `../BRIEF.md` and the live site (https://eraaistudio.vercel.app/).

## Material: Era's real UI, rebuilt
- **Hero node graph:** rebuilt from the site's own SVG (viewBox 1000×380): same trace paths, chip geometry, pins,
  edge gradient, glow and lucide icons (message-square-text, film, palette, type, sparkles, clapperboard), drawn at 1.5×.
- **"Start creating" prompt box:** rebuilt from section-01 (VIVI 2.0 / Footage / Any look / 9:16 Vertical / 15s pills, ≈ 45 cr, orange send).
- **Edit-assembly plan:** the "Street-skate short · all 3 motion types · 17 s" panel from section-02, with all 13 rows,
  timecodes, type dots (amber pop-ups, red full motion, blue hybrid), PLAYING timecode and progress bar.
- **Footage:** the site's own sample media: `samples/skate.mp4` (raw clip, Mixkit-licensed per the site) under the AI
  Director's overlays, which are rebuilt in canvas from the plan rows (POV sticker, caption words, fire pop, lower third,
  tracked label, speed callout, CLEAN. slam, circle wipe into kinetic type). The finished Era edits `pod.mp4`,
  `pop.mp4` and `vlog.mp4`, and 6 of the 16 look thumbnails (`/looks/*.webp`) also come from the site.
- **Logo:** the exact header SVG (three bars + orange playhead with a triangle cap). The wordmark uses an Inter subset
  with the single-storey `a` (cv11) baked into the cmap, because that is how the site renders "era" and canvas can't set
  font features. Faces: Bricolage Grotesque, Inter, JetBrains Mono and Instrument Serif Italic (OFL, from google/fonts),
  subset and inlined in `faces.css` by `build_fonts.py`.

## Concepts considered (§2)
1. **The playhead (chosen).** Era's logo is a timeline with a playhead, so the film is one continuous camera take that
   *becomes* the logo. The typed prompt shrinks into the Prompt node, dots run the wires into the era chip, the
   camera dives into the chip and comes out in the edit plan, the preview grows into the looks and then the three
   finished edits, a playhead sweeps them, and the three edits fold into the logo's three bars as the playhead parks
   as its orange line. Rules out slides and bare cuts except the looks burst.
2. **Before/after split.** A raw clip on the left, the Era edit on the right, the seam sliding as each motion type lands. Rejected: it reads as a comparison, not a product with a hand in it, and it uses the node graph poorly.
3. **Chain reaction through the graph.** Each output node fires the next beat (Captions → caption templates, Motion → kinetic type, Your video → end). Rejected: too close to a feature catalogue, and it loses the logo payoff.

Look: Era's own palette, not a preset. Charcoal #12110F ground with a faint 64 px grid, orange #FF5A1F as the only
accent (deep #B8340A for presses), cream #F3F0E8 logo bars, the hero's orange light streak on the right and a vignette.
Blue #4F7BFF only for hybrid dots and the "THAT'S YOU" tracked label.

## Beat sheet (t · beat · what carries into the next)
| t | beat | carry |
|---|---|---|
| 0.0–1.0 | "Start creating" box, caret blinking (rest) | — |
| 1.0–2.7 | prompt types: "A 15-second skate edit. Punchy captions, our orange." (camera still) | — |
| 2.75–3.35 | hand to send, camera eases in, click | hand |
| 3.45–4.35 | the card morphs into the Prompt node; camera whips out; graph pops in, wires draw | **prompt card → node** |
| 4.4–6.35 | three dots run Prompt/Footage/Brand into the chip (glass notes, shake on the third); three run out to Captions/Motion/Your video | dots |
| 6.45–7.3 | hold: graph lit (rest) | — |
| 7.3–7.8 | hand clicks the chip | hand |
| 7.9–9.1 | camera dives 11× into the chip; the edit plan is already inside it | **chip → panel space** |
| 9.1–15.6 | AI Director edit plan plays. Rows light at their real timecodes and each overlay lands on the skate clip; CLEAN. slam with a camera snap and shake, a freeze frame, then a circle wipe into "3 YEARS / OF / FALLING" | preview |
| 15.6–16.1 | the preview grows 9:16 → 16:9 and the plan slides off | **preview → looks frame** |
| 16.1–17.6 | burst: 6 hard cuts through looks (Velocity, Film Burn, Glitch, VHS, Text Behind, Whip Pan), "LOOK 0n / 16" | declared cuts |
| 17.6–18.9 | the frame folds to a 9:16 card; pod and vlog slide out of it; "Every motion type. *One edit.*" | **looks frame → centre card** |
| 18.9–19.8 | hold on three posters (rest) | — |
| 19.8–21.8 | the orange playhead sweeps; each edit starts playing as it passes | playhead |
| 21.95–22.9 | the three edits fold into the logo's three bars; the playhead parks as its orange line; landing shake | **cards → bars, playhead → logo line** |
| 23.0–24.7 | "era" letters drop, AI pops; the lockup rises as "Your idea in. / A finished video out." lands word by word | lockup |
| 24.5–25.7 | "Start creating ↓" pops, URL, hand clicks the button | hand |
| 25.9–30.0 | end card hold (rest) | — |

## Sound
`score.py` reads `events.json` (dumped from the comp's `__events()` by `dump_events.py`) and places onetake's
synthesised palette (wood keys, about 1 in 3; clicks; air for moves; glass for the chip and node hits; sub for the
slam, the cuts and the landing; bubble for pops) in one room. Under it sits a restrained synthesised bed: a dark pad in
the prompt, silence for the dive, a 100 BPM pad with kick and hat through the edit and the three edits, and an A-major
lift on the logo that rings out in the hold. No voiceover, no stock music and no vibraphone end chord. Ducked under the
hits and mastered to about −16.5 LUFS with a −4 dBFS ceiling.

## Shortcuts / known limits
- No reference clip was supplied, so §1's reference deconstruction was skipped and verify ran without `--ref`.
- The overlays on the skate clip are rebuilt approximations of the plan rows, not Era's actual render of that edit.
- The looks burst shows 6 of the 16 looks (16:9 thumbnails).
- Drafted and delivered at 1080p30 per the brief (no 4K60).
