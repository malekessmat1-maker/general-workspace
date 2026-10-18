---
title: "FIVE STARS" (unofficial GTA VI fan-concept spot)
message: "Five stars: Vice City escalates from golden calm to full chaos, then the title lands."
mode: autonomous
canvas: 1920x1080
fps: 24
duration: 15.0
bpm: 160 (felt half-time, 80) — chosen so every beat is exactly 9 frames at 24 fps and the star beats land on 3 / 6 / 9 s
---

# FIVE STARS — storyboard

**Concept.** The wanted level is the metronome. Five original white stars (top right, inside the 2.39:1 picture
area, like a game HUD but drawn from scratch) light up one per section. Each star raises the heat: the cutting rate
doubles, the grade goes from golden to neon, the music adds a layer, the camera starts to shake. Star five slams,
the picture cuts to true black and true silence for one beat, then an original sunset-gradient "VI" title builds.

**Grid.** Beat b = 0.375 s (9 frames). Bar = 1.5 s. Stars: ★1 0.75 s · ★2 3.00 s · ★3 6.00 s · ★4 9.00 s · ★5 11.25 s.
Black + silence 11.625 → 12.0. Title 12.0 → 15.0.

**Look.** One grade family: teal shadows, magenta-leaning neon mids, sunset highlights (scripts/cut_footage.py:
GOLD, NIGHT, DUSK, SEA). Halation baked on neon and highlights. 2.39:1 letterbox (138 px bars) for the whole
montage, removed for the title. Film grain (seeded SVG noise jitter), generated light leaks and anamorphic streak
flares on the calm and neon beats, directional motion blur on whips (SVG feGaussianBlur "X 0", recipe
`motion-blur-streak`), chromatic aberration baked into every chaos shot plus RGB-split hits on the HUD
(`chromatic-glitch`), seeded camera shake that grows with the star count.

**Type.** Anton (condensed display, OFL) for "VI" / "VICE CITY" / date; Inter for the small lines.
"VI" = our own design: huge condensed numerals filled with a sunset gradient cut by horizontal retro-sun slits,
neon magenta rim glow. Not the official logo, not the official font.

## Frame 1 — ★☆☆☆☆ "Welcome back." (0.000 – 3.000)
status: built
src: index.html#act1
rules: spring-pop-entrance (star 1), ambient-glow-bloom (light leak), kinetic-beat-slam (none yet: calm)
- 0.000–1.500 s01-sunset (Mixkit 2168): pink-orange sky over the sea, palms; slow push-in (scale 1.04 → 1.10).
- 0.750 ★1 lights (soft ping). 0.90 "Welcome back." fades up lower-left in small spaced Inter.
- 1.500–2.250 s02-fronds (44504): palm fronds over a golden sea, drift right.
- 2.250–3.000 s03-palm (1191): one palm trunk silhouetted against the sun.
- Audio: warm detuned pad, ocean wash, a distant siren far back in the mix.

## Frame 2 — ★★☆☆☆ Night falls in one cut (3.000 – 6.000)
status: built
src: index.html#act2
rules: spring-pop-entrance (star 2), ambient-glow-bloom (anamorphic flare on the neon)
- 3.000 MATCH CUT: the glowing orange palm trunk → the orange vertical HOTEL neon (41154) igniting on the drop.
  Same colour, same vertical line, nearly the same screen x. ★2 + the beat (808, kick, clap) kicks in.
- 3.750 s05-headlamp (49, src 4.4 s): a red roadster headlight burning white (anamorphic streak through it).
- 4.500 s06-vacancy (41155): rainbow neon tubes and a VACANCY sign.
- 5.250 s07-club (832): club haze, beams, crowd from behind (no faces).

## Frame 3 — ★★★☆☆ Pursuit (6.000 – 9.000)
status: built
src: index.html#act3
rules: motion-blur-streak (whips), spring-pop-entrance (star 3)
- Quarter-note cuts, speed-ramped in the cut script, whip pans on alternating cuts:
  6.000 s08-trails (4240, 2x) → 6.375 s09-needle (64, 3x, rev needle) → 6.750 s10-bokeh (44702) + generated
  red/blue police strobe → 7.125 s11-boat (5006, aerial wake, 2.5x) → 7.500 s12-cash (18296) → 7.875 s13-sidecar
  (50992) → 8.250 s14-pov (42039) → 8.625 s15-tunnel light trails (4067).
- Audio: siren-like portamento lead enters, 16th arps, hats.

## Frame 4 — ★★★★☆ Chaos (9.000 – 11.250)
status: built
src: index.html#act4
rules: chromatic-glitch, motion-blur-streak, spring-pop-entrance (star 4)
- 9.000 c01-heli (4193) with a generated searchlight cone sweeping, then eighth-note cuts (4/5 frames alternating):
  rain on neon (4331), rain window + red light (2846), night drive (50990), city aerial (49846), burning cash
  (18303), bridge traffic (40), roundabout (50998), neon lips (41157), redline needle (64), marquee bulbs (4246).
- CA baked into every shot, shake amplitude doubles, police strobe flashes, riser and snare roll accelerate.

## Frame 5 — ★★★★★ SLAM (11.250 – 12.000)
status: built
src: index.html#act5
rules: kinetic-beat-slam (star 5 slam), chromatic-glitch (HUD split)
- 11.250 c12-slam (2026): the tunnel mouth blows out to white. ★5 SLAMS (scale 3 → 1, white flash, all five stars
  flash), biggest impact + shake.
- 11.625 HARD CUT to black. True digital silence until 12.000 (documented intentional black).

## Frame 6 — Title (12.000 – 15.000)
status: built
src: index.html#title
rules: titlecard-reveal, gradient-text-sweep, kinetic-beat-slam
- 12.000 title hit: "VI" slams in (scale 1.25 → 1, blur 20 → 0), sunset gradient sweeps through the slits; five
  lit stars above it; small "GTA" spaced caps above the numerals. Reverb tail.
- 12.750 "VICE CITY" tracks in (letter-spacing 0.9em → 0.32em), neon pink-cyan.
- 13.500 "11.19.26" in Anton; "Unofficial fan concept. Not affiliated with Rockstar Games." in small Inter at the
  bottom, fully legible from 13.6 to 15.0.
