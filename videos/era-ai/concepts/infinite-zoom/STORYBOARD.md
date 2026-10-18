# STORYBOARD: INFINITE ZOOM — ONE TAKE (30.0 s, 30 fps, 120 BPM grid)

One composition (`index.html`), one camera. `u` = layer depth (u = k: layer k fills the frame). Times are film seconds; every arrival is on a beat.
Motion citations (from `/hyperframes-animation` rules + `/hyperframes-keyframes`): continuous log-scale camera (keyframes: smooth multi-state zoom / pose ladder),
portal crossfade at matched screen position (match-cut handoff), word-stagger reveal for kinetic lines, back-out pop for stickers/pill, FLIP-style pill morph.

## Frame 0: L0 RAW, the void
status: built
src: index.html#L0
- 0.0–3.5 (u 0 → 1). Black void. Malek's raw, dull clip (raw.mp4 = f00) on a small card with mono labels "RAW_TAKE_01.MOV · UNGRADED".
- Particles drift in and gather into one orange dot on his frame (0.2–1.5); the dot pulses twice (1.6, 2.1).
- Line: "it starts *raw.*" (word reveal 0.5–1.2).
- 2.5 → 3.5: the dive accelerates into the dot (x79 in one second), spiral −10°, speed streaks + blur.

## Frame 1: L1 CAPTIONS, inside the dot
status: built
src: index.html#L1
- Inside the dot: the real ERA caption edit (captions.mp4 = f04) "FINDING / CLIENTS", then "THE HARDEST", "PART OF SALES", then "FINDING CLIENTS" again.
- Arrives 3.5 (hit). Line: "captions that *land.*"
- 6.0 → 7.0: dive into the counter of the **D** in FINDING (ellipse portal, orange rim light, spiral +12° matching the italic slant).

## Frame 2: L2 MOTION, the lens is a motion card
status: built
src: index.html#L2
- A tilted 3D card playing the neon caption look (neon.mp4 = f09), punch zoom on the beat (8.5), stickers pop around it (7.4–8.2):
  colour-wheel sticker, "NEW LOOK" burst, "POP-UPS · STICKER" chip.
- Arrives 7.0. Line: "motion that *hits.*"
- 9.5 → 10.5: dive into the colour-wheel sticker (spiral −15°).

## Frame 3: L3 COLOUR, the sticker is a palette ring
status: built
src: index.html#L3
- A ring of ERA brand palettes (Ember, Signal, Pastel Pop, Night Drive, Earth, Mono) around a frame of the raw clip.
- 10.8–12.4 the ring turns and a conic sweep regrades the frame raw → ERA grade (raw.mp4 → graded.mp4 = f00 → f01); the world tint warms.
- Arrives 10.5. Line: "your colours, *every frame.*"
- Ember settles at upper right, 13.0 → 14.0 dive into the Ember swatch (spiral +18°).

## Frame 4: L4 FORMATS, the swatch is a phone
status: built
src: index.html#L4
- 9:16 phone playing the vertical edit (vertical.mp4 = f07-tiktok) flanked by a 16:9 frame (wide.mp4 = f07-youtube) and a 1:1 frame (square.mp4 = f10 crop).
- Arrives 14.0. Line: "every *format.*" The orange playhead travels the phone's progress bar and parks.
- 16.5 → 17.5: dive into the playhead dot.

## Frame 5: L5 TIMELINE, the playhead is ERA's
status: built
src: index.html#L5
- The dot opens on a vertical orange line: ERA's playhead on an endless timeline (thumbnails, caption / motion / hybrid chips, waveform) speeding past.
- Arrives 17.5. Line: "zero timeline *grind.*" Timecode spins.

## Frame 6: PULL-OUT, the rocket
status: built
src: index.html#camera
- 19.75 → 21.9: the camera rockets back through L5 → L4 → L3 → L2 → L1 → L0 (about 23 e-folds of zoom in 2.15 s, peak ~11 layers/s), heavy streaks.
- L0 shrinks into the orange superscript "AI" of the era wordmark, drawn in orange light on black (Zoro light-built logo).

## Frame 7: END CARD, hard flip to cream
status: built
src: index.html#Lend
- 22.0 HARD FLIP to cream (hit + shimmer): "era" charcoal + "AI" orange.
- 23.0 "Your idea in. *A finished video out.*"  24.6 pill "Start creating →"  26.5 morphs into "eraaistudio.vercel.app". Hold to 30.0.

## Sound cue sheet (scripts/make_track.py)
drone + pulse 0 → 19.75 (rising); air layer pitch = zoom speed; soft hits at 3.5, 7.0, 10.5, 14.0, 17.5; reverse-whoosh rocket 19.75 → 21.9;
silence 21.9–22.0; flip hit + shimmer 22.0; pill pop 24.6; morph swish 26.5; tail fade to 30.
