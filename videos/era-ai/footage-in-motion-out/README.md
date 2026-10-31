# era AI: "Footage in. Motion out." (50s)

**Latest cut: `era-footage-in-motion-out-comfy.mp4`.** This is the comfy pass: real 5-sample motion blur, soft dissolves between every shot,
a gentle camera drift, a warm lifted grade with no strobes, and a lofi score (swing, Rhodes chords, rimshot, shaker, vinyl crackle).
The original punchier cut is `era-footage-in-motion-out.mp4`.

A motion-design launch film made entirely in code, for $0. There's no stock footage, no paid AI and no samples.

- **Picture** (`film.html`): WebGL2 shaders (a raymarched liquid-chrome object and a domain-warped ember flow)
  composited with Canvas 2D kinetic typography, then a post pass for bloom, chromatic aberration, grain and vignette.
  Every frame is a pure function of `t`. `render.js` captures it in headless Chromium.
- **Sound** (`audio.py`): an original score at 120 BPM in D minor (sidechained sub, pluck arpeggio, stabs) plus sound design on
  every cut, synthesized in numpy/scipy.
- **Fonts**: Instrument Serif, Space Grotesk and JetBrains Mono (all OFL).

**Structure:** raw take with filler words cut → "Footage in." → "Motion out." → 9 looks, one per bar (Text Behind, Film Burn,
Neon Noir, Impact Frame, Speed Ramp, Pop-ups, Data Viz, Route Map, Brand DNA) → 16:9, then 9:16, then 1:1 reframe → stats →
hype words → "Stop editing. / Start directing." → logo.


## Epoch cut (latest): `era-footage-in-motion-out-epoch.mp4`
Edited and rendered by **Epoch**, Era's own engine. `footage-in-motion-out.ets.json` is the real timeline.
- My part: 18 shots rendered from `film.html` with motion blur and 0.5s handles (`shots.sh`), plus the score (`audio.py`).
  The film now has an Epoch chapter: "The brain decides. Code edits."
- Epoch's part (`epoch_cut.py` builds the ETS timeline): the cut, 16 transitions (blur, zoom, luma wipe, push, crossfade,
  dip), effects (shake, glow, zoom punches on beats, light leak, smooth zoom, film grain, vignette), motion-pack templates
  (chapter progress bar, warm-film / Cairo-night / punchy / golden-hour colour looks, "Edited by Epoch" tag, link CTA),
  the end-card text, and the audio mix normalized to -14 LUFS / -1 dBTP. Then `epoch render`.
```bash
uv run --project ../../../../epoch python epoch_cut.py   # needs build/shots + build/score54.wav
EPOCH_FONT_DIRS=fonts_ttf uv run --project <epoch> epoch render build/epoch/footage-in-motion-out.ets.json out.mp4 --assets build/epoch/media --segments 4
```

## Rebuild
```bash
pip install numpy scipy && mkdir -p build
python3 audio.py && ffmpeg -y -i build/audio_raw.wav -af "alimiter=limit=0.82:level=false,volume=0.4dB" build/audio.wav
for k in 0 1 2 3; do SUB=5 node render.js seg $((k*375)) $(((k+1)*375)) build/p$k.mp4 & done; wait
printf "file 'p%d.mp4'\n" 0 1 2 3 > build/parts.txt
ffmpeg -f concat -safe 0 -i build/parts.txt -i build/audio.wav -map 0:v -map 1:a -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart out.mp4
```
Open `film.html` in a browser and click to preview it live, after building `build/audio.wav`.
