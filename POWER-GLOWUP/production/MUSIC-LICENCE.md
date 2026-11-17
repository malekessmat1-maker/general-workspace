# Music and other audio sources

## Music (both versions A and B)
- Track: **"Memory Cache Reset"** by **Aldous Ichnite**, from the album *Echoes in the Code*
- Source: https://freemusicarchive.org/music/aldous-ichnite/echoes-in-the-code/memory-cache-reset/
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Attribution line (use in the post caption / description):
  `Music: "Memory Cache Reset" by Aldous Ichnite (freemusicarchive.org), licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0/). Edited (cut, filtered intro, level).`
- Use: 130 BPM; film beat 0 (2.2 s, the first cut of the barrage) = source beat at 3.361 s (film t = source t - 1.161).
  The first 2.2 s are the track faded in from silence through an opening low-pass (the build). In B the music stops dead at the
  silence and re-enters at source 34.288 s (a downbeat after the track's breakdown) for the closing lines.
- Saved file: production/audio/music/memory-cache-reset.mp3 (not committed).

Considered and not used: Alex Morgan "Phonk Drift Racing Montage" (CC BY 4.0, FMA) was picked for the earlier brief and is still in production/audio/music.

## Apollo 11 audio (version B)
- Neil Armstrong, Apollo 11, 20 July 1969: "That's one small step for man ... One giant leap for mankind."
- Source: NASA, https://www.nasa.gov/wp-content/uploads/2015/01/590331main_ringtone_smallStep.mp3
- Licence: NASA audio is not copyrighted (US Government work, public domain); NASA media guidelines: no endorsement implied.
- Processing: gentle denoise (ffmpeg afftdn nr=6) and level only. The ~3.1 s pause between the two halves of the line was shortened to ~1.3 s;
  the words themselves are untouched. The file's preceding "I'm going to step off the LM now" is not used.

## Sound effects
Recorded-style library re-downloaded from the existing ElevenLabs flow (no new generation): keyboard_typing, tv_off, whoosh_fast,
camera_shutter, impact_deep, dust_gust, glass_ring, mouse_click, riser_short, impact_punch. No synthesized effects.

## v2 additions
- B's bridge plays ~1.75 s of POWER's own finished edit (level-complex-full.mp4, from 1.0 s) with its own audio. POWER portfolio material (spec edit); the speaker is not named. The burned-in name tag in the top-left of level-complex frames is blurred out in v2.
- Effects in v2: same library (camera_shutter and mouse_click trimmed to 40-90 ms as cut ticks, keyboard_typing re-cut, riser_short into B's stop, impact_deep under A's breaths). No new sources, no synthesis.
- Background removal used the rembg tool (MIT) with the IS-Net general-use weights (isnet-general-use.onnx, rembg release v0.0.0 on GitHub), run locally; no media sent anywhere.
