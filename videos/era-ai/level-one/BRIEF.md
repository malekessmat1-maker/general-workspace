---
workflow: general-video
flow: automation
storyboard: no
message: "ERA turns your idea into a finished video — the all-nighter becomes Level 1, beaten in minutes."
destination: launch film (web / social, 16:9 master)
aspect: "16:9"
length: "~62s (60s film + 3s post-credit stinger)"
language: en
audience: creators, YouTubers, social teams, agencies
---

# ERA AI — "LEVEL ONE" (first-person launch film)

Script: `../script-pov/SCRIPT.md` (followed beat for beat).

## Intent
A first-person (POV) short. An exhausted editor at 2:47 AM is pulled through his monitor into a
video-game world built from an editing timeline. ERA (an orange spark — the playhead) teaches him
seven abilities, he beats the RENDER BAR boss, and returns to his desk at 03:01 with the video done.
User asked for it to be "real, remarkable, and fire".

## Production constraints (from the coordinator)
- NO paid AI services. Everything is real-time 3D in HyperFrames + Three.js, using only free / open-source assets
  (three.js MIT, WebXR generic-hand models MIT) plus procedural geometry, procedural textures and real ERA footage.
- No GPU: WebGL runs in SwiftShader. The 3D layer renders at 1280x720 inside a 1920x1080 composition;
  the HUD / cards / type are HTML at full 1080p.
- Audio is synthesised (numpy + ffmpeg), mixed to -14 LUFS, true peak <= -1 dBTP, AAC.

## Rules (absolute)
- The camera is his eyes. We never see his face or body — only his hands (cel-shaded game hands,
  fingerless black gloves, glowing ERA-orange knuckle strip).
- ERA speaks only in light-written text from the spark. No voice-over.
- Palette: charcoal #12110F / black #0A0A0A, ERA orange #FF5A1F (deep #B8340A), cream #F3F0E8.
- Type: Bricolage Grotesque (display), JetBrains Mono (HUD), Instrument Serif italic (accent), Inter (body).

## Assets
- Real ERA output clips: `../concepts/_footage/` (no speech) — used as textures on monoliths / monitors.
- Fonts + GSAP: reused from `../remarkable/assets/`.

## Deliverable
`era-level-one.mp4`, 1920x1080, 30 fps, H.264 + AAC, < 40 MB.
