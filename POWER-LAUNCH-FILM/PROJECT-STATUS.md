# PROJECT STATUS: POWER launch film

*Updated 2026-11-03. **Current: v8.4 PREVIEW** (v7.2, v7.1, v7, v5.1 below), waiting for client approval before any masters.*

## Version trail (newest first)

### v8.4: v8.3 with a liquid-glass P-mark end card, PREVIEW ONLY
**Files:** `exports/preview/POWER-V8.4-PREVIEW.mp4` and the 6 s end card alone, `exports/teasers/POWER-LOGO-LIQUIDGLASS-6S.mp4`.
- **The glass:** a WebGL refraction shader (`src/v8/glass.js`) over an analytic signed-distance P-mark built from the official vector.
- **Animation:** droplets merge into the shape, a wobble settles it, then a light sweep crosses it. It refracts and magnifies the last portfolio frame, which fades into ink with POWER-red light blooms.
- **Swap-in:** a client PNG placed at `assets/v8/logo/liquid-glass.png` replaces the shader automatically.
- **Build:** `PV=v84 python3 src/v8/plan_v8.py`, then run the pack engine, then `PV=v84 python3 src/audio/make_mix_v8.py && bash render-master.sh preview84 && bash render-master.sh logo84`.

### v8.3: v8.2 with the second half rebuilt (35.3 s to the end), PREVIEW ONLY
**File:** `exports/preview/POWER-V8.3-PREVIEW.mp4`
- **Build:** `PV=v83 python3 src/v8/plan_v8.py`, then run the pack engine on `src/v8/sfx_events_v83.json` → `V8.3-SFX-*`, then `PV=v83 python3 src/audio/make_mix_v8.py && bash render-master.sh preview83`.
- **New beats:**
  - multiplying montage mosaics (1→2→4→9 frames), a kaleidoscope of boots, a triptych, split screens and the lions rising panel by panel
  - a literal scrolling feed landing on Me at the zoo; the player pops in over a moving film wall, then zooms into a phone frame
  - MrBeast cut on every phrase, a 1903-vs-today split and a racing 60-second stopwatch
  - the acceleration with a year ticker and a racing film strip
  - a Kuleshov hyper-speed callback with EDIT
  - a raw-vs-POWER-edit wipe, then rapid proof cuts
- **Music:** the score builds harder through the second half.

### v8.2: five client notes on v8.1, PREVIEW ONLY
**File:** `exports/preview/POWER-V8.2-PREVIEW.mp4`
- **Build:** `python3 src/v8/onset_v8.py && PV=v82 python3 src/v8/plan_v8.py`, then run the pack engine on `src/v8/sfx_events_v82.json`, then `PV=v82 python3 src/audio/make_mix_v8.py && bash render-master.sh preview82`.
- **Gore:** no gore anywhere.
- **Captions:** each word appears on the first frame at or after its spoken onset (0 frames early).
- **Typography:** Montserrat captions and titles, with highlighted words in yellow `#FFD400`.
- **SFX:** only the client's SFX pack, placed by its own engine (reports `V8.2-SFX-PLAN.json`, `V8.2-SFX-SKIPS.md` and `V8.2-SFX-STEM.flac`).

### v8: "Same face. Different cut." (history of the cut, real archival only), PREVIEW ONLY
**File:** `exports/preview/POWER-V8-PREVIEW.mp4`, 1920×1080, 24 fps, 73.0 s.
- **Build:** `python3 src/v8/align_v8.py && python3 src/v8/plan_v8.py && python3 src/audio/make_mix_v8.py && bash render-master.sh preview8`.
- **Footage:** archive.org archival (`assets/v8/archival/`, logged in `production/reports/V8-FOOTAGE-LOG.md`), client MrBeast/Hormozi/Casey clips, and POWER's portfolio for the POWER section. No stock footage.
- **Film devices:** an academy 1.33 frame with sprocket edges that widens to 16:9 at "Today"; silver/sepia grade moving to faded colour, then modern colour; gate weave and projector flicker; light leaks and film burns at era changes; splice flashes on the Kuleshov cuts; an intentional frozen frame on "Same face" (with a slow push).
- **Sound:** an original synthesised score plus projector, train, gunshot, splice and runout effects; a hard silence before "They won with the edit".

### v7.2: real MrBeast and Hormozi footage, plus a "copy of the references" look, PREVIEW ONLY
**File:** `exports/preview/POWER-V7.2-PREVIEW.mp4`
- **Build:** `PV=v72 python3 src/v7/plan_v7.py && PV=v72 python3 src/audio/make_mix_v7.py && bash render-master.sh preview72`.
- **Look:** CSS overrides in `src/v7/v72.css`.
- **Comparison:** `production/contact-sheets/v7.2-compare/ref-vs-v7.1.jpg`.
- **Creator footage:** MrBeast and Hormozi lines cut from real footage (see `V7-CLIP-SLOTS.md`); the silhouette name cards are removed.
- **Look changes:**
  - footage-first, with paper and white surfaces instead of dark UI panels
  - the HUD and other UI overlays removed
  - the switch panel shown as a real object on paper
  - chapter titles in big serif on paper
  - screenshots on white
  - captions matched to measured reference values (60 px, wide word gaps, 1–3 words, centred)
  - warm and B&W grade, more film grain
  - end card: the P-mark on POWER red
- **Reference share:** 24 of 77 shots (31.2%, 34% of runtime).
- **Removed:** the v7 preview MP4, deleted for disk space with the coordinator's OK. Rebuild it with `bash render-master.sh preview7`.

### v7.1: v7 + many more lifted reference shots, PREVIEW ONLY
**File:** `exports/preview/POWER-V7.1-PREVIEW.mp4`
- **Build:** `PV=v71 python3 src/v7/plan_v7.py && PV=v71 python3 src/audio/make_mix_v7.py && bash render-master.sh preview71`. The cue sheet is `src/v7/plan71.json`.
- **Unchanged from v7:** captions, VO, switches, Casey slots and the mix approach.
- **Reference share:** 22 of 72 shots (30.6%, 32% of runtime; 34 clips or stills on screen). They come as cards, 2×2 grids, a polaroid collage and a framed clip.
- **Where the new shots come from:** crops in `src/v7/ref_pool71.json`, extracted by `src/v7/ref_extract_v71.py` to `assets/v7/client/r71-*`.
- **Pool caveat:** `ref_pool_v7.py` now picks the most detailed crop. Re-running it without `POOL_OUT` would rewrite the v7 pool (`ref_pool.json`) that v7's `ref-*.mp4` indices refer to, so don't.

### v7: reference-style "founder lesson" edit (Metro Media House style), PREVIEW ONLY
**File:** `exports/preview/POWER-V7-PREVIEW.mp4`, 1920×1080, 24 fps, 78.25 s (VO 76.75 s + end card).
- **Sources:** `src/v7/` holds the aligner, the cue sheet `plan.json`, the builder, the CSS and JS, and the QC. The creator clip slots live in `src/v7/slots.json` and are described in `production/reports/V7-CLIP-SLOTS.md`. The mix script is `src/audio/make_mix_v7.py`.
- **Render:** `bash render-master.sh preview7`.
- **Captions:** word-by-word captions synced to the ElevenLabs "Ezra" VO, aligned to the script's spelling. Max offset is 0.48 frames (`production/reports/V7-CAPTION-SYNC.md`).
- **Footage:** Casey Neistat vlog footage (client-supplied), lifted reference shots (client-supplied, caption-free crops only), POWER portfolio, Mixkit stock, and the power-switch / chapter motif.
- **Rights:** third-party client material is private-reference only. See `UNRESOLVED-RIGHTS.md` (v7 section).
- **QC:**
  - −13.8 LUFS, −2.7 dBTP, LRA 2.5.
  - No black frames (including single frames) and no freeze of 2 s or more.
  - Caption max offset 0.48 frames; 224/224 words within ±1 frame, inside title-safe, spelled as in the script.
  - Contact sheets: `production/contact-sheets/v7-preview/`.

### v5.1 — creator empathy + juicy pass (on top of v5) — PREVIEW ONLY
**File:** `exports/preview/POWER-LAUNCH-PREVIEW-v5.1.mp4` + `.srt`
- 1920×1080, 24 fps, 91.21 s.
- −13.9 LUFS, −2.1 dBTP, LRA 3.8.
- The 1080p render took 9 m 53 s.

**What changed from v5:**
- **Creator POV moments (22.4–28.4 s), one per beat, as original dark UI windows over the grey wall:**
  - 3:47 AM · still editing
  - a 400-clip timeline
  - "Render 6h 12m left"
  - a 4:32:10 stream VOD with the best moment buried at 3:58:41
  - live chat saying "clip that." with 0 clips created
  - "12 views" over a flatline analytics graph
  - a blinking cursor in "video ideas.txt"

  It has a warm lamp and monitor glow, notification toasts and pings, and a warm filtered groove from the song underneath.
- **Juicy snaps (47.2–51.2 s), each with a whoosh, pop and thump:**
  - a 16:9 → 9:16 clip-to-Short snap
  - BEFORE → AFTER on POWER's raw podcast vs its edit
  - "Same moment. Three levels." LIGHT → MEDIUM → COMPLEX, with a speed-ramped punch zoom on Complex
- **Streamer pack:** "NEW SUB", "+500 FOLLOWERS" and "RAID INCOMING" alert pops on POWER's stream-overlay piece, labelled "STREAMER PACK · ILLUSTRATIVE ALERTS". These are not results.
- **"They get it" lines in GROWTH (64.0–69.6 s):**
  - You film it.
  - We make it hit.
  - Long streams → short clips.
  - Raw footage → retention edits.
  - Built for creators. streamers. brands.

  These are facts about the services only, with no metrics.
- **Unchanged:** the VO (the client's Odom ElevenLabs read) and its timing. Every new pop, snap, alert and line is on the v5.1 cue sheet `src/v51/plan.json`.

### v5 — the 3D camera cut (`exports/preview/POWER-LAUNCH-PREVIEW-v5.mp4`)
- **Three.js camera layer:** `src/effects/fx5.js`
  - The founders' photos float as panels in a volumetric void. One camera flies panel to panel, with whips on the beat and 6-sub-frame motion blur.
  - Extruded Geist 3D type uses a key light and a red rim. "EMPIRES." shatters into particles that form the LOW POWER grid.
  - POWER ON has 3D arcs, a shockwave ring and a red light wave, with the extruded POWER word on the stressed word.
  - The P-mark is extruded in 3D: a gloss body with a red emissive dot that lands last, a light sweep and an anamorphic flare.
- **Framing:** letterboxed 2.39:1 until the POWER ON drop.
- **DOM 3D moves:** the timeline tilts, 16:9/9:16 cards rotate apart, motion clips sit on rotating cards, the chess film plays on a floating screen the camera pushes into, the camera arcs around the growth constellation, and a light sweep re-ignites the wall.
- **Shake:** camera shake on the big hits.
- **Not rendered:** the v5 4K, vertical and teasers were stopped at the client's request (v5.1 replaces them).

### v4.1 — the client's ElevenLabs "Odom" VO, re-timed
**Files:**
- `exports/preview/POWER-LAUNCH-PREVIEW-v4.1.mp4`
- `exports/master/POWER-LAUNCH-MASTER-4K-v4.1.mp4` (347 MB)

**Stressed-word sync:** ATTENTION / POWER / MOVE / FINAL each land within ±1 frame of their SFX hit (`production/reports/SYNC-KEYS-v4.1.md`).

### v4 — founders cold open, no personal photos, the first beat-synced cue sheet
**Files:**
- `exports/preview/POWER-LAUNCH-PREVIEW-v4.mp4`
- `exports/master/POWER-LAUNCH-MASTER-4K-v4.mp4` (Chatterbox VO)

**Docs:**
- `production/SCRIPT-V4.md`
- `production/scripts/VO-V4-TAGGED.md`
- `production/voiceover/ELEVENLABS-SPEND.md` (0 credits used: the connected workspace was unusable)

## Open items for the client
1. **Approve v5.1.** After approval: the 4K master, the vertical (its own composition; the v5 vertical was checked in snapshots), and the 15 s and 6 s pieces (`bash render-master.sh` targets exist for v5).
2. **Music:** "Drip Too Hard" (Lil Baby & Gunna) is a commercial recording. It is fine for this private film only; a master and sync licence is needed for any public use.
   - "POWER" (Kanye West, 11.6 MB) was too large for the Drive connector. Re-upload a trimmed copy under 6 MB if wanted.
3. **VO rights:** the Odom voice was generated on the client's own ElevenLabs account. Commercial use depends on their plan.
4. **Founder media** (Commons / NASA) is logged in the LICENSE-REGISTER. It is historical context only and implies no endorsement. Spec-edit portfolio pieces need clearance before any public use (see v3.1 below).
5. **Disk:** the work disk has only about 0.7 GB free. The superseded v4 4K master (335 MB) could be removed to make room for the v5.1 4K.

---

# Previous status (v3.1 and earlier), kept for reference


*Updated 2026-11-02. **Current version: v3.1 "POWER ON" with POWER's own portfolio footage** (it supersedes v3, v2 and v1).*

## v3.1: the client's v3 note and the answer

| Note | v3.1 |
|---|---|
| "Use the footage from the website, better, not this" | **Every Mixkit clip is gone.** All footage now comes from POWER's own work videos on power-studio.vercel.app: 21 Selected Work and Before/After videos plus the stream background, downloaded read-only. The script, structure, POWER LEVEL meter, VO and score timing are **identical to v3**. Only the footage changed. |
| No UI screenshots or page scrolls | None are used. Only the portfolio *videos* appear. Some of POWER's own motion pieces show an editing app or a YouTube page *inside the piece*, because that is the work. |

**Footage map**
- **Acts 1–2 (grey, dying):** the raw sides (raw podcast, raw clip, Before/After raw) and the LIGHT level, desaturated, on the 3D wall. The camera-off shot is replaced by the raw podcast losing power in a CRT shut-off.
- **Act 4:**
  - Raw podcast → documentary, cut live: jump cuts, captions, a B-roll insert from POWER's edit, and colour returning as the raw moment is wiped to the edited one.
  - Raw clip → finished Short.
  - A split: luxury talking-head (16:9) beside the high-retention short and Podcast clip → Short (9:16).
- **Act 5:** a beat-cut montage of animated thumbnail, 3D YouTube homepage, Type 3 hybrid, thumbnail wall and stream overlay. **The 3D hero is POWER's real Blender chess film "Puppeteer"**, which *replaces* v3's CG knight. The real work is stronger, and showing an invented 3D piece in a portfolio film would misrepresent it.
- **Act 6:** a constellation of the financial documentary (16:9), neon podcast story and masterclass intro (9:16), and the curiosity-gap explainer and story beat with captions (1:1 crops).
- **Act 7:** unchanged.
- **Act 8:** the wall re-ignites in colour with each raw tile's finished counterpart, including COMPLEX/MEDIUM levels, documentary, neon podcast and masterclass intro.

**Grade:** one look. Grey, low contrast and dim at low power; full colour and contrast once the meter crosses into colour (Act 4 colour return, at 36.6 s).

## Deliverables (v3.1)

| Deliverable | File | Spec |
|---|---|---|
| **Preview v3.1** | `exports/preview/POWER-LAUNCH-PREVIEW-v3.1.mp4` + `.srt` | 1920×1080, 24 fps, 90.0 s, 115.3 MB (10.2 Mb/s), −14.2 LUFS, −1.4 dBTP |
| **4K master v3.1** | `exports/master/POWER-LAUNCH-MASTER-4K-v3.1.mp4` + `.srt` | 3840×2160 native render, H.264 High@5.1, 90.0 s, 342.3 MB (30.4 Mb/s), −14.2 LUFS, −1.4 dBTP |
| **Vertical v3.1** | `exports/vertical/POWER-LAUNCH-VERTICAL-v3.1.mp4` + `.srt` | 1080×1920 dedicated composition, 90.0 s, 114.1 MB (10.1 Mb/s), −14.2 LUFS, −1.4 dBTP |
| 15 s teaser v3.1 | `exports/teasers/POWER-TEASER-15S-16x9-v3.1.mp4` + `.srt` | 15.1 s, −13.4 LUFS, −1.9 dBTP (wall → POWER ON → MAKE IT → chess film → full power → logo) |
| 6 s logo reveal v3.1 | `exports/teasers/POWER-LOGO-REVEAL-6S-{16x9,9x16}-v3.1.mp4` | The logo is unchanged (client: "may stay as is"), so these are identical copies of v3 |

**Re-render:** `bash render-master.sh <preview31|master4k31|vertical31|logo6v31|teaser15v31|allv31>`.

**Sources:**
- `src/scenes/v31-{a12,a4,a5,a6,a78}.html` (Acts 3 and the meter reuse `v3-a3`, `v3-meter`)
- `src/utilities/build.py` (`hero31` / `hero31_4k` / `vertical31`, wall lists `WALL1_31` / `WALL8_31`)
- `src/utilities/docs_v31.py`, `cut_teaser15_v31.sh`, `capture_portfolio.cjs`

**Footage:**
- Originals: `assets/portfolio/`
- 24 fps working copies: `assets/footage/v31/`
- Logged as W01–W22 in `production/licensing/LICENSE-REGISTER.csv` and in `production/asset-manifest/ASSET-MANIFEST.md`

**Docs:**
- `production/TIMELINE.md` and `SHOT-LIST.md` (v3.1; v3 copies kept as `-v3`)
- `production/reports/QC-REPORT.md`
- `production/contact-sheets/v3.1-{preview,vertical,teaser}/`

## Needs the client's input (v3.1)
1. **Spec edits of public figures.** The site says the talking-head pieces are *"spec edits of public interviews and podcasts… not client work"*. They show recognisable public figures, and the underlying interview footage belongs to its original publishers. They are fine for this **private** film, which you approved. **Before any public release:**
   - clear them or swap them for real client work;
   - or add an on-screen "spec edits" disclosure.

   The film never names anyone or calls them clients. One exception: the masterclass intro's own burned-in title card shows the speaker's name for about 0.5 s in a small Act 6 tile (~66.3 s), because that is how the piece was made.
2. **Real client work.** When POWER has published client work, send it and it can replace the spec pieces one-for-one.
3. **Missing as video:** the animated subscribe button, the YouTube end screen and the stream alerts exist on the site only as page code, not video files. If you want them in the film, send screen-recorded exports at 1080p or above.
4. **Higher-resolution masters.** Every site video is 720p (the stream background is 540×960). The 4K master upscales them. Sending the original project exports (1080p/4K) would sharpen the 4K master.
5. Still open from v3: approve the narrator voice and the micro-flash photos, releases if public, and the site inconsistencies (revisions "unlimited" vs "3"; "no thumbnail design" vs the thumbnail motion pieces).

---

# Previous status (v3), kept for reference


## v3: the client's v2 notes and the answer

| Note | v3 |
|---|---|
| "I don't want it about me" | A **brand film** about what POWER is and does. No personal story. |
| "Remove the tennis court" | Gone. There is no tennis anywhere. |
| "Don't talk about my pictures… just a brief… not visible this long… make it so fast" | One **micro-flash** in Act 7: **10 photos in 1.33 s, 2–3 frames each (max 3)**, with white flash frames between. Never named or narrated. |
| "Be creative; relate it to what POWER offers and what POWER is" | One idea: **POWER is literal.** A **POWER LEVEL meter** charges raw grey footage from **3% LOW POWER** through **01 EDITING**, **02 MOTION** and **03 GROWTH** to **100% FULL POWER**. It is grounded only in the website-audit facts: a content production studio, long/short-form editing, motion design and Blender 3D, strategy and distribution, EDITING · MOTION · GROWTH, "From the first frame to the final post.", "Content that commands attention." and "Choose your level of POWER." |

- **Not shown:** no website UI or screenshots, no numbers, no metrics, no client names.
- **Brand:** the real P-mark (red dot lands last), Geist and Geist Mono, red `#E31737`, ink and paper.

## Deliverables (v3)

| Deliverable | File | Status |
|---|---|---|
| **Preview v3** | `exports/preview/POWER-LAUNCH-PREVIEW-v3.mp4` + `.srt` | 1920×1080, 90 s, 115.8 MB, −14.2 LUFS, −1.4 dBTP |
| **4K master v3** | `exports/master/POWER-LAUNCH-MASTER-4K-v3.mp4` + `.srt` | 3840×2160 native, 90 s, 342 MB (30.4 Mb/s), −14.2 LUFS, −1.4 dBTP |
| **Vertical v3** (own composition) | `exports/vertical/POWER-LAUNCH-VERTICAL-v3.mp4` + `.srt` | 1080×1920, 90 s, 114.5 MB, −14.2 LUFS |
| 15 s teaser v3 | `exports/teasers/POWER-TEASER-15S-16x9-v3.mp4` + `.srt` | 15.1 s, −13.4 LUFS |
| 6 s logo reveal v3 | `exports/teasers/POWER-LOGO-REVEAL-6S-{16x9,9x16}-v3.mp4` | 6.0 s, −14.2 LUFS |
| Audio | `assets/music/power-film-mix-v3.flac` + `.m4a`, `assets/music/stems-v3/*`, `production/voiceover/chatterbox-v3/final/vo-stem-v3.flac` | −14 LUFS target |

**Re-render:** `bash render-master.sh <preview3|master4k3|vertical3|logo6v3|logo6v3v|teaser15v3|allv3>`.

**Sources:**
- `src/scenes/v3-*.html`
- `src/effects/fx3.js` (3D knight)
- `src/utilities/plan_v3.py` (timing, meter, spark)
- `src/audio/make_score_v3.py`, `make_vo_v3.py`, `pick_vo_v3.py`

**Docs:**
- `production/SCREENPLAY.md`, `TIMELINE.md`, `SHOT-LIST.md`, `scripts/VO-SCRIPT.md` (all v3)
- the v1 and v2 versions, kept with `-v1` / `-v2` suffixes

**Footage:** 10 Mixkit clips (Free licence, verified per clip page, evidence in `production/licensing/evidence/v3/`), plus the previously verified Mixkit 1781.

**Voice:** Chatterbox (MIT), a generic synthetic deep male narrator. **It is not a clone.** No real person's audio was used as a reference.

## v1 and v2
- v1 and v2 exports remain in `exports/` with their own names.
- The v2 vertical/4K renders were **stopped** at the client's request. No v2 4K or vertical exists. The v2 preview and v2 15 s teaser exist.

## Needs the client's input
1. **Approve the v3 direction and the narrator voice**, or record your own VO (the guide is in `production/recording-guide/`; the lines are in `production/scripts/VO-SCRIPT.md`).
2. **The micro-flash photos:** confirm the 10 photos are OK. The list is in `TIMELINE.md`; the twin photo is used for 2 frames, as a full frame.
3. **Releases** for anyone recognisable in those photos, if the film goes public.
4. **Website inconsistencies** to fix on the site itself (see WEBSITE-AUDIT.md): revisions "unlimited" vs "3", and thumbnails.
5. The v1 Act 1 founder images are **not used in v3**, so that rights question no longer applies to v3.

## Notes
- No servers or background processes are left running. Nothing was committed. The live website was not modified.
