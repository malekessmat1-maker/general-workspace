---
workflow: general-video
flow: automation
storyboard: no
message: "Every video starts as an empty timeline — ERA fills it for you: captions, motion, colour and music, in minutes, not hours."
destination: 16:9 launch film (web / X / LinkedIn / YouTube)
aspect: 1920x1080
language: en
length: 30s
audience: creators, YouTubers, podcasters, social teams, agencies
---

# ERA AI concept film: "THE EMPTY TIMELINE"

## Intent
A ~30 s original launch film for **ERA AI** (eraaistudio.vercel.app). The editing timeline is the world: a cinematic fly-through of a 3D timeline
floating in a black void. It starts empty (V1, V2, A1, CC and a grey playhead blinking at 00:00:00:00), a raw clip drops onto V1, and ERA arrives
as a glowing orange playhead that fills the timeline at high speed on the beat (captions, motion, grade, music, keyframes). The camera pulls up
to a top-down view of the finished timeline, which collapses into one preview window (16:9 → 9:16), then the tracks fold into the era mark
(the logo is literally stacked tracks plus a playhead), and a hard flip to cream lands the end card.

New concept: no beats or headlines from the user's earlier ERA launch cuts ("You hit record", "the real work", prompt box, card wall, giant words) are reused.
Only the brand-mandated end-card lines are shared ("Your idea in. A finished video out.", "Start creating", the URL).

## Assets
- Footage: only `../_footage/` (shared pack, no speech). Transcoded into `assets/footage/` by `scripts/prep_footage.sh` (short GOP, no audio, ping-pong loop of f00 for the V1 block).
- Fonts and GSAP copied from `../../launch-v2/assets/` (Bricolage Grotesque, Inter, JetBrains Mono, Instrument Serif Italic). Nothing loads from the network.
- Music and SFX: synthesised by `scripts/make_track.py` (numpy + ffmpeg, adapted from launch-v2's generator), mixed to −14 LUFS / ≤ −1 dBTP.

## Decisions (made autonomously; the user was unavailable)
1. **Route:** `general-video` (custom brand film built from a footage pack).
2. **Camera:** one continuous CSS-3D rig (perspective 1100 px; roll → tilt + dolly → yaw → pan) drives the whole timeline world. Every camera value is a pure
   function of time (Catmull-Rom through keyframes plus a seeded shake), driven by one master tween, so seeking is deterministic.
3. **Beat grid:** 120 BPM (beat 0.5 s). Near-silence 0–4 s, thud at 4.0, ERA's playhead hits at 7.0 and the groove starts; every block lands on an 8th note,
   and the audio reads the same block schedule (the `BLOCKS` JSON in the world scene) so each landing gets a snap.
4. **Palette:** charcoal/black void, ERA orange `#FF5A1F` as the single glow (ERA's playhead, rim light, trail). Block colours echo ERA's type dots: orange (pop-ups),
   red `#E5484D` (full motion), blue `#4F7BFF` (hybrid), cream caption blocks. The grey playhead is ERA-less (`#8A857C`). Cream `#F3F0E8` end card; orange text on cream uses `#C8430E` for contrast.
5. **Type:** Bricolage Grotesque headlines with an Instrument Serif italic orange accent word; JetBrains Mono for timecodes, track labels and block tags.
6. **Footage is always inside the world** (V1 clip block, ERA's program monitor, floating preview cards, the final preview window) and never plays full-screen.
7. **No voice.** The pack has no speech; Malek's words exist only as ERA's burned-in captions, which the caption blocks echo ("finding clients", "the hardest part", …).
