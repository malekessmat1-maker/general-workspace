# v6 "EARNED": build notes

The user rejected v3 to v5b ("this is ass… be emotional and sensational"). The only version they liked was v2, with its cinematic spectacle and Blender CG. v6 drops the text-over-stock idea. Instead it tells a human story the viewer can feel, and brings back the v2-level spectacle.

The arc is **sacrifice → pride → threat → protection → pride**. Specs: 16:9, 1920x1080, 30 fps, 79.6 s.

## Environment reset

The session moved to a fresh container, so `/home/user/tools` was empty. Everything outside the repo was rebuilt:

- Blender 4.5.3 LTS.
- Python deps.
- The Japanese font subset (Google Fonts CSS API with `text=和の心、世界を守る`).
- The logo trace (official PNG from takaifilms.jp → `logo_trace.py`).
- All footage, music and SFX (re-searched; most v6 footage is new).
- The three Blender plates, re-rendered from `src-v6/cg_*.py`.

The Pixabay Playwright helpers were rewritten as `px/pxm.js` (search) and `px/pxpage.js` (page: CDN URLs, uploader, AI flag). The Mixkit search, thumbnail and contact-sheet tools are `mk/mkscan.py`, `mk/sheet.py`, `mk/strip6.py` and `mk/dl.sh`. All of these live in the work dir and are not committed (they are throwaway scrapers).

About 1,500 Mixkit candidates were scanned by title. They were then contact-sheeted by category (alarm, commute, tired, work, coffee, money, keys, drive, threat, night) before picking. See `progress/cand_*.jpg` and `progress/v6_01_grind_candidates.jpg`.

## Pipeline

- `src-v6/film6.py`: the picture. It reuses `look.py` (grade, halation, grain, type, now pointed at the v6 work dir) and the caption system from v5b, with two new styles: `stamp` (the small "4:47 AM") and `title` (168 px bold on black).
  - The odometer is gone.
  - 720p sources get a light unsharp mask after the upscale.
  - CG plates rendered on every second frame are blended between neighbours.
- `src-v6/mix6.py`: the audio, built from the picture timeline (`film6.py timeline`). Loudness is set to −14 LUFS, then an iterative true-peak limiter brings peaks to ≤ −3 dBTP before AAC.
- `src-v6/cg_impact.py`, `cg_heal.py`, `cg_logo.py`: the v2 scenes, with new `PCT` / `F0` / `F1` / `STEP` env knobs so they fit the 4-core CPU budget.
  - Impact fix requested after v2: the gold ripple is smaller and subtler. Changes:
    - band width 0.010 → 0.006 (`BANDW`)
    - radius × 0.45 (`RSCALE`)
    - faster decay
    - emission 3 → 1.1 (`EMIS`)
  - The softbox reflections are now crisp: the falloff is a hard super-gaussian (power 8/12) instead of a soft gaussian.
  - Impact render: `KEY=30 HOR=0.08 TOP=0.1 RIM=10 KB=14 KB2=5 SPP=12 F0=22 F1=106 PCT=70 EMIS=1.1 RSCALE=0.45`, stopped after frame 61 (the film uses 24 to 60 at half speed; contact at 44).
  - Heal render: `SPP=10 PCT=66`, frames 1–13, then every 2nd frame.
  - Logo render: `SPP=10 PCT=66 STEP=2`.
  - All plates use OIDN denoising and are upscaled to 1080 with lanczos plus a light sharpen.
- Master: x264 CRF 14 (slow, tune film, bt709), rendered in chunks and joined with the concat demuxer, with AAC 320k. Share copy: about 8 Mbps.

## Timeline (seconds)

| t | picture | line / sound |
|---|---|---|
| 0.00–2.30 | black | real alarm beep (Mixkit 988) starts at 0.35; "4:47 AM" small, 0.53–2.63 |
| 2.30–4.60 | Mixkit 39786: a man in a dark bedroom reaches for the phone | the alarm dies as his hand hits it (4.17) |
| 4.60–18.73 | THE GRIND, 2-beat cuts at 89 bpm: night bus (46700), train window (25251), welder (47292), oil into an engine (41937), mechanic (13179), construction worker eating on a break (33450), man massaging his temples (48029), eyes at a screen at night (48010), coins counted into a palm (18263), a woman browsing cars online (26252) | "Every early alarm." 4.93–7.63 · "Every double shift." 8.27–10.97 · "Every “not this month.”" 11.60–14.40. Music fades in at 4.2 and is pushed up through the build |
| 18.73–21.03 | keys placed in a hand (24453, slow) | the music falls into its hush exactly on the cut; real key jingle at 20.6 |
| 21.03–24.03 | the red roadster's headlight wakes in the dark (Mixkit 49) | soft air swell |
| 24.03–28.43 | slow push-in on the roadster in the garage (66) | **"You earned this."** hero, held 3.2 s, 24.43–28.13 |
| 28.43–31.43 | real reactions: a woman smiling with her new keys (33707), a woman throwing her fists up by her new car (49176) | the hush starts to lift |
| 31.43–38.53 | FIRST DRIVE: key turns (47363), the red sports car on a golden road (52427), POV hands on the wheel (Pixabay 35124), a woman laughing in the wind (45459), a hand out of the window (41563), red paint in the sun (63) | full orchestral re-entry on the ignition (real ignition 1559); drive-by and wind |
| 38.53–42.80 | THE TURN: dump truck on a gravel road, slow and cold (45815) | music cut dead; low rumble. "The road doesn’t care what it cost you." 38.83–42.67 |
| 42.80–46.70 | slow motion, cold grade: rocks dumped into a truck (4069), hail bouncing (Pixabay 39332), rain smashing the ground (21107), hail on gravel (Pixabay 11579) | real stones falling, hail on metal, heavy drops |
| 46.70–49.10 | CG IMPACT (our Blender plate): a stone hits the red panel, small gold ripple, crisp softbox reflections | deep whoosh into the impact, hit at 47.80 |
| 49.10–50.00 | hard cut to black | silence |
| 50.00–52.70 | black | **"UNTOUCHABLE."** title, with a single deep heartbeat hit |
| 52.80–58.40 | CG SELF-HEAL (Blender) | "Self-healing. Made in Japan." 53.20–56.33; the theme returns |
| 58.40–61.87 | night: a woman sitting in her car in a parking garage under the lights (24953) | "You gave everything for it." 58.70–61.77; night ambience |
| 61.87–65.70 | the roadster under the garage lights, flawless (74) | "We give everything to protect it." 62.17–65.60 |
| 65.70–69.60 | red paint macro (63) | claims card, 65.93–69.43: TAKAI SELF-HEALING PAINT PROTECTION FILM / 5-YEAR TO LIFETIME WARRANTY · CERTIFIED INSTALLERS |
| 69.60–73.27 | the roadster wide in the garage (66) | **"Protect what you earned."** 69.90–73.00 |
| 73.57–79.57 | CG 3D logo sweep + end card (from 75.17) | 和の心、世界を守る / THE SPIRIT OF JAPAN, PROTECTING THE WORLD. / takaifilms.jp; the music decays into its outro |

Hold rule: every line is fully on screen for at least max(2.2 s, 0.8 s + 0.065 s × chars), one line at a time.

## Music map

Track: "orchestral music", Pixabay 633814 by apalonbeats (not AI-flagged), 89.1 bpm. Its shape is a long build (src 0–64), a hush (64.0–74.7), a full re-entry (74.70), and an outro decaying from src 150.

- src 49.5 → 68.08 is placed from 4.22, so the hush (src 64.0) lands on the keys cut (18.73).
- Three beats of the hush (src 66.08–68.08) are repeated so the full re-entry (src 74.70) lands on the first-drive ignition (31.43).
- The music is cut dead at 38.53 (the turn).
- Music returns at the heal on the beat at src 144.08 and runs to the end (src ~170.9, the natural decay).

## QC

- Loudness: −14.0 LUFS integrated; true peak −3.2 dBTP (ebur128 on the muxed master).
- Flashes: at most 1 in any 1 s window (`src/qc_flash.py`).
- Length: 79.57 s, 2,387 frames.
- Checked: a 1 fps contact sheet and full-res stills of every line.
- Files:
  - master 509 MB (CRF 14)
  - share 78 MB (8 Mbps, AAC 256k)

## Honest weaknesses

- Sixteen of the 29 live-action sources are only available at 720p on Mixkit (the 1080 URLs return 403 for newer IDs). They are upscaled with lanczos, a light sharpen and grain. They are short cuts, mostly in the gritty grind, but the brief asked for ≥1080p.
- There is no single protagonist. The grind is "everyone" (many faces), and the owner at night is a different person from the people who receive the keys. The lines are written in the second person so the montage reads as "you", but it is not one person's story.
- The roadster shoot has no person in it, so the reaction shots show other cars.
- No real "stone flying at camera" live footage. The stone exists only in the CG impact.
- The music was chosen by its loudness and onset structure. I could not listen to it; there is no confirmed choir lift on "You earned this". The hush plus re-entry gives the swell instead.
- The CG plates were rendered at 66–70% resolution with low samples and upscaled, so they are slightly softer than v2's full-res plates.

## v6b sharpness pass

Same story, lines, timeline (79.57 s) and music map. Only the sources and the CG plates changed.

### Footage: every source is now ≥1080p

- The sixteen 720p Mixkit clips were personal-use-only. Their pages offer "Premium Download - 1080p Version for commercial use | Free Download - 720p Version for Personal Use only". That explains the 1080 403s; no URL trick would fix it legally. All were replaced; see the CREDITS.md v6b delta.
- To find replacements, 1,475 Mixkit IDs from the v6 searches were probed: 712 serve a free 1080p file (`free1080.json` in the work dir). Each page used was re-checked for "for commercial or personal use".
- The grind now threads one protagonist through it: the young man from Mixkit's office-overtime shoot.
  - Order: at night on the phone (39808), his hands typing (39841), a welder (4125), oil into an engine (41937), a mechanic under a bonnet (4716), boxes onto a dolly (31267), him rubbing his eyes (39841), a mechanic's face at work (41933), coins counted into a palm (18263), him alone in the office at night (39838, 1.5×).
  - The "car on a screen" beat is gone; the keys answer the empty office instead.
- The keys beat is a real 1080p Coverr shot of a hand putting a key into a car door (the SFX "keys" now hits when the key meets the lock, 20.23).
- The ignition is Mixkit 40036. Owner pride is 42522 and 44545. The wind is 41583, and the owner at night is 44554.
- The turn is Pixabay 188178 (4K aerial, an excavator loading a dump truck). The rain is Pixabay 45705 (a real high-speed shot, played at 1.0).
- No 720p source remains, so the upscale-and-sharpen path in film6.py is no longer used.

### Blender plates: full 1920x1080, every frame rendered

- No `PCT`, no `STEP`, no frame blending. Slow motion is done in Blender with a time remap (`TMAP` → `frame_map_old=100, frame_map_new=TMAP`), so film6 plays every plate at speed 1.0 on integer frames. `cg_img` now snaps to the native frame.
- Impact:
  - `TMAP=200`, frames 48–120 (= old 24–60), contact at frame 88.
  - Settings: `SPP=8 KEY=30 HOR=0.08 TOP=0.1 RIM=10 KB=14 KB2=5 EMIS=0.35 RSCALE=0.22 BANDW=0.003 WAKE=0.004`, Cycles CPU, OIDN, adaptive 0.02, 6 bounces.
  - The stone was rebuilt. It is the convex hull of an irregular point cloud (sharp fracture facets), subdivided, displaced with fractal and ridged noise, and flat shaded, with a fine rock bump. The shards use the same generator, so they break into angular fragments.
  - The gold ripple is now a thin, brief shimmer: 0.6 amplitude gone in 24 frames, the hex pattern gone in 7, a smaller radius and a narrower band.
- Heal: `TMAP=125`, frames 1–168, `SPP=4`, OIDN.
- Logo: frames 1–135, `SPP=4`, OIDN; it holds the last frame to the end.
- The renders ran as four single-thread lanes (`cg/lanes.sh` in the work dir).

### v6b QC

- Length 79.57 s, 2,387 frames. Loudness −14.0 LUFS integrated, true peak −3.2 dBTP. The mix was re-run because the keys SFX moved.
- Flashes: at most 1 in any 1 s window.
- Files:
  - master `exports/TAKAI_launch_v6b_16x9.mp4`, 505 MB (CRF 14)
  - share `_share.mp4`, 94.5 MB (2-pass, 9.4 Mbps video and AAC 256k)
- Sharpness, as Laplacian variance on 100% crops, v6 → v6b:
  - welder shot 169 → 220
  - impact 36 → 115
  - owner at night 36 → 243
- The comparison image is `v6b_sharpness.jpg`, next to `v6b_contact.jpg` and `v6b_impact_*.jpg`.

### v6b weaknesses

- Slow-motion footage (keys 0.8×, the turn 0.6×, rocks and hail 0.5×, claims 0.6×) is still frame-blended by ffmpeg. This is native camera footage that was slowed down; only the CG is free of blending.
- The heal and logo plates use 4 samples with OIDN. They are clean at 100%, but fine scratch edges are slightly smoothed by the denoiser.
- Owner pride (42522, 44545) and the owner at night (44554) are styled fashion shoots, a different tone from the grind. They are also different people from the grind protagonist.
- The CG stone is still clearly CG next to the live action. It is a faceted stone now, not a blob.
