# ERA AI waitlist film "UNLOCKED": credits, licences, sources

Exports (git-ignored): `exports/ERA-WAITLIST-9x16.mp4`, `exports/ERA-WAITLIST-16x9.mp4`. Rebuild: `src/render.sh`.
The film is a demo of what Era AI does. It does not claim that the film itself was made in Era.

## Voice (the founder's own voice, cloned)
- **Clone reference:** `POWER-FIVE/explain/production/vo/founder_raw.wav` (the user's own recording), the clean span 9.00-23.35 s (14.35 s), high-passed at 70 Hz, 24 kHz.
- **Engine: Chatterbox by Resemble AI**, pip package `chatterbox-tts` 0.1.7 (MIT licence), weights `ResembleAI/chatterbox` on Hugging Face (MIT licence):
  English lines with `ChatterboxTTS` (English model), Arabic and Spanish with `ChatterboxMultilingualTTS` (`t3_mtl23ls_v2`). CPU, torch 2.6.0+cpu, Python 3.11 venv.
  Chatterbox adds Resemble's inaudible Perth watermark to its output (by design; it marks the audio as AI-generated).
- **VoiceStudio** (github.com/debpalash/VoiceStudio, AGPL-3.0) was cloned and inspected as the user asked. It was not used to synthesise:
  its default engine (OmniVoice) has CC-BY-NC weights (non-commercial, not allowed for an ad), and on Linux/CPU its engine list has no
  Chatterbox; its only Chatterbox route is `mlx-audio`, which is Apple-Silicon only (`backend/services/tts_backend.py`, `pyproject.toml`
  platform markers). The app is an Electron desktop app; its headless server path runs the same non-commercial default. So the same
  commercially-licensed engine (Chatterbox) was run directly from its pip package, as the brief allows. See `src/tts.py`.
- Verification: every take transcribed with faster-whisper `small` (MIT; CTranslate2 weights of OpenAI Whisper, MIT) and compared with the
  script (`src/vo_check.py`, word error rate 0.00 for every take used; `notes/vo-takes.txt`).
- Kokoro (Apache-2.0) was not needed.

## Generated images and video (Higgsfield, via MCP, user's account)
Balance before: 18.25 credits. Spent: 17.75. Left: 0.50. No retries.
| # | Model | What | Credits |
|---|---|---|---|
| 1 | gpt_image_2_6 (quality low, 1k, 9:16, batch 4) | 4 variations: giant glowing ember-orange jellyfish over a rain-soaked night street (grid for the 9:16 cut; variation 1 is the pick) | 3.00 |
| 2 | gpt_image_2_6 (quality low, 1k, 16:9, batch 4) | the same prompt in 16:9 (grid for the 16:9 cut; baked-in letterbox bars cropped off) | 3.00 |
| 3 | grok_video_v15_lite (720p, 4 s, 9:16), start frame = #1 pick | the still comes alive (AI VIDEO beat, the smash, formats card, a clip) | 4.00 |
| 4 | grok_video_v15_lite (720p, 4 s, 16:9), start frame = #2 pick (cropped, uploaded) | the same for the 16:9 cut | 4.00 |
| 5 | gpt_image_2_6 (quality low, 1k, 9:16) | a surfer silhouette inside a glowing sunset wave | 0.75 |
| 6 | grok_video_v15_lite (720p, 3 s, 9:16), start frame = #5 | the surfer shot (clipping fan, every-format card) | 3.00 |
Prompts are in `notes/higgsfield-prompts.md`. No real people, brands or text in any prompt.

## Footage
- The user's own ERA output, `../concepts/_footage/` (f00-raw-slow, f01-graded, f02-rawwipe, f03-looks, f04-askedit, f07-tiktok, f09-neon,
  f10-mono): shown inside panels and phone cards, never full-bleed. No stock footage is used (no Mixkit or Coverr clips were needed).

## Music
- **"Energetic Upbeat Electronic Dance" by Music for Creators** (freemusicarchive.org/music/fretbound),
  https://freemusicarchive.org/music/fretbound/single/energetic-upbeat-electronic-dance/ , file
  https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks/qyoqI22q4LlyU75JMeJ0hyawImizDRMXEzvOtRQy.mp3 .
  Licence on the track page: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/ (checked 2026-11-30).
  Used from 16.808 s so the track's drop (18.808 s) lands on the film's SMASH at 2.0 s; 126.05 BPM grid; low-passed under the hook and
  removed under the voice-clone reveal; ducked under the voice; faded at the end. No time-stretch or pitch change.
- **Credit line:** "Energetic Upbeat Electronic Dance" by Music for Creators (freemusicarchive.org/music/fretbound), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Edited for length and level.
  (Put this in the post caption / page credits; it is not burned into the film.)

## Sound effects
Only the repo libraries named in the brief: `POWER-MEANING/production/sfx-gen/*.mp3` and `POWER-FIVE/sfx2/*.mp3` (trimmed to onset, pitched, filtered).

## Fonts
Bricolage Grotesque, Inter, JetBrains Mono (SIL OFL 1.1; copies from `../final-launch/assets/fonts`), Noto Kufi Arabic Bold (SIL OFL 1.1, Google Fonts) for the Arabic line.

---

# v3 "UNLOCKED, pushed" (2026-11-30): what is new

Exports (git-ignored): `exports/ERA-WAITLIST-v3-9x16.mp4`, `exports/ERA-WAITLIST-v3-16x9.mp4`. Rebuild: `src-v3/render.sh`.
Same film, same beat order, the same cloned-voice takes, the same music and the same timings as v1 (all reused from v1's work dir); the honesty footer stays.

## Blender 3D hero shots (made for this film, from scratch, headless)
- **Blender 4.5.17 LTS** (GPL; output is ours), Cycles on CPU, OpenImageDenoise (Apache-2.0), RGBA with a transparent film, composited into the HTML film.
  Scene code: `src-v3/build3d.py` (patterns from `POWER-FIVE/explain/src/v5/`), renderer `src-v3/render3d.py`, bloom/WebP `src-v3/post3d.py`.
- Reflections only: Poly Haven HDRI `studio_small_03_2k.hdr` (CC0), from `POWER-FIVE/explain/assets/v5/hdri/`.
- The Era mark geometry is the waitlist favicon (era-waitlist.eraai.workers.dev, three cream bars + one orange bar, 32-unit grid).
- Text on the glass slab and the 7 tool tiles: drawn with the film's fonts (Inter, Bricolage Grotesque, JetBrains Mono; SIL OFL 1.1) by `src-v3/tex.py`.

## Kling clips (generated by the lead, 2026-11-30, kling-video-v3_0_turbo, no watermark, 1 take each, no retries; 220 credits, 86 left)
Prompts are logged in `notes/kling-v3.md`. No real people, brands or text in any prompt. All 24 fps, conformed to 30 fps with ffmpeg `minterpolate` (motion-compensated).
| file | what | where in the film |
|---|---|---|
| jelly9.mp4 (1076x1924, i2v of the v1 9:16 jellyfish still) | "The colossal glowing ember-orange jellyfish pulses and drifts forward over the rain-soaked night city, its long luminous tentacles trailing light through the fog, rain streaking, umbrellas below sway, slow cinematic push-in with slight upward tilt, volumetric light, anamorphic film look, no text" | 9:16 hook reveal (behind the shards) and "Now it moves" |
| jelly16.mp4 (1920x1080, i2v of the v1 16:9 still; 0-3.0 s used, at 0.7x) | the same prompt, "drifts slowly across the... sky... slow cinematic dolly-in" | 16:9 hook reveal and "Now it moves" |
| paint9.mp4 (720x1280, t2v) | "Extreme slow motion macro shot: a thick stream of glossy molten-orange paint pours from above and crashes into a pool of black ink, exploding into a perfect crown splash with flying droplets, dark studio, single hard rim light, ultra crisp detail, commercial product-film look, no text, no logos" | clip card #1 (clipping), 1:1 card (every format), export rail |
| skate9.mp4 (720x1280, t2v) | "Low-angle super slow motion: an anonymous skateboarder in silhouette ollies high over a rain puddle on an empty street at blazing orange sunset, water spray frozen in the air and glowing in the backlight, lens flare, cinematic 35mm look, face not visible, no text, no logos" | clip card #2, 9:16 and 4:5 cards (every format), export rail |
| podcast16.mp4 (1280x720, t2v) | "Cinematic overhead-to-low crane move inside a dark podcast studio at night: two glowing microphones on a desk under warm orange practical lights, a soft haze, a waveform glowing on a monitor in the background, slow dramatic push-in, no people, no text, no logos" | the "one long video" player + timeline strip (clipping), clip card #5, 16:9 card (every format) |
The v1 Higgsfield media still used in v3: the 4-up jellyfish grids (AI image beat) and the surfer (one clip card).

## Sound effects added in v3 (same two repo libraries only; trimmed, layered, pitched, filtered; no synthesis)
- Glass shatter (hook): `POWER-FIVE/sfx2/glass_on_stone.mp3` layered x5 at different pitches + `POWER-MEANING/production/sfx-gen/glass_ring.mp3` pitched up for the falling shards, over `impact_deep` + `braam`; the edge-light ignition is `power_down` reversed.
- Metal lock snap (each unlock): `sfx-gen/stamp.mp3` pitched up + `sfx-gen/mouse_click.mp3` pitched down + a high `glass_ring` spark tick (+ v1's softer `success_sting`).
- Heavy slam (7/7): `sfx-gen/impact_deep` + `braam` + `sfx2/fail_thud` (pitched down) + `sfx2/box_lid_set_down` (pitched down), seven `whoosh_fast` for the tiles.
- Mix: voice held >= 12 dB (RMS per phrase) over music + effects together (`notes/mix-report-v3.txt`); -14 LUFS, true peak <= -1 dBTP.

---

# v4 (2026-12-01): refinement of v3

Exports (git-ignored): `exports/ERA-WAITLIST-v4-9x16.mp4`, `exports/ERA-WAITLIST-v4-16x9.mp4`. Rebuild: `src-v4/render.sh`. Notes: `notes/README.md` (v4).
No new media and no paid generation: the same cloned-voice takes, music (CC BY 4.0, credit line above), Higgsfield/Kling clips, user footage, fonts
and HDRI as v3. The Blender shots were re-rendered from the same scene code with v4's material/framing fixes. Sound effects are still only from
`POWER-MEANING/production/sfx-gen` and `POWER-FIVE/sfx2` (re-spotted for the edit steps, the clone card and the end card). The end card carries no
URL (the waitlist link goes in the account bio); the honesty footer stays.
