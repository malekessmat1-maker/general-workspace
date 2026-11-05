# POWER: 45 s brutalist kinetic typography reel (client brief, verbatim intent)
Client: POWER (premium content production studio: editing, motion, growth). Logo: the P-mark (path below). Brand red in this reel: #FF1A2A.

Concept (my choice of idea, per the client "u choose the idea"): **"The video is the proof."** A hype reel that's pure motion design. Every scene shows off what POWER builds (kinetic type, UI, 3D camera), and the reveal is POWER. The brief's hero word "KATANA" becomes **POWER**, and the terminal line becomes `> power --edit --motion --growth --output video.mp4`.

## 1. Design system
- 9:16, 1080×1920, 60 fps, 45 s = 2700 frames. (A 16:9 version can follow.)
- Palette: base dark #080808 (matte carbon), base light #F4F4F6 (industrial off-white), accent #FF1A2A (crimson hazard red), secondary #222222 (grid/wireframe grey).
- Type: ultra-heavy neo-grotesque/brutalist display. The brief names Helvetica Now Black / Impact / Druk Wide (commercial), so use OFL stand-ins: Anton (condensed, Impact-like) plus Archivo Black (or Inter Black) for wide stacks. Technical monospace: JetBrains Mono (OFL) for counters, timestamps, HUD labels and terminal code. Log the licences.
- Textures and overlays: orthographic grid floor and ceiling with a receding vanishing point. AE/motion-tool UI: null-object crosshairs, bezier handles, timeline scrubber, keyframe diamonds, layer bounding boxes. Camera HUD: framing brackets, aperture values, `[● REC 00:XX]`, subtle chromatic aberration on fast moves.

## 2. Motion rules
- Aggressive overshoot and snappy deceleration: cubic-bezier(0.16, 1, 0.3, 1) or a punch ease-out.
- Motion blur: high shutter (180–240°) on whip pans and fast tracking expansions (sub-frame accumulation).
- Glitch: a 1–2 frame RGB split on impact frames and cuts.

## 3. Scenes (seconds → frames @60)
1. **0–5 s (f0–300), cold open, off-white:** a massive stacked "NO / FUCKING / WAY.", with NO and WAY. in matte black and FUCKING in an expanding red box with inverted white text. Instant zoom slam with a 2-frame RGB shift, a micro camera rumble on the beat, and red "! ! !" popping out at the corners with spring physics. (Keep the middle word a single variable, PROFANITY_WORD, so a TikTok-safe "F*CKING" variant can be rendered.)
2. **5–10 s (f300–600), dark room pulse:** #080808 with a pulsing red radial gradient. "OKAY." in ultra-wide tracking, white with a heavy red outer glow; `[STATUS: RENDERING MOTION GRAPHS...]` below in red mono (typed in). A fast scale-pulse; bokeh particles drift toward the camera; the red period beats like a heart.
3. **10–16 s (f600–960), 3D grid tunnel and UI layers:** a receding wireframe floor and ceiling. "CAN YOU BELIEVE THIS?" split across staggered z-depth planes. Floating AE UI panels: timeline layers, chips `[Layer 01: Pre-comp]` and `[Layer 02: Adjustment]`, animated keyframe diamonds, and a cursor clicking a bezier handle. A fast 3D dolly down the centre, passing between the words with a depth-of-field rack focus.
4. **16–22 s (f960–1320), kinetic interrogation, off-white:** "AND BEFORE YOU ASK" left-pinned, staggered black bold. Oversized 3D "?" marks fall from above, bounce rigid-body style and cast sharp drop shadows. A fast downward camera whip follows them, then a diagonal red slash mask wipes to the next scene.
5. **22–28 s (f1320–1680), hero brand and laser slicing:** a dark matrix grid with drifting horizontal laser beams. Hero "POWER" inside a glowing pill outline with tech corner brackets (and the P-mark). A horizontal light flare slashes across the letters, briefly lighting technical schematics behind. A slow dimensional 3D rotation, then an explosive forward zoom wipe straight through the "O" of POWER.
6. **28–34 s (f1680–2040), solid #FF1A2A:** "S T R E T C H" in black with a target HUD reticle (rotating 0–360° degree ticks, compass lines). The text scales horizontally to 300% with scanline trails, snaps back elastically, and morphs into a centred block "THE ANIMATION".
7. **34–40 s (f2040–2400), rapid-fire breakdown:** the background flashes between #080808 and #F4F4F6 every 0.8 s, with keyword flashes synced to staccato SFX. 34–36 s "LAYERS" (null bounding boxes and anchor points); 36–38 s "SPEED GRAPH" (a neon red bezier graph-editor line drawing on); 38–40 s "PURE CODE" (scrolling terminal text and binary). Strobe quick-cuts and instant scale-snaps.
8. **40–45 s (f2400–2700), climax and terminal outro:** dark carbon. "ARE YOU KIDDING ME?" inside a spiky 12-point pop-art starburst sticker in neon red: a hard slam with screen vibration, then the starburst collapses into a minimal black terminal window: `> power --edit --motion --growth --output video.mp4` typed, with a blinking cursor. Then the P-mark and "POWER" flash in the terminal's last line (subtle), and a fade to black at exactly 45.0 s (f2700).

## 4. Implementation
- Give all timing as frame values at 60 fps (2700 total), in one cue sheet (src/cues.json).
- Reusable motion components: `KineticText` (letter-spacing, skew, mask reveals), `PerspectiveGrid` (camera z travel), `UIOverlay` (HUD brackets, keyframes, cursors).

P-mark SVG (viewBox 0 0 100 100, evenodd): M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z

## Sound
- SFX: ONLY the client's pack at ../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK/ (read CLAUDE_START_HERE.md and the docs; use its engine and rules; build the event timeline from our cue sheet). Never synthesise our own SFX.
- Music: an original synthesised, aggressive, high-energy beat (about 140–150 BPM, punchy kick, sub, snare and claps, stabs) with every scene change on a downbeat. No VO. −14 LUFS, ≤ −1 dBTP.
