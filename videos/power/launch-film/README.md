# POWER — launch film ("Everything has a beginning")

A 2:40 cinematic launch film for POWER (power-studio.vercel.app), made at $0. There is no paid API or AI image/video generation: everything is rendered in code (canvas + WebGL post), captured with headless Chromium, encoded with ffmpeg, and scored with original synthesised audio.

## Render
```bash
npm i                                   # playwright (uses the pre-installed Chromium)
node render.js stills 5 30 62 140       # stills -> production/contact-sheets/stills/
SUB=3 node render.js seg 0 4800 out.mp4 # full film, 1080p, 3-sample motion blur
COMMERCIAL=1 ...                        # Act 1 uses the original drawn plates instead of the uncleared archival photos
PREVIEW=0 ...                           # removes the "PREVIEW / TEMP VOICE" watermark (only once the real VO is in)
RES=3840x2160 ...                       # 4K master (once assets and rights are resolved)
python3 src/audio/score.py              # rebuild score + mix (ducks under the VO)
```
Open `index.html` in a browser (served over http) and click the frame to watch it live with the audio.

## Layout
- `src/core.js`: renderer, post shader, typography, logo, photo slots and placeholders
- `src/media.js`: personal-photo slots, archival plates, website image sequences
- `src/scenes/`: one file per act
- `src/main.js`: act schedule, grade per act, watermark
- `src/audio/score.py`: score + sound design + mix
- `capture.js`: frozen-clock capture of the live website (read-only, nothing deployed)
- `production/`: screenplay, timeline, VO guide, licensing, manifest, reports
- `exports/`: deliverables

See `PROJECT-STATUS.md` for what exists and what is still blocked.
