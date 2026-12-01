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

## v4 ("UNLOCKED", refined; user feedback on v3: "push further, make the editing part more organized and clear ... attention grabbing in every second ... no waitlist link, it goes in the bio ... make the ending page more organized, clear, and sexy")
- Sources: `src-v4/` (copied from `src-v3/`, which is untouched). Work dir `/home/user/tools/era-v4-work` (Blender blends + frames, cues, mix, film
  frames, QC sheets); v3's footage frame sequences + Kling clips and v1's voice takes/music/fonts/venv are reused read-only. Rebuild: `src-v4/render.sh`.
- Kept exactly: concept, beat order, the cloned-voice takes and their placement (`VOAT`), the music edit, the look, the 7-tools-unlocked counter.
  The only timing move: the AI EDITING unlock (padlock + counter 3/7) now lands at b35 (18.66 s), after the EDITED reveal, instead of b30 (mid-edit).
- Blender (re-rendered, ~45 min): 9:16 slab is taller with a two-line prompt texture (`tex/slab9`, ~2x the type size) and framed to >= 90 % of the
  frame width; send button is emissive #FF5A1F; shards fly about half as fast (on screen longer); padlock body pure Era orange; the mark's cream bars
  get an emissive lift (they read cream, not grey) and the orange bar holds Era orange on the end card.
- One tool headline per tool beat (`headline()` in film.js): AI IMAGE, AI VIDEO, AI EDITING, VOICE CLONE, DUBBING, CLIPPING, then CAPTIONS / MOTION /
  BRAND / EVERY FORMAT. Same place (9:16 y 418, 16:9 y 132), Brico 800, orange underline, each on screen >= 0.8 s.
- AI EDITING: RAW FOOTAGE drops into a big player (960x540 / 1024x576, under the clips' native 1280x720) -> a numbered rail lights one step at a time
  (1 CUT PAUSES: three jump cuts + 0:41 -> 0:28; 2 ZOOM PUNCH; 3 CAPTIONS written on; 4 COLOUR wipe; 5 TITLES) -> EDITED ✓ with a RAW | EDITED split
  wipe onto the user's own Era edit (f04-askedit, f03-looks). No mini timeline, no side checklist.
- VOICE CLONE: YOUR VOICE card (the real 14 s sample's waveform) -> arrow -> YOUR CLONE card (live waveform of the voice you hear) -> THIS VOICE
  ISN'T RECORDED slam -> CLONING % -> READY.
- Captions: wider word gaps and a 1.1x pop (v3 1.3x) so words never overlap; no caption band on the end card (its own type carries the last line at
  the caption times: "era AI" at "Era", FOUNDING SPOTS OPEN at "Founding", JOIN THE WAITLIST at "Join"). Small decorative labels removed
  (CAMERA/RAIN pills, VIRALITY SCORE, SCANNING readout, rail captions, file names). Counter ~30 % bigger.
- End card: no URL, no email field, no button state. 3D mark turntable (hero) -> era AI -> "One prompt. Every tool." -> the 7 unlocked tools as an
  aligned chip grid popping in on the half-beat -> FOUNDING SPOTS OPEN -> JOIN THE WAITLIST -> LINK IN BIO ↑ (arrow bounces on the beat) -> "Early
  access + 20% off at launch"; honesty footer. 9:16 stacks it; 16:9 puts the mark + wordmark left and the offer right. Interrupts while it holds: 3D
  light sweeps (42.7/44.6/46.5/48.4/50.2) + whole-card punches (43.48/44.45/46.05/47.15/48.15/49.15/50.15) + chip shines.
- QC interrupt limit tightened to 1.5 s (`qc.py`). Logs: `qc-ERA-WAITLIST-v4-*.txt`, `mix-report-v4.txt`, `caption-timing-v4.log`, `caption-check-v4.txt`.
- Blender time used for v4: ~65 min total (hooks 2x ~9-12 min, rendered twice: the 2nd pass replaced v3's wide sweep light, which mirrored as a
  white block in the glass, with a thin diagonal glint; padlocks 2 x 1 min; mark 22 min). The mark layer is also multiplied by cream (#F3EBDC) in
  film.js so the bloomed bars read cream, not white.
- v4 QC (both cuts): 51.00 s; -14.0 LUFS, -2.9 dBTP; voice >= 12.6 dB over music + SFX on every phrase; 2 flashes (2.0 s smash, 41.03 s slam),
  max 1 per second; longest near-static stretch 0.77 s; max interrupt gap 1.30 s (9:16) / 1.43 s (16:9); caption-early check 0 of 46.
  Sheets (work dir, not in git): /home/user/tools/era-v4-work/qc/ERA-WAITLIST-v4-<ar>-sheet-1fps.jpg, -edit-5fps.jpg, -end-5fps.jpg.
