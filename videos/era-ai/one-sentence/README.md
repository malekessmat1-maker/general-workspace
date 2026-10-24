# Era AI: "One Sentence" launch film

**The idea:** the whole film is a prompt being typed, and each line instantly becomes the scene it asks for. The hook is the prompt itself: *"Make a launch film that gets 25 million views."*

| File | What it is |
|---|---|
| `era-one-sentence-16x9.mp4` | Master, 1920×1080, 30 fps, 42 s, audio at -14 LUFS (YouTube, X, LinkedIn, website) |
| `era-one-sentence-9x16.mp4` | Vertical cut, 1080×1920 (Reels, TikTok, Shorts) |
| `index.html` | HyperFrames composition (the film's source) |
| `scripts/make_track.py` | Generates the soundtrack: 120 BPM, A minor, every hit timed to the picture |

## Beat sheet (120 BPM, 1 beat = 0.5 s)

| Time | Prompt line → what happens |
|---|---|
| 0.0–3.5 | **"Make a launch film that gets 25 million views."** Typed live; "25 million" in Ember orange; RGB glitch out |
| 3.5–5.0 | **"Start with silence."** Then the screen and the sound cut to true black |
| 5.0–7.0 | **"Then a heartbeat."** An orange dot pulses on two lub-dubs |
| 7.0–8.0 | **"Make it orange."** The dot floods the frame |
| 8.0–10.0 | **"Make it move."** The letters shake, grow and explode; riser and snare roll |
| 10–12 | **Drop.** Pop-ups: sticker, callout, lower third, view counters |
| 12–14 | Kinetic type: EVERY / MOTION / TYPE. → ONE *edit.* |
| 14–16 | Charts: counter to 208 motion styles, bars, trend line |
| 16–18 | Looks, one per beat: glitch, VHS, film burn, whip pan |
| 18–20 | Captions, one template per beat |
| 20–22 | Palettes: Ember, Signal, Pastel Pop, Night Drive, Earth, Mono |
| 22–24 | **"For every screen."** The frame morphs 16:9 → 9:16 → 1:1 |
| 24–27 | **"From inside Claude."** Chat → `era · create_video` tool call → video ready (API + MCP) |
| 27–31 | The node graph lights up, then the timeline assembles itself and renders to 100% |
| 31–35 | "Your idea in." / "A *finished* video out." |
| 35–42 | Logo build (three clips + playhead), tagline, **Start creating**, then "Your turn." |

## Rebuild

```bash
python scripts/make_track.py          # needs numpy
npx hyperframes render -q high -o out/raw.mp4
uvx --from kinocut kino normalize-audio out/raw.mp4 -l -14 --true-peak-dbtp -1 --fade-seconds 0 -o era-one-sentence-16x9.mp4
```

## Tools used
- **HyperFrames:** composition, lint, snapshots, render
- **kinocut (MCP):** loudness to -14 LUFS, 9:16 resize test, quality check
- **FFmpeg:** vertical layout
- Soundtrack generated in Python (no stock music, no licences)

Fonts (Bricolage Grotesque, Inter, JetBrains Mono, Instrument Serif) are SIL OFL; GSAP is under GreenSock's standard licence.
