# POWER-EXPLAIN v5: "THE P", made in Blender

Client, after v4: "use blender this time and make an iconic real video".
Same film purpose: explain who POWER is, what it does, and its mission, driven by the founder's own recorded voice.
All of `POWER-FIVE/COMMON.md` and `POWER-FIVE/explain/BRIEF.md` still apply, unless this brief says otherwise: crops, no claims, no client names, licences, reading size, kill renders by PID, commits.

## What stays
- The founder voice, exactly as edited for v3/v4: `production/vo/voice_v3_edit.wav` (git-ignored).
  - The cleaning chain and edit are in `src/v3/voice.py` and `production/v3_voice_edit.json`.
  - If the wav is missing, rebuild it from `founder_raw.wav` with those scripts.
  - Never change, add or reorder words.
- The word timings `production/v3_words.json` and the caption sync rule: 0 early words, verified with `src/v4/capcheck.py`.
- The v4 caption style (Montserrat 900, yellow key words, full-screen slams) may be reused as a 2D overlay.
  - Better: make the key words physical 3D objects in the scene (see below), with a light 2D word-by-word subtitle line for everything else.

## The idea: one iconic object, one world
A photoreal, monumental POWER P-mark stands in a vast dark studio, like a cinematic product film for a monolith.
- It is glossy red lacquer, with brushed-metal bevels and the white dot as a polished sphere.
- It is lit by a real HDRI (Poly Haven, CC0) plus a hard key and rim lights, over a wet black reflective floor with light haze/volumetric beams.
- Real PBR textures from ambientCG (CC0).
- Every line of the voice is a camera move around or into this object, and every service happens physically:

| Voice line | What happens |
|---|---|
| "We're POWER." (frame 1) | The camera is already in motion: a low macro sliding along the lacquer edge, then a fast pull back. The mark lands with a heavy physical impact, dust and a shockwave across the wet floor. Huge and iconic from the first frame. |
| "let me tell you exactly what we do / content production studio" | The camera orbits. The faces of the monolith are screens (emissive video textures) playing POWER's real edits (portfolio clips) with real reflections on the lacquer and the floor. |
| "impossible to scroll past" | An endless vertical wall of phone-shaped panels scrolls past the camera at speed (feed), and slams to a stop on one panel playing POWER's edit. "IMPOSSIBLE" as 3D extruded letters drops in and lands with rigid-body physics. |
| "No footage yet? We write the idea, the hook, and the script." | A single sheet of paper floats in a spotlight. Typed words appear on it (rendered text texture), then the paper folds into the shape of a phone screen. |
| "Got footage? We edit it." | A raw clip (robert-raw / iman-raw) on a floating flat panel is sliced by a laser-thin red light into pieces, and they re-assemble as the finished edit (robert-edit / iman-luxury) with the grade snapping in. EDIT in 3D. |
| "Long form for YouTube and podcasts" | A wide 16:9 cinema-sized slab playing a POWER long-form edit. |
| "Short form for reels, tiktoks, and shorts" | The slab physically rotates 90° into a tall 9:16 slab. Then three 9:16 slabs land one per word, like dominoes (luke-edit, vertical crops of other edits). |
| "We add the motion graphics, the captions, and the 3D." | Extruded 3D words and caption chips fly in and orbit the mark. "3D" rendered as a real chrome object. |
| "We plan what to post, when to post" | Seven slabs (MON-SUN) line up on the floor like a calendar; tiles drop into days. |
| "and we can even post it for you" | Tiles shoot upward as light trails into the dark. |
| "Just send it raw. First edit in 24 hours with unlimited revisions" | Fast: a raw clip panel slides into the monolith. A ring of 24 light-ticks sweeps around the floor. Panels V1, V2, V3… flick past like a deck and end on ∞ as a chrome object. |
| "because our mission is simple." | The world goes quiet: haze, a single beam on the mark, slow push-in. |
| "No good idea should ever die in the edit." | Huge 3D words. DIE shatters (cell fracture) and the pieces fall in slow-mo, then the music drops. |
| "We're POWER. PowerStudios.Online. Send us your footage." | Final hero pull back to a wide iconic shot of the monolith with its red dot. "powerstudios.online" as large clean type (2D overlay is fine, it must be razor sharp and >= 120 px). Hold >= 2.5 s after the last word. |

Picture language: anamorphic feel (2.39:1 letterbox welcome, but key text stays inside the safe area), real depth of field, motion blur, film grain, subtle chromatic aberration, bloom/glare.
The 2D overlays (subtitle line, URL, small labels) are composited after the render.

Use POWER's real edits as video textures: the usual crops apply (no IAG MEDIA sign, level-complex top cropped, no third-party logos or price captions, no names).
Stock footage is not needed this time; the world is Blender.

## Sound
- The founder voice on top, at least 12 dB over music and SFX while speaking.
- Music: something more cinematic and iconic than the trap beat. Hybrid trailer / epic electronic with a big drop, CC BY or CC0, not previously used (check COMMON.md and every MUSIC-LICENCE.md). Detect the beat grid and cut the camera's hits to it.
- Heavy real impacts for the landings (sfx-gen impact_deep / impact_punch / braam), glass and metal for the shatter, whooshes for the camera moves, from `POWER-FIVE/sfx2/` and `POWER-MEANING/production/sfx-gen/` only. Never call a generate tool.
- -14 LUFS, true peak <= -1 dBTP.

## Blender, on this machine
- Blender is not installed. Download the official Linux build (e.g. Blender 4.2 LTS or newer) from download.blender.org into `/home/user/tools/blender/`, not into the repo, and run it headless: `blender -b -P script.py`.
- The scene is built entirely from Python scripts in `POWER-FIVE/explain/src/v5/` (scene build, animation from the word timings, render). The .blend is regenerated by the script and not committed.
- The machine is 4 CPUs with no GPU and 15 GB RAM, and nothing else is running.
- First benchmark one representative frame in both engines and choose:
  - Cycles CPU: low samples (16-48) + OpenImageDenoise, light paths trimmed, adaptive sampling.
  - EEVEE (Next) via software GL, if it works headless.
- Budget: the whole render must finish within about 3.5 hours of wall time. If it doesn't fit at 1920x1080 30 fps, reduce cost in this order:
  1. samples / bounces
  2. volumetrics, replaced with a cheap haze card
  3. render at 1600x900 and upscale with a sharp filter
  - Never drop the frame rate.
- Render frames to `/dev/shm/five-explain5/` as they go, resumable (skip existing frames).
- Run render chunks in the background with nohup. The container can restart, so `src/v5/render.sh` must rebuild and resume.
- Bake the rigid-body and cell-fracture sims inside the build script; the Cell Fracture add-on ships with Blender as "object_fracture_cell", or fracture procedurally.

## Deliverable
`POWER-FIVE/explain/exports/POWER-EXPLAIN-16x9-v5.mp4` and a copy in `POWER-FIVE/exports/`. 1920x1080, 30 fps, about 43 s, under 25 MB (cap the bitrate). Keep v1-v4.

QC as always:
- the 1 fps sheet plus a 5 fps sheet of 0-6 s, both looked at
- ebur128
- freeze/black detect
- the caption-early check
- voice-over-music measurement
- flash count under 3 per second
- licences (HDRIs/textures in production/ASSET-SOURCES.csv, music in MUSIC-LICENCE.md)

Commit and push source only.
