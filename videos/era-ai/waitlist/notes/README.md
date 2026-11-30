# ERA waitlist film: working notes
- Work dir (frames, takes, venv, generated media): /home/user/tools/era-waitlist-work (not in git). Rebuild everything: `src/render.sh`.
- `src/tts.py` Chatterbox clone takes -> `src/vo_check.py` faster-whisper verification + pick -> `src/cues.py` VO placement, caption times,
  marks -> `src/mix.py` -> `src/render.py --ar 9x16|16x9` (Playwright Chromium, film.js) -> ffmpeg encode -> `src/qc.py`, `src/caption_check.py`.
- Beat grid: 126.05 BPM, beat 0 = 2.0 s (the music's drop = the SMASH). Scene table: `T` in src/film.js; VO placement: `VOAT` in src/config.py.
- Logs written here: vo-takes.txt, caption-timing.log, caption-check.txt, mix-report.txt, qc-*.txt.
