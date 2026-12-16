# TAKAI launch film v3 "THE OWNER'S MIND": build notes

A 58.0 s, 1920x1080, 30 fps, 16:9 full-frame film about the psychology of a car owner. Second-person lines ("You park at the far end.") play over real footage, scored like a psychological thriller. Then the picture starts to behave like an anxious mind. It ends with TAKAI answering the anxiety.

## Structure

| Act | Time (s) | Idea | Grade |
|---|---|---|---|
| 1 The obsessions | 0.0 – 20.4 | Seven intimate habits every owner recognises | cold, clinical (desaturated, teal-blue) |
| 2 The intrusive thought | 20.4 – 29.05 | The image freezes on each threat. A thin ring locks on, a leader line names the threat ("THE DOOR"), the world outside the ring drains to grey and only the threat keeps its colour. Sub-second flash-forwards (v2 CG: the stone, the scratched clear coat) cut in between. The heartbeat accelerates (varispeed 1.0 → 1.45). The loop speeds up ("AGAIN", red rings) | cold |
| Silence | 29.05 – 33.2 | A hard cut to black and dead silence, apart from two faint heartbeats. "We know." / "We think about it too." | black |
| 3 The release | 33.2 – 58.0 | The v2 self-heal plate, "It heals." Then freedom: wind, the dirt road, rain, the open road. The claims, "Love it without the fear.", and the v2 logo light-sweep with the end card | warm, open |

## Pipeline (`src-v3/`)

| Script | What it does |
|---|---|
| `film3.py` | Shot list, scan/freeze device (`scan_fx`), intrusive flashes, typography, end card. It imports the v2 grade and type toolkit from `src-v2/look.py`. Renders to x264 CRF 14 (slow, tune film). It can render time ranges: three ranges were rendered in parallel and concatenated |
| `mix3.py` | Two-track music edit, real-recording Pixabay SFX, an accelerating heartbeat, a tinnitus swell cut dead at 29.05. Output is −14 LUFS with true peak ≤ −1 dBTP (helpers reused from `src-v2/mix_v2.py`) |
| `qc3.py` | Contact sheet, flash count, loudness/true peak (via `src-v2/qc_v2.py`) and a near-static-stretch detector |

The Japanese type uses a Shippori Mincho 500 subset made from the Google Fonts CSS API with `text=`, and it holds every glyph in the film (`fonts/ShipporiMincho-500-v3.ttf`). The v2 subset was missing most of the v3 kanji.

## Sources

Every source is listed in CREDITS.md (v3 section). Mixkit clips were taken only where the 1080p rendition exists. Newer Mixkit IDs serve 720p only, so they were skipped. Pixabay pages were read with Playwright Chromium and files fetched from cdn.pixabay.com. Pixabay items flagged "AI-generated" were rejected.

## Rebuild

```
python3 src-v3/mix3.py  $WORK/v3/mix.wav
python3 src-v3/film3.py $WORK/v3/render/a.mp4 0 19.4   # and b 19.4 38.7, c 38.7 58
ffmpeg -f concat ... -i mix.wav -c:v copy -c:a aac -b:a 320k exports/TAKAI_launch_v3_16x9.mp4
python3 src-v3/qc3.py exports/TAKAI_launch_v3_16x9.mp4 $WORK/v3/qc
```

## QC (master)

- 58.00 s, 1920x1080, 30 fps, yuv420p bt709, x264 CRF 14 (about 49 Mbps; the film grain makes it heavy), AAC 320k
- −14.03 LUFS integrated, true peak −2.04 dBTP after AAC
- Flashes: at most 1.5 in any 1 s window (the limit is 3). There are five intrusive flash inserts, 4–5 frames each, at least 1.2 s apart
- Near-static detector: 29.07–33.17 is the deliberate black/silence beat ("We know."). 3.10–5.87 is flagged because the plate is very dark, but it is a 16% push-in (verified on stills)
- Contact sheet: `$WORK/v3/qc/contact_1fps.jpg`. Progress pictures: `$WORK/progress/v3_*.jpg`
