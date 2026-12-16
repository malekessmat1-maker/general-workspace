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
