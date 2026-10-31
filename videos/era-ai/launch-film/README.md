# era AI launch film, narrated (62s): `era-launch-film.mp4`

The flagship cut. It builds on "Footage in. Motion out." and adds:
- **A narrator:** Kokoro-82M (`af_heart`), an open-source TTS model run locally (`pipeline/vo.py`). Every line is timed to its shot.
- **Epoch captions:** Epoch's own ASR (faster-whisper `large-v3-turbo`, `pipeline/asr.py`) transcribed the narration word for word
  (it heard the script exactly). Those word timings drive an Epoch `Captions` track in the `word_rise` preset, using Era fonts and colours.
- **The real product:** a new 8s chapter (0:34) with the live eraaistudio.vercel.app on a floating 3D screen. A real prompt is typed
  into the real composer ("Make a launch film for my brand that feels like Apple meets anime."). It was captured frame by frame with a
  frozen page clock (`pipeline/capture.js`) and warped in perspective in `film.html` (`screen3d`). No videos embedded on the site are used.
- **Epoch edit** (`epoch_launch.py` → `era-launch.ets.json`): 19 clips, 17 transitions, effects, motion-pack templates (progress bar,
  4 colour looks, "Edited by Epoch" tag, link CTA), narration on a voice track with Epoch **ducking** the music, and the score re-cut
  around the new chapter on bar lines from stems. Mixed to -14 LUFS.
- Every claim comes from the live site: 16 looks, 208 motion styles, 13 caption templates. The unverified "25 industries" stat was removed.
