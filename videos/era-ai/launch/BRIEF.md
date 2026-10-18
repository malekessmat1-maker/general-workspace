---
workflow: product-launch-video
flow: autonomous
storyboard: skip
length: 30
destination: 16:9 (1920x1080, 30 fps)
vo_mode: none
music: synthesised locally (scripts/make_track.py)
captions: skipped (no narration)
---

# Era AI: launch film (premium, reference-styled)

## Intent
A 30-second premium SaaS launch film for **Era AI** ("Your idea in. A finished video out."), styled after the four reference films in `_inspo/` and the treatment in `INSPO.md`, with real Era footage as the hero. It is a promo, not a site tour. Product facts come from `../BRIEF.md`.

## Inputs
- Treatment: `INSPO.md` (beats, copy, palette). Product brief: `../BRIEF.md`.
- Footage: `footage/captions-neon-glow.mp4`, `footage/full-motion-4k-7-pancakes.mp4`, `../hyperframes/era-ai-hyperframes.mp4`, `../lemo-opuscar/era-ai-lemo-opuscar.mp4`. Each was cut into eight named slots (see `FOOTAGE.md`).
- Fonts and GSAP were copied from `../hyperframes/assets/`. Nothing loads from the network at render time.

## Creative decisions (made autonomously, since the user was unavailable)
1. **Route:** product-launch-video, autonomous, no narration. The film is music-driven and has no voice-over, so captions are skipped. The workflow's capture, preset and sub-agent steps were replaced by the hand-built treatment. The site was already captured for the sibling films, and `INSPO.md` fixes the design, so all six scenes were built directly as sub-compositions (`compositions/scenes/`).
2. **Grid:** 120 BPM, so 1 beat = 0.5 s and 1 bar = 2 s. Every scene boundary, word pop, chip, pill and whip sits on a beat of `scripts/make_track.py`, and that script's cue sheet is the source of truth.
3. **Scene cuts:** 0 / 5 / 8 / 13 / 16 (internal) / 19 / 20.5 / 21.5 / 23. They are hard cuts or "cut-the-curve" whips: the outgoing scene accelerates out with x-travel, skew and blur, and the incoming one decelerates in from blur. The sound whoosh starts 0.2 s before each whip.
4. **Palette:** charcoal and black, with Era orange `#FF5A1F` as the only glow and accent on the dark half. Two exceptions are deliberate: (a) the brand-palette swatches in beat 5 and on the wall cards show the product's six palettes; (b) on the cream end card, orange *text* ("Ship it.", the "AI" superscript) uses a deeper `#EB531D` so it passes 3:1 contrast on cream. The CTA pill keeps `#FF5A1F`. The type-dot colours from the brand's edit timeline (orange = pop-ups, red = full motion, blue `#4F7BFF` = hybrid) appear only on the three "motion type" pills.
5. **Hook copy:** "EVERY**ONE** / has an **idea.**" scrambles into "almost **no one** / **ships** the video." (the orange word moves with the phrase). The pain chips are "12 hrs of editing", "no motion skills" and "captions by hand". A small "REC" timecode in mono nods to editing.
6. **Spark:** 90 seeded particles gather into one orange dot. The dot draws the era chip outline in light (two strokes from the top centre, with glints at the heads), the chip rotates out of 3D with two light-ring swooshes, and it lands as the filled "era^AI" chip. It then zoom-throughs into the prompt.
7. **Prompt:** "A 30-second launch video for my coffee brand" types in, synced to audio ticks. Send is pressed on the beat. The box lifts away and the hero node graph builds (Prompt, Footage, Brand → era → Captions, Motion, Your video), with light pulses on the wires that land on beats. The "Your video" node plays real Era output (slot07).
8. **Card wall (beat 4) in two halves.** (a) 13–16 s: a tilted 3D floor of 26 glowing cards. The 8 real footage slots are mixed with motion-graphics cards (palette, edit timeline, "Launch day", 208, POV caption, 16 looks, chart, 13 caption styles, split screen, lower third). The headline is "Every motion type. **One edit.**", with the pills Pop-ups / Full motion / Hybrid. (b) 16–19 s: a fanned arc of 7 tall cards (4 real 9:16 clips at the centre) on a cylinder, with orbiting pills: 16 looks, 13 caption styles, 208 motion styles, 16:9 · 9:16 · 1:1.
9. **Giant type (beat 5):** "Captions." drifts behind three phone frames playing the caption slots, a text-behind-subject look that is itself an Era "Hybrid" feature. "Motion." comes with a 3D card (slot07) and a phone (slot04). "Your colours." passes through six palette cards: its fill is clipped to screen-fixed palette stripes, so each letter takes the colour of the swatch it is crossing.
10. **Flip (beat 6):** a white flash settles into cream `#F3F0E8` on the beat at 23.0, after a 150 ms audio gap. The era mark (from the sibling film) forms inside a drawn circle, and "Prompt it." / "Upload it." / "Ship it." cycle under it, one per beat. The mark slides left, "era" types out letter by letter, and the "AI" superscript pops with a sparkle and audio shimmer. "Your idea in. / A finished video out." follows, then the glossy "Start creating →" pill morphs (width, colour, label) into the charcoal "eraaistudio.vercel.app" pill. "POWERED BY VIVI 2.0" is the sign-off.
11. **Audio:** numpy synthesis with a kick, a 3-burst clap, hats, a detuned-saw pad (A minor in the dark half, lifting to C major at the flip), 8th-note bass, noise risers, band-swept whooshes on each whip, a boom, crash and big kick on the flip, a shimmer arpeggio on the logo, typing ticks and pops. Two-pass `loudnorm` to −14 LUFS / −1 dBTP. The WAV sits on the index timeline as `<audio id="el-music">`, and the renderer muxes it as AAC.
12. **Placeholders:** slots 02–06 hold stand-ins until the user's clips arrive (Joseph's VU blue, yellow and neon; Hannah's UGC; Malek's client and caption-template videos). See `FOOTAGE.md`.

## Rebuild
```bash
python3 scripts/make_track.py        # audio  -> assets/audio/era-launch-track.wav
python3 scripts/build_s4_wall.py     # wall   -> compositions/scenes/s4-wall.html
npx hyperframes lint && npx hyperframes check
npx hyperframes render --workers 2 --crf 19 --output renders/era-ai-launch.mp4
```
