# POWER — 34-second ad (16:9 + 9:16)

- `power-ad-16x9.mp4`: YouTube / web cut (1920×1080)
- `power-ad-9x16.mp4`: Reels / TikTok / Shorts cut (1080×1920)

Everything is code: `index.html` draws every frame from time `t`, and `score.py` synthesizes the soundtrack.
The footage is POWER's real portfolio edits from the live site (power/public/media/real): spec edits of public interviews, labelled on screen as spec edits, plus the original Blender film *Puppeteer*.
It comes from `power/public/media` on the POWER branch.

Rebuild:
```bash
git archive origin/claude/clever-ramanujan-eltu8q power/public/media | tar x -C /tmp/power
python3 extract.py /tmp/power/power/public/media   # -> clips/
python3 score.py                                   # -> soundtrack.wav
python3 -m http.server 8765 --bind 127.0.0.1 &
node render.js && node render.js --v               # -> frames/, frames-v/
ffmpeg -framerate 30 -i frames/%04d.jpg -i soundtrack.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -shortest power-ad-16x9.mp4
```
To play it live, serve the folder and open `index.html` (add `?v` for 9:16).
