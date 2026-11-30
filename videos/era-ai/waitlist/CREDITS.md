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
