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

## Rebuild
```bash
pip install numpy scipy && mkdir -p build
python3 audio.py && ffmpeg -y -i build/audio_raw.wav -af "alimiter=limit=0.82:level=false,volume=0.4dB" build/audio.wav
for k in 0 1 2 3; do SUB=5 node render.js seg $((k*375)) $(((k+1)*375)) build/p$k.mp4 & done; wait
printf "file 'p%d.mp4'\n" 0 1 2 3 > build/parts.txt
ffmpeg -f concat -safe 0 -i build/parts.txt -i build/audio.wav -map 0:v -map 1:a -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart out.mp4
```
Open `film.html` in a browser and click to preview it live, after building `build/audio.wav`.
