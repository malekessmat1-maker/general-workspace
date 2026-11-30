# ERA waitlist film: working notes
- Work dir (frames, takes, venv, generated media): /home/user/tools/era-waitlist-work (not in git). Rebuild everything: `src/render.sh`.
- `src/tts.py` Chatterbox clone takes -> `src/vo_check.py` faster-whisper verification + pick -> `src/cues.py` VO placement, caption times,
  marks -> `src/mix.py` -> `src/render.py --ar 9x16|16x9` (Playwright Chromium, film.js) -> ffmpeg encode -> `src/qc.py`, `src/caption_check.py`.
- Beat grid: 126.05 BPM, beat 0 = 2.0 s (the music's drop = the SMASH). Scene table: `T` in src/film.js; VO placement: `VOAT` in src/config.py.
- Logs written here: vo-takes.txt, caption-timing.log, caption-check.txt, mix-report.txt, qc-*.txt.

## v3 ("UNLOCKED, pushed"; brief: ../BRIEF-v3-PUSH.md)
- Sources: `src-v3/` (v1's `src/` is untouched). Work dir `/home/user/tools/era-v3-work` (Blender blends + frames, film frames, mix); v1's work dir is
  reused read-only for the voice takes, music, Higgsfield media, fonts and the whisper venv. Rebuild everything: `src-v3/render.sh`.
- Blender: `tex.py` (slab + tile textures) -> `build3d.py --shot hook|lock|mark` -> `render3d.py` (resumable, one Blender x 4 threads, detached via
  `run3d.sh`) -> `post3d.py` (bloom on premultiplied colour, RGBA WebP into `frames/3d/<shot>/`, PNGs deleted with --clean).
- Film: `film.js` composites the RGBA layers: hook 0-3.17 s (slab types -> Enter cracks it -> the drop blows it toward camera over the jellyfish),
  the padlock at each unlock (pops 0.2 s early so the shackle snaps on the beat; A/B angles, mirrored every other unlock), the 7 tiles -> mark from
  40.4 s, and the mark's turntable on the end card (light sweeps at 42.7 / 44.6 / 46.5 / 48.4 / 50.2 s + card punches at END_HITS).
- QC (`qc.py`) adds a pattern-interrupt check: an "event" is a frame whose mean abs change (160x90 luma) is >= 2.5/255 and >= 1.6x the median change of
  the surrounding second; the max gap between events must be <= 2.0 s (v1 measured 7.2 s on its end card). Logs: `qc-ERA-WAITLIST-v3-*.txt`,
  `mix-report-v3.txt`, `caption-timing-v3.log`, `caption-check-v3.txt`.
