# TAKAI launch film v2: build notes

v2 replaces v1 after the client's feedback that v1 was low quality, not 16:9 full frame, and not premium enough. v2 is a 58.8 s, 1920x1080, 30 fps, 16:9 full-frame film. It has no letterbox and no pillarbox.

## Pipeline (all code in `src-v2/`)

| Script | What it does |
|---|---|
| `cg_common.py` | Blender helpers: Cycles CPU, OIDN, AgX Punchy, 16-bit PNG, light and camera builders, keyframe helpers |
| `cg_impact.py` | CG 1, "UNTOUCHABLE": a stone hits a clear-coated deep-red panel. The coat holds, and a gold hex-lattice ripple shows the film. The stone shatters into shards and gold sparks. 120 frames. |
| `cg_heal.py` | CG 2, self-healing: a swirl-scratched black clear coat. A warm heal front sweeps across and the scratches vanish behind it. The scratch height map is procedural, 3072², 16-bit. 135 frames. |
| `logo_trace.py` | Traces the official logo PNG (takaifilms.jp) into gold and white polygons in `logo.json` |
| `cg_logo.py` | CG 3: the TAKAI AUTO FILM logo as a machined object, brushed platinum with a gold T, on a black mirror floor. A light sweep crosses it on the final music hit. 135 frames. |
| `look.py` | The single grade: deep blacks, navy and teal shadows, gold highlights, red-orange halation, vignette, fine grain. Also stream decoding (it asserts sources are at least 1920x1080) and type |
| `film.py` | Shot list, typography, end card. Renders the picture straight to x264 at CRF 14 (preset slow, tune film) |
| `mix_v2.py` | Music edit plus Mixkit SFX. Normalizes to −14 LUFS and limits true peak to −1 dBTP or lower |

Render the CG with Blender 4.5 (`blender -b -P cg_impact.py -- OUTDIR`).
- Impact (rework after lead review) uses env `KEY=30 HOR=0.08 TOP=0.1 RIM=10 KB=14 KB2=5 SPP=16 F0=14 F1=114`, with motion blur on and f/8.
  - The rock uses smooth fractal and ridged displacement (subdivision level 6) and a dusty albedo.
  - The paint is a deep candy-red metallic with per-flake normal jitter under the clear coat.
  - Studio softboxes are graded emissive strips that show only in reflections.
  - The hex lattice flashes for about 10 frames after contact.
- Heal and logo use 16 spp. The heal scratch map is drawn toroidally so it tiles without a seam. A watcher converts the finished 16-bit PNG frames to JPEG q97 4:4:4 to save disk.

## Music map

Track: "Epic Japanese Trailer Orchestral with Shakuhachi and Vocal" by e-orchestral (Pixabay 618593), about 105.5 BPM (bar 2.2756 s).

| Segment | Source (s) | Film time (s) | Lands |
|---|---|---|---|
| 1 | 4.2 – 15.4 | 0.00 – 11.20 | First shakuhachi accent at src 6.07 → T 1.87, the first picture |
| 2 | 92.9 – 107.65 | 11.20 – 25.95 | Build hits at T 11.35, 13.57, 17.35, 19.05, 20.55, 21.85; the swell is cut hard at 25.95 |
| (silence) | — | 25.95 – 26.75 | Silence as a weapon: the stone is in flight |
| 3 | 107.85 – 126.25 | 26.75 – 45.15 | Groove downbeat src 108.05 → T 26.95 = CG impact contact frame. Then "UNTOUCHABLE.", the heal, craft and city cut on the bars |
| 4 | 151.29 – 165.0 | 45.15 – 58.8 | Last bars, dip to black at 49.86, final hit src 159.04 → T 52.90, when the light sweep crosses the logo |

## Shot list

| T (s) | Shot | Source (native res) |
|---|---|---|
| 0 – 1.87 | black, music in | — |
| 1.87 | red paint macro | Mixkit 63 (1080p) |
| 4.90 | headlight | Mixkit 49 (1080p) |
| 7.60 | red car, garage | Mixkit 74 (1080p) |
| 9.60 | rainy night traffic | Mixkit 4331 (1080p) |
| 11.35 | night drive timelapse | Mixkit 50989 (2160p) |
| 13.57 | bridge traffic | Mixkit 40 (2160p) |
| 15.40 | street lamps at night | Mixkit 3526 (1080p) |
| 17.35 – 21.85 | fast cuts: city drive, rain, drive, bridge, drive | Mixkit 50990, 4331, 50989, 40 |
| 21.85 | water drop ripples, desaturated (a stone falling) | Mixkit 106 (1080p) |
| 23.60 | street lamps, slowed | Mixkit 3526 (1080p) |
| 25.91 | CG 1 impact (frames 14–114, contact at frame 45 = T 26.95). From 27.5 it rack-defocuses for "UNTOUCHABLE." at 27.75 | Blender, 1920x1080 |
| 29.23 | CG 2 self-healing | Blender, 1920x1080 |
| 33.78 | forge fire | Pixabay 120496 (1080p) |
| 35.03 | red embers | Mixkit 3465 (1080p) |
| 36.05 | damascus steel | Pixabay 75267 (1080p) |
| 37.20 | Senso-ji at night | Pixabay 36999 (2160p) |
| 38.33 | paper lantern | Mixkit 4109 (1080p) |
| 39.47 | Kaminarimon | Mixkit 4404 (1080p) |
| 40.60 | Shibuya crossing (cropped from 4K to the crossing; no billboards) | Pixabay 181114 (2160p) |
| 41.74 | neon | Mixkit 4447 (1080p) |
| 42.88 | Tokyo Tower | Pixabay 110931 (1440p) |
| 44.00 | night drive | Mixkit 50989 (2160p) |
| 45.15 | Skytree | Mixkit 4412 (1080p) |
| 46.30 | Tokyo at night (Rainbow Bridge) | Mixkit 4383 (1080p) |
| 47.43 | Skytree night, dip to black at 49.86 | Pixabay 256109 (2160p) |
| 51.60 | CG 3 logo, then the end card at 54.0 | Blender, 1920x1080 |

## Claims on screen (all from takaifilms.jp)

Self-healing film. Made in Japan. 5-year to lifetime warranty. Certified installer network. No prices.

## Exports

- `exports/TAKAI_launch_v2_16x9.mp4`: master, x264 CRF 14, AAC 320k.
- `exports/TAKAI_launch_v2_16x9_share.mp4`: about 15 Mbps.
