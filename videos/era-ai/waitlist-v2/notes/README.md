# ERA waitlist v2: working notes
- Work dir (frames, takes, venv, music, stock, slots): /home/user/tools/era-v2-work (on disk, not in git).
- Pipeline per film F (src/render.sh F):
  1. `vs_kokoro.py` (VoiceStudio Kokoro takes)
  2. `vo_check.py` (faster-whisper verify + pick)
  3. `prep.py` (footage/slots -> frames)
  4. `cues.py F` (VO placed on the music's beat grid from films/F.py PLAN; caption times; line onsets that drive every scene cut)
  5. `mix.py F` (music fader + ducking + films/F.py sfx; -14 LUFS)
  6. `render.py F` (Playwright Chromium draws common.js + films/F.js per frame)
  7. `finish.sh F` (encode + qc.py + caption_check.py)
- Shared drawing kit: src/common.js (tool demos draw into any rect). Each film's world, layout and staging live in films/F.js.
- Logs here: vo-takes-F.txt, caption-timing-F.log, mix-report-F.txt, caption-check-F.txt, qc-<export>.txt.
- Contact sheets: /home/user/tools/era-v2-work/qc/<export>-sheet-1fps.jpg and -5fps.jpg.
