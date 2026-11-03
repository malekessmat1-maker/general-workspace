# QC report: v5.1 PREVIEW (current)

**File:** `exports/preview/POWER-LAUNCH-PREVIEW-v5.1.mp4`

| Check | Result |
|---|---|
| Video | 1920×1080 H.264, 24 fps |
| Duration | 91.21 s |
| Size / bitrate | 116.3 MB, 10.2 Mb/s |
| Loudness | **−13.9 LUFS integrated**, LRA 3.8 |
| True peak | **−2.1 dBTP** (after AAC) |
| Lint | 0 errors |
| Freeze (≥ 2.5 s) | none |
| Silence (≥ 1 s) | none |

**Black-frame scan (all intentional):**
- 32.3–34.5: silence before POWER ON, with the red dot
- 37.6–38.2: the wipe into EDITING
- 56.8–58.0: the chess film's fade-in from black
- 73.2–76.8: the callback, with the red dot and the meter charging

**VO hit sync:** ATTENTION, POWER, MOVE and FINAL all PASS (within ±1 frame), measured on the VO stem.

**Contact sheets:** `production/contact-sheets/v5.1-preview/`
- 00 overview
- 01 creator moments
- 02 juice snaps
- 03 streamer alerts
- 04 creator lines

**v5 sheets** are in `production/contact-sheets/v5-preview/` (cold open, every drop, the type slams, POWER, logo).

---

# QC report: v3.1 "POWER ON" with POWER portfolio footage (current)

**Date:** 2026-11-02. HyperFrames 0.8.230, 24 fps, 2 workers, `finish.sh`. Lint: **0 errors** (98 warnings, the same reviewed/intentional set as v3: nested media basis, initial-state sets).

| File | Video | Dur | Size / bitrate | Integrated | True peak |
|---|---|---|---|---|---|
| `exports/preview/POWER-LAUNCH-PREVIEW-v3.1.mp4` | 1920×1080 H.264 High@4.2 | 90.0 s | 115.3 MB · 10.2 Mb/s | −14.2 LUFS | −1.4 dBTP |
| `exports/master/POWER-LAUNCH-MASTER-4K-v3.1.mp4` | 3840×2160 native, High@5.1 | 90.0 s | 342.3 MB · 30.4 Mb/s | −14.2 LUFS | −1.4 dBTP |
| `exports/vertical/POWER-LAUNCH-VERTICAL-v3.1.mp4` | 1080×1920 | 90.0 s | 114.1 MB · 10.1 Mb/s | −14.2 LUFS | −1.4 dBTP |
| `exports/teasers/POWER-TEASER-15S-16x9-v3.1.mp4` | 1920×1080 | 15.1 s | 24.0 MB | −13.4 LUFS | −1.9 dBTP |
| `exports/teasers/POWER-LOGO-REVEAL-6S-{16x9,9x16}-v3.1.mp4` | as v3 (unchanged logo) | 6.0 s | 6.8 MB | −14.2 LUFS | −1.9 dBTP |

**Scans:**
- **Black and silence:** identical to v3 (intentional: the open, the wall dying into silence, the red dot, and the spark gap), plus 57.4–58.0, where the chess film fades out before Act 6.
- **Freeze:** none. The real footage moves throughout.

**Visual QC fixes made during v3.1 QC:**
1. **Act 4 colour return:** the documentary's "AGE 9–10" lower third collided with our live caption. The source time was moved to 1.2 s, where the edit's own graphics sit upper right.
2. **Over the 9:16 Short pillar** (33.9–36.1): our caption collided with the Short's burned-in captions. It is now lifted clear (190 px at 16:9, 250 px in the vertical).
3. **Vertical split:** the "Long-form. Short-form." headline overlapped the 16:9 format label. The split was moved down 4% of the height.
4. **Vertical chess film:** the lower VO captions were illegible over the white board, so a bottom scrim was added (vertical only).

**Contact sheets:** `production/contact-sheets/v3.1-preview/` and `v3.1-vertical/`:
- overview;
- dense per act (01 meter, 02 wall shutdown, 03 surge, 04 editing, 05 motion + chess, 06 growth, 07 spark every frame, 08 full-power reveal, 09 end card);
- `v3.1-teaser/teaser15.jpg`.

**Footage audit:**
- `grep mk- compositions/v31-*` shows no Mixkit in any v3.1 composition.
- All 22 sources are in `assets/footage/v31/`, and every media-start + duration is within source length (the wall uses 36 s loops).

---

# QC report: v3 "POWER ON" (superseded by v3.1)

**Date:** 2026-11-02. **Pipeline:** HyperFrames 0.8.230, 24 fps, 2 render workers, `finish.sh` grade and mux. Lint: **0 errors**; the warnings are reviewed and intentional.

## Deliverables (ffprobe + EBU R128 after AAC)

| File | Video | Dur | Size / bitrate | Integrated | True peak |
|---|---|---|---|---|---|
| `exports/preview/POWER-LAUNCH-PREVIEW-v3.mp4` | 1920×1080 H.264 High, 24 fps | 90.0 s | 115.8 MB · 10.3 Mb/s | −14.2 LUFS | −1.4 dBTP |
| `exports/master/POWER-LAUNCH-MASTER-4K-v3.mp4` | **3840×2160** native render, H.264 High@5.1, CRF 15 | 90.0 s | 342.2 MB · **30.4 Mb/s** | −14.2 LUFS | −1.4 dBTP |
| `exports/vertical/POWER-LAUNCH-VERTICAL-v3.mp4` | 1080×1920, dedicated composition | 90.0 s | 114.5 MB · 10.2 Mb/s | −14.2 LUFS | −1.4 dBTP |
| `exports/teasers/POWER-TEASER-15S-16x9-v3.mp4` | 1920×1080 | 15.1 s | 24.2 MB | −13.4 LUFS | −1.9 dBTP |
| `exports/teasers/POWER-LOGO-REVEAL-6S-16x9-v3.mp4` / `-9x16-v3.mp4` | 1920×1080 / 1080×1920 | 6.0 s | 6.8 MB each | −14.2 LUFS | −1.9 dBTP |

**AAC true-peak fix:** the hard high-frequency transients (ticks, arc zaps, snips) overshot by 2–5 dB in AAC. The v3 master chain now has a 15 kHz low-pass before the limiter, which leaves −1.4 dBTP after encoding.

## Scans (all intentional)
- **Black** (pix < 0.06, ≥ 0.5 s):
  - 0–2.1: the open on black and the red 3%.
  - 19.6–23.0: the wall's last clip dies, then silence, then the red dot alone.
  - 26.7–27.7: after POWER, only the dot.
  - 57.3–58.0: the knight fades out.
  - 70.0–70.6: before the spark.
  - 71.9–75.25: the red dot, then the full-screen meter at 95% (text on black).
- **Silence:** 20.20–22.16. This is the brief's silence before POWER ON.
- **Freeze:** none.

## Content checks
- [x] **Micro-flash** (`contact-sheets/v3-preview/07-spark-every-frame.jpg`): 10 photos from **70.58 to 71.92 s = 1.33 s** (≤ 1.5 s). Frames per photo: 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, so **none holds more than 3 frames**. A white flash frame follows each. The photos are never named or narrated.
- [x] **No tennis court** and no personal story. The founder appears only in the micro-flash.
- [x] **No website UI or screenshots.** The brand comes from the real P-mark path, Geist and Geist Mono, red `#E31737`, ink and paper.
- [x] **Every claim comes from the website audit:**
  - EDITING · MOTION · GROWTH
  - long-form and short-form
  - motion design, Blender 3D
  - strategy, distribution
  - "From the first frame to the final post."
  - "Content that commands attention."
  - "Choose your level of POWER."
- [x] **No numbers, metrics or client names.** The only percentages are the POWER LEVEL meter.
- [x] **Footage:** 10 Mixkit clips plus Mixkit 1781, all Free licence and verified per clip page (evidence in `licensing/evidence/v3/`). No stock person is presented as a client. The lower third reads "The Host · EPISODE 04".
- [x] **Voice:** Chatterbox, a generic synthetic voice that is **not a clone**. ASR word error rate is 0 on every selected take.

## Contact sheets
- **16:9:** `production/contact-sheets/v3-preview/`. An overview, plus dense sheets on:
  - the meter
  - the wall shutdown
  - the surge
  - each level (editing, motion, growth)
  - **the micro-flash, every frame**
  - the full-power reveal
  - the end card
- **9:16:** `production/contact-sheets/v3-vertical/00-overview.jpg`
- **4K:** spot frames in `production/contact-sheets/v3-master/spot-frames.jpg`

---

# QC report (v1, historical)

**Date:** 2026-11-02. **Pipeline:** HyperFrames 0.8.230 (Chrome headless-shell 152, SwiftShader WebGL), 24 fps, 2 render workers, then the `src/utilities/finish.sh` grade and mux.

## 1. Lint and check
- `npx hyperframes lint` gives **0 errors, 7 warnings**. All 7 were reviewed and are intentional:
  - **nested_media_start_basis_ambiguous** ×3: the clip `data-start` values are composition-local, as intended.
  - **duplicate_media_discovery_risk** ×2: the same photo is used for different framings (forehand ×3, hero screenshot ×2).
  - **overlapping_gsap_tweens** on `#scr` at 13.00–13.10 s: a deliberate hand-off between two camera moves.
  - **gsap_timeline_set_initial_hide**: logo mode only.
- `npx hyperframes check` (full runtime/layout/contrast sweep) was **not run as a separate pass**. On this 4-CPU machine it would have competed with the master renders. It was replaced by the dense visual QC below (about 150 stills across every act, transition and key effect, in both formats) and by the snapshot passes during the build (`snapshot --at …`, about 70 stills).
- **Build issues found and fixed during QC:**
  - The scene canvas size was not stamped into the sub-compositions, so the vertical composition rendered a 1080×1080 crop. Fixed in `build.py`.
  - Chrome crashed while the disk was full. Fixed by routing TMPDIR and caches to tmpfs.
  - The `left:` tween stuttered. Changed to transforms.
  - Mismatched CSS filter lists made the award shot jump to near-black. Fixed with matched filter lists.
  - Spaces collapsed in the Act 6 document text. Fixed with `white-space: pre`.
  - The Jobs 1984 plate cropped his face out. Fixed with `object-position`.
  - The portrait stand-in had a black screenshot bar. Re-cropped.
  - Act 6 was too dark to read. UI lightness was raised for the masters.
  - The ball-wipe black hold was shortened.

## 2. Deliverable specs and loudness (ffprobe + EBU R128)

| File | Video | Duration | Size / avg bitrate | Integrated | True peak |
|---|---|---|---|---|---|
| `exports/master/POWER-LAUNCH-MASTER-4K.mp4` | H.264 High@5.1, **3840×2160 native render**, 24 fps, yuv420p, BT.709, CRF 21 (cap 5.5 Mb/s) | 165.0 s (3960 frames) | 54.4 MB · 2.6 Mb/s | −14.1 LUFS | −1.4 dBTP |
| `exports/preview/POWER-LAUNCH-PREVIEW.mp4` | H.264 High, 1920×1080 (Lanczos from the 4K render), 24 fps | 165.0 s | 61.6 MB · 3.0 Mb/s | −14.1 LUFS | −1.4 dBTP |
| `exports/vertical/POWER-LAUNCH-VERTICAL.mp4` | H.264 High, 1080×1920 dedicated composition, 24 fps | 165.0 s | 70.4 MB · 3.4 Mb/s | −14.1 LUFS | −1.4 dBTP |
| `exports/teasers/POWER-TEASER-15S-16x9.mp4` | 1920×1080 | 15.0 s | 7.8 MB | −14.1 LUFS | −1.2 dBTP |
| `exports/teasers/POWER-LOGO-REVEAL-6S-16x9.mp4` / `-9x16.mp4` | 1920×1080 / 1080×1920 | 6.0 s | 6.8 / 6.6 MB | −14.5 LUFS | −4.1 dBTP |
| `exports/social/POWER-DAY-7-TEASER-16x9.mp4` / `-9x16.mp4` | 1920×1080 / 1080×1920 | 6.0 s | 6.4 / 6.4 MB | −14.4 LUFS | −1.9 dBTP |

**Encoding and pipeline notes:**
- The 4K master's low average bitrate is content-driven: mostly slow camera moves on stills, with CRF 21. Fine detail is limited by the sources (e.g. IMAGE 01 is 1170 px, IMAGE 04 716 px), not by the encode. A higher-bitrate master can be made with `-crf 17` in `finish.sh` once disk space allows.
- Two spans of the 4K and vertical renders (118–125 s and 158–165 s) were re-rendered after QC fixes:
  - the particle-dissolve hand-off (the WebGL start moved 1 s earlier, to the moment the DOM card hides)
  - the sonic-logo spark position
- They were spliced frame-exactly with `src/utilities/render_patch.sh` + `splice_raw.sh`. Alignment was verified by PSNR (offset 0: 62.5 dB vs 54.7 dB at ±1 frame). The frame count is 3960 (exact).

Audio is AAC-LC 320 kb/s, 48 kHz, stereo, from the lossless master `assets/music/power-film-mix.flac`. The FLAC is −14.07 LUFS and −2.0 dBTP before AAC; AAC overshoot leaves it at about −1.4 dBTP.

## 3. Black, freeze and silence scans (all intentional)

| Detection | Time | Reason |
|---|---|---|
| black 0.00–1.21 | Open on black before the projector lamp strikes | Intended |
| black 19.33–20.71 + silence 19.30–20.91 | **Drop-out 1**: the projector stops, then a cut to black | Brief: "the projector stops, then cut to black" |
| black 129.29–142.75 | Act 6 fade, then **Act 7 on pure black** (white type covers <6% of pixels, below the detector threshold) | Brief: "pure black, no effects" |
| freeze ~129.7–132.3 + silence 129.86–132.24 | **Drop-out 2**: the silence before the decision | Brief: "Then: a pause of silence" |

No other black, freeze or silence was detected (thresholds: black ≥0.5 s at pix 0.06; freeze ≥2.5 s at −60 dB; silence ≥1 s at −50 dB). Logs: `renders/logs/qc-*.txt`.

## 4. Visual QC (contact sheets)
- **16:9:** `production/contact-sheets/final-preview/`
  - an overview at 1 frame per 3 s
  - 12-frame dense sheets on all 7 act transitions (`01–07`)
  - 12-frame dense sheets on all 7 key effects (`11–17`)
- **9:16:** `production/contact-sheets/final-vertical/00-overview.jpg`
- Earlier build sheets are in `production/contact-sheets/`.

## 5. Content checks
- [x] **Real photos used:** IMAGES 01, 03, 04, 05 and 07 plus four additional client photos. Nothing is generated. **No face is altered**; moves are crop, scale and translate only, and there is no 2.5D.
- [x] **Twin photo (IMAGE 05):** symmetric push, centred between the children. Neither child is singled out, and the identity question is flagged.
- [x] **Award:** the plaque, then the full stage. Supa Koto branding is preserved. No caption explains or inflates the award.
- [x] **Type is readable:** chapter labels are 20/1080 Geist Mono, archival tags 21, Act 7 lines 66, end card 46 and 112 (wordmark). Vertical captions are 46/1080 Instrument Serif with a shadow.
- [x] **No invented claims:**
  - No client names, metrics, results or prices appear on screen.
  - Act 6 is an original metaphor with generic file names ("untitled_01", "someday"…). No real business is depicted.
  - Website imagery is the real site, captured read-only.
  - The archival tags state only verifiable facts (years and names).
- [x] **No fabricated historical scenes:** real archival photographs only (5 verified PD/CC, 2 client-supplied under the private-use decision).
- [x] **VO** is a generic synthetic voice (Kokoro). It is not a clone, and it is logged.
- [x] **No copyrighted music:** the score is original, and "launch-songs" was never downloaded.
- [ ] **Open items:** see PROJECT-STATUS.md (treadmill clip, IMAGE 06/08, twin identity, releases, two Act 1 rights).

## 6. Known limitations
- The IMAGE 04 night photo is 716 px, so it is soft in 4K even after restoration.
- The IMAGE 02 slot holds a stand-in (the dark-room portrait, 548×957), which is soft in 4K.
- Act 1 plate 7 (Falcon 1) source is 640×480 and soft. It reads as archival.
