---
format: 1920x1080
fps: 30
duration: 45
bpm: 120
mode: autonomous
message: "You hit record — ERA does the real work."
music: host (scripts/make_track.py -> assets/audio/era-v2-track.wav)
voice: none in source (see BRIEF.md decision 2); Malek's real words carried by ERA's burned-in captions
---

# ERA AI launch v2: storyboard

The grid is 120 BPM: 1 beat = 0.5 s and 1 bar = 2 s. Each scene below is one sub-composition in `compositions/scenes/`, and every cut lands on a beat.
Footage names refer to `assets/footage/` (ranges in `scripts/cut_footage.sh`).

## Frame 1
- status: built · src: compositions/scenes/s01-cold.html · 0.0–4.0
- rules: orbit-3d-entry, svg-path-draw, waterfall-entry, motion-blur-streak
- Black void (Zoro). A neon-rimmed card spins in out of light rings, playing **f00-raw-slow** (RAW · UNEDITED Malek, 0.5× interpolated) with a REC chip and a running timecode.
  Staggered ReLabel words around it: "You" (0.5), "hit" (1.0), "*record.*" (1.5, orange serif italic with a glow). Slow 3D drift. Zoom-through whip out at 3.65.

## Frame 2
- status: built · src: compositions/scenes/s02-pain.html · 4.0–7.5
- rules: kinetic-beat-slam, counting-dynamic-scale, grid-card-assemble, center-outward-expansion (reversed)
- "Then the *real work* starts." An editor: a raw thumbnail (f00-raw-slow), a timecode racing 00:00:00:00 → 06:41:07:06, task chips popping on beats (Cut, Captions, Keyframes, Transitions, Revisions),
  and 6 timeline tracks piling up with clips and keyframe diamonds while the playhead scrubs. 6.4–7.4: shake, then everything collapses to **one orange dot**.

## Frame 3
- status: built · src: compositions/scenes/s03-spark.html · 7.5–9.5
- blueprint: logo-assemble-lockup · rules: particle-burst (converge), svg-path-draw, ambient-glow-bloom
- Particles gather into the dot. The dot pulses and draws the **ERA mark** in light strokes (three bar outlines and the orange playhead stake) with 3D rim light and ring swooshes.
  It fills solid at 8.6 and zooms through at 9.2.

## Frame 4
- status: built · src: compositions/scenes/s04-prompt.html · 9.5–12.0
- blueprint: prompt-type-submit-generate
- Trovebase: a glass prompt card rises out of a card stack. "Hey Malek — what are we making?" A "Start creating" input types
  "Edit my talking head — captions, motion, my style." Chips: VIVI 2.0 · Footage ✓ · Any look · 16:9. Send is pressed at 11.5 and the card flies up with a whip.

## Frame 5
- status: built · src: compositions/scenes/s05-reveal.html · 12.0–15.0
- rules: split-tilt-cards (single), ambient-glow-bloom
- "A finished *edit* out." A large orange-rimmed card plays **f02-rawwipe**: raw, then ERA's before/after wipe ("EDITED BY ERA", "You can open Google · LinkedIn · YouTube").
  A glow pulse lands on the wipe. The card tilts back and becomes a tile of the wall.

## Frame 6
- status: built · src: compositions/scenes/s06-wall.html · 15.0–18.0
- rules: 3d-camera-flight, orbit-3d-entry, spring-pop-entrance
- A ReLabel tilted 3D wall of real ERA edits (f03, f04, f09, f10, f01, f05, f06, f07-tiktok, f07-instagram, f02) plus a "1,000+" sticker and "FINDING CLIENTS" type tiles, with the camera drifting.
  "Footage in. *Motion out.*" Glossy pills pop on beats: Pop-ups · Full motion · Hybrid · Captions. Blur whip at 17.75.

## Frame 7
- status: built · src: compositions/scenes/s07-keyframes.html · 18.0–20.5
- rules: counting-dynamic-scale, waterfall-entry
- A blue field. "Zero keyframes. *Not one by hand.*" Counters: KEYFRAMES BY YOU 0 · MOVES ANIMATED BY ERA 0 → 1,284. **f06-stack** (the exploded 3D card stack) floats on the right, masked into the blue.

## Frame 8
- status: built · src: compositions/scenes/s08-giant1.html · 20.5–21.5
- rules: (ReLabel giant type) viewport-change drift
- An orange field with frame-filling rows of drifting type: "your captions · your rules", with "Captions." huge in the middle row.

## Frame 9
- status: built · src: compositions/scenes/s09-captions.html · 21.5–24.5
- blueprint: panel-edit-live-sync
- Cream. "Your captions. *Your rules.*" A tilted card plays **f03-looks-x15** (Malek, with real ERA caption looks cycling: minimal → cinematic → high-energy "FINDING CLIENTS" 1,000+ → premium "and find thousands").
  A style panel beside it (colour dots, font, look pills) has a cursor clicking each look in sync with the footage (0.49 / 1.40 / 2.36 s).

## Frame 10
- status: built · src: compositions/scenes/s10-ask.html · 24.5–27.5
- blueprint: prompt-type-submit-generate (chat) · rules: control-target-sync
- Dark. "Change anything. *Just ask.*" A card plays **f04-ask-x125** ("PART OF SALES / FINDING CLIENTS" in heavy orange). The chat panel types "Make the captions cleaner — white, sentence case.", send,
  then VIVI replies "Done — restyled across the cut." just as the footage restyles to clean white "Finding clients" (local 1.25). An "UPDATED · V2" chip appears.

## Frame 11
- status: built · src: compositions/scenes/s11-giant2.html · 27.5–28.5
- A blue field with drifting giant rows: "your style · your style", with "has DNA." in the middle row.

## Frame 12
- status: built · src: compositions/scenes/s12-dna.html · 28.5–30.5
- "Your style has *DNA.*" **f05-dna** (the ERA DNA helix and the MALEK ESSMAT profile being saved) in a rimmed card, with step chips: Upload the edits you love → Shape the profile → Save it, name it, reuse it.

## Frame 13
- status: built · src: compositions/scenes/s13-platform.html · 30.5–33.0
- rules: center-outward-expansion, spring-pop-entrance
- Cream. "One source. *Every platform.*" A 16:9 card (**f07-youtube**) splits out into a 9:16 phone (**f07-tiktok**) and a 4:5 phone (**f07-instagram**). Labels and READY chips.

## Frame 14
- status: built · src: compositions/scenes/s14-proof.html · 33.0–36.5
- rules: counting-dynamic-scale, stat-bars-and-fills
- "The old way vs. *the ERA way.*" TRADITIONAL EDITING 00:00:00 → 05:34:33 (task bars crawling) vs WITH ERA 00:00:00 → 00:06:00 (DONE ✓). "5h 34m → 6m · 55× faster".

## Frame 15
- status: built · src: compositions/scenes/s15-twist.html · 36.5–39.5
- blueprint: typewriter-reveal
- "Every edit you just saw?" types out over **f08-timeline** (the ERA_LAUNCH sequence filling with edits), then "It was edited by *ERA.*" Riser, and the frame bleaches toward white.

## Frame 16
- status: built · src: compositions/scenes/s16-end.html · 39.5–45.0
- blueprint: logo-assemble-lockup
- **Hard flip to cream** on the hit. The ERA mark forms in a drawn circle, slides left, and "era" types out with the orange superscript "AI" (shimmer).
  "Your idea in. *A finished video out.*" The "Start creating →" pill morphs into "eraaistudio.vercel.app". Hold.
