---
workflow: general-video
flow: automation
storyboard: no
message: "One raw clip in, one continuous dive through everything ERA adds: captions, motion, colour, every format, no timeline grind. It was all inside ERA."
destination: 16:9 launch film (web / X / LinkedIn / YouTube)
aspect: 1920x1080
language: en
length: 30s
audience: creators, YouTubers, podcasters, social teams, agencies
---

# ERA AI: "INFINITE ZOOM — ONE TAKE"

## Intent
A ~30 s launch film for **ERA AI** (eraaistudio.vercel.app), an AI motion and video-editing studio: describe or upload, and ERA returns a finished
edit with captions, motion and brand colour. **No cuts.** One continuous camera dive that starts on Malek's raw clip in a black void.
Every zoom lands inside a detail that opens into the next ERA capability, then the camera rockets back out through every layer and we find out
the whole journey lived inside the orange superscript "AI" of the era wordmark. Hard flip to cream, end card, CTA.

Concept angle (one sentence): *ERA is not a feature list, it is one unbroken move from raw to finished, and every capability is hiding inside the last.*

New concept: it does not reuse the beats or headlines of the previous ERA launch cuts (no pain hook, no prompt box, no card wall, no giant-word interstitials).

## Assets
- Footage: ONLY the shared pack `../_footage/` (silent, no speech). `scripts/prep_footage.sh` retimes and crops what is used into `assets/footage/`
  and pulls posters and timeline thumbnails into `assets/posters/`.
- Fonts + GSAP: copied from `../../launch-v2/assets/` (Bricolage Grotesque, Instrument Serif Italic, Inter, JetBrains Mono, gsap.min.js). Nothing loads from the network.
- Audio: `scripts/make_track.py` (numpy + ffmpeg), derived from launch-v2's generator, rebuilt around the camera curve (it parses the camera knots out of `index.html`).

## Decisions (made autonomously; the user was unavailable)
1. **Route:** `general-video` (custom one-take footage remix). Built as ONE composition: there are no scene cuts, the whole film is a single
   camera function, so the layers cannot live in separate sub-compositions (they are all on screen at once, nested inside each other).
2. **Camera maths:** each layer is a 1920×1080 world. Layer k+1 lives inside a detail of layer k via a similarity map `q → A·q + B`
   (A = r·e^{iθ}: scale + a small rotation, so every dive spirals slightly). The camera is a single scalar `u(t)` (u = k means layer k exactly fills
   the frame). Within a segment the view is the one-parameter zoom about the map's fixed point, `x* + A^{-f}(p − x*)`, i.e. a true
   exponential scale; neighbouring segments are blended over ±0.15 u so the zoom centre never kinks. `u(t)` is a monotone cubic (PCHIP)
   through beat-aligned knots, plus a custom expo curve for the pull-out. Everything is computed from timeline time in one GSAP proxy tween → seek-safe.
3. **Matched transitions:** the child layer is clipped to its detail's shape (circle / ellipse) sized to circumscribe its frame, so the portal
   covers the screen exactly when the child arrives. The detail's face (orange dot, sticker, swatch, playhead) is a cap inside the child that
   crossfades away at the same screen position. Moving details (sticker pop, ring spin, playhead travel) are stand-ins in the parent until they
   settle, then the identical cap takes over.
4. **Motion blur:** speed-driven blur on the world container plus radial speed streaks centred on the dive's fixed point (there is no render-side
   motion blur in HyperFrames, and frame blending would triple a 1-worker render). Depth parallax: lines and stickers sit on depth wrappers
   that scale faster than their layer.
5. **Footage handling:** the D we dive into is the real burned-in ERA caption "FINDING CLIENTS" from f04; the clip is held on its last
   FINDING CLIENTS frame (prep script) so the letter never changes under the camera. The pull-out flies back past poster stills of each clip
   (video windows have closed by then).
6. **Palette:** charcoal/black void, ERA orange #FF5A1F as the single glow; cream #F3F0E8 only after the hard flip. Orange text on cream uses
   #C8430E for contrast; the palette ring is product content (ERA's brand palettes), kept small.
7. **Sound:** no voice exists; music-and-SFX design only: rising drone + pulse, an air layer whose band-pass pitch follows the zoom speed,
   a soft hit at every layer arrival, a reverse-whoosh rocket on the pull-out, hit + shimmer on the flip. −14 LUFS, ≤ −1 dBTP, AAC.
8. **Render:** 1 worker (shared 4-CPU box, no GPU). Intermediates in `renders/`.
