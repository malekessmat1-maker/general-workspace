# PROJECT STATUS: POWER launch film

*Updated 2026-11-02. **Current version: v3 "POWER ON"** (it supersedes v1 and v2).*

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
