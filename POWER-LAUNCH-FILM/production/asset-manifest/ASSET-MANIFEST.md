# POWER launch film: asset manifest

Source: Google Drive folder **claude-cook** (inventory: `drive-inventory.json`). Downloaded one file at a time through the Drive connector on 2026-11-02.
- **Originals** (byte-identical, never modified): `assets/personal/unsorted/originals/`, hard-linked into `_src/drive/`.
- **Full-quality conversions** (HEIC to JPG q95, EXIF orientation applied): `assets/personal/unsorted/converted/`.
- **Sorted by act:** `assets/personal/{childhood,tennis,gym,award,treadmill}/`.
- **Render derivatives** (resized, gentle restoration only, `-bg.jpg` = blurred fill plates): `assets/img/`. Script: `src/utilities/prep_images.py`.
- **Contact sheets:** `production/contact-sheets/personal-photos-contact-sheet.jpg`, plus `video-*.jpg` for the four MP4s.

**Faces:** no face was retouched, warped, replaced or generated. Every move is a crop, scale or translate of the real pixels, a colour grade, or grain. There is no 2.5D segmentation, because no clean matte was available and rembg is not installed. A quality Ken Burns or crop pan is used everywhere.

## Mapping to the brief (IMAGE 01–08)

| ID | Brief subject | File used | Status |
|---|---|---|---|
| 01 | Gym with two friends | `411E0E2A-BA47-49A6-9896-C5FF7D6BE587.JPG` | ✅ found |
| 02 | Treadmill video | `v24044gl0000db7s28fog65qj6v8cr60.MP4` (11.4 MB). This is probably the clip: it is the only MP4 that isn't a downloaded TikTok reference. | ❌ **NOT TRANSFERABLE.** The connector limit is ~6 MB. The slot is held by a stand-in (see Act 4). |
| 03 | Supa Koto award on stage | `DSC_6327.JPEG` | ✅ found |
| 04 | Night tennis, older photo | `1000006205.JPG`: night clay court, holding a **trophy** (no racket visible), with a woman | ✅ found (the brief says "racket"; the photo shows a trophy) |
| 05 | Childhood with twin | `20170806_183704_Original.jpg`: two boys, one in blue Adidas, one in white holding a trophy | ✅ found. ⚠ **Which child is the client is NOT confirmed.** |
| 06 | Clay court, looking down at the ball | None of the supplied files shows this. | ❌ missing. `IMG_0756_Original.HEIC` (open clay court) stands in as the wide court. |
| 07 | Forehand action on clay | `IMG_4532.heic`: the ball is visible in the frame | ✅ found |
| 08 | Childhood tennis certificates | None of the supplied files shows this. | ❌ missing (see MISSING-ASSETS.md) |

## Per-file manifest

Act numbers refer to the brief's 8 acts. Timings are in the 165 s film.

| File (original) | Pixels / aspect | Subject and placement | Quality | Best crop | Act / time | Movement in the film | Restoration |
|---|---|---|---|---|---|---|---|
| `20170806_183704_Original.jpg` (IMAGE 05) | 3096×4128, 3:4 | Two children, centred. Faces at about 22%/33% and 62%/33%. Trophy at 73%/48%. | Good phone photo, daylight | 3:4 print on a blurred plate (16:9). Full-bleed, centred at 42%/38% (9:16). | 2 · 20.4–31.6 | Slow symmetric push of 1.00 to 1.11, centred **between** the children. Then a film-burn match dissolve aligned on the trophy. | Warm grade (sepia 0.22), light leak, flicker |
| `0a727a69-faa5-4fa8-a920-8965c3ccb9a2.JPG` | 1200×1600, 3:4 | Him (right, about 77%) with a coach and trophy. "Rackets Academy" banner. | Medium (smoothing applied) | 3:4 print | 2 · 30.1–35.6 | Enters aligned on the trophy at 1.30×, then a pull-back to the full frame | Light smoothing, unsharp, warm grade |
| `E4975232-2C31-47D8-9EEC-CE3D5679E21A.JPG` | 2062×3664, 9:16 | Selfie, medal in the lower right | Good | Crop pan from the medal (66%) to the eyes (30%) | 2 · 35.0–40.6 | Macro on the medal, then a tilt to the eyes | none |
| `1000006205.JPG` (IMAGE 04) | 716×722, ~1:1 | Him (left of centre) holding a trophy. A woman on the right, others in the background. Rounded phone-screenshot corners at the bottom (cropped out). | Low-res, noisy | Full-bleed at 46%/44% | 3 · 41.0–46.6 | Slow push of 1.00 to 1.09. Breathes for 5 s. | Median denoise, +6% exposure, 2.2× Lanczos, unsharp, warm night glow, grain |
| `IMG_0756_Original.HEIC` | 4032×3024, 4:3 | Him (31%) and a coach (52%) on an open clay court, with trophy. Floodlights. | Very good | Full-bleed. Object-position 30% on 9:16. | 3 · 45.5–52.0 | Wide, then a slow push to 1.22 toward him | none |
| `IMG_4532.heic` (IMAGE 07) | 4032×2268, 16:9 | Forehand follow-through. Player at about 60%/45%. **Real ball** at 17.4%/42.6%. | Very good | Native 16:9. Object-position 65% on 9:16. | 3 · 52.0–64.8 | (a) Rack-focus macro on the real ball. (b) **Hard cut on the impact sound** at 53.0 to the full frame, then a pull-out of 1.18 to 1.02. (c) A tight, quieter framing at 1.95 to 1.72 that darkens. No fake racket or ball motion. | none |
| `411E0E2A-BA47-49A6-9896-C5FF7D6BE587.JPG` (IMAGE 01) | 1170×1560, 3:4 | Him centred in a dark hoodie, two friends in white | Good | 3:4 print. Full-bleed on 9:16. | 4 · 72.4–79.9 | Tight on him (2.1×), then a slow reveal of all three. Counter-drifting blurred plate (parallax). | none |
| `IMG_8109.JPG` | 721×1560, screenshot (black bars and a timestamp overlay cropped off) | Him standing in a dark room | Low-res | Print 548×957 | 4 · 78.9–86.0 (**IMAGE 02 treadmill slot stand-in**) | Crop tilt from the floor up to the face | Smoothing, unsharp, cool shadows |
| `DSC_6327.JPEG` (IMAGE 03) | 6048×4024, 3:2 | Presenter (left) and him (right) holding a plaque, centred. "SUPA KOTO · Annual Meeting & Ramadan Iftar · 28 February" backdrop. Truss lights. | Excellent (DSLR) | Full-bleed. The 9:16 crop holds both men. | 5 · 86.0–99.0 | Rack-focus macro on the plaque at 3.3×, a hold, a 7 s pull-back to the whole stage, a slow push, and a darkening grade on "But I knew I wasn't finished" | none. Branding preserved. |
| `7fa7f168-…JPG` | 960×1280 | Him in a hoodie with an Arabic print, thumbs up, a friend behind | Good | n/a | **unused**. Alternative for Act 4. | n/a | n/a |
| `IMG_5225.HEIC` | 1737×3088 | Pensive selfie, black tee | Good | n/a | **unused**. Alternative for Act 6 or 7. | n/a | n/a |
| `IMG_6548.HEIC` | 2268×4032 | Graduation night: him and friends in gowns | Good, night | n/a | **unused**. Recommended for an "education" beat in a later cut (client to confirm). | n/a | n/a |
| `IMG_7223.JPG` | 1242×2208 | Night selfie with friends | Low light | n/a | unused | n/a | n/a |
| `IMG_8107.JPG` | 976×1560 | Elevator mirror selfie with a friend | OK | n/a | unused | n/a | n/a |
| `IMG_4485.heic` | 2268×4032 | Shirtless mirror selfie | n/a | n/a | **unused, deliberately** (private) | n/a | n/a |
| `IMG_9098_Original.jpg` | 4284×5712 | Framed event photo with the caption "Ahmed & Menna", three people | Good | n/a | unused (a family event with third parties; not part of the brief) | n/a | n/a |
| `cf545ff1-…_Original.jpg` | 739×1600 | Screenshot of an Instagram post by a tournament account ("2024 J300"), action shot | Low-res, third-party post | n/a | unused (third-party photo with unclear rights). Could illustrate tournament play once cleared. | n/a | n/a |

## Videos in claude-cook

Each video was inspected frame by frame (contact sheets are in `production/contact-sheets/video-*.jpg`). **None of the four downloadable MP4s is personal footage.** They are TikTok downloads used as inspiration (see `production/reports/REFERENCE-ANALYSIS.md`).

| File | Spec | What it is |
|---|---|---|
| `v15044gf0000d7m1t4nog65n5goo8180.MP4` | 1020×576, 30 fps, 16.8 s | TikTok @anh_businessledger: New York finance montage (JPMorgan, Morgan Stanley, Bank of America) with serif title type. **Reference.** |
| `v15044gf0000db5tbj7og65s6chufl30.MP4` | 576×1024, 30 fps, 42.9 s | TikTok @substox.com: Morgan Stanley history explainer (archival, charts, headlines). **Reference.** |
| `v1c044g50000d6om9anog65jv57oi900.MP4` | 576×1248, 30 fps, 13.5 s | Screen recording of a CapCut "coming soon / your brand" template (@sanm.template). **Reference.** |
| `v24025gl0000d0qospfog65onbieudl0.MP4` | 576×576, 30 fps, 22.1 s | TikTok @abacusstudyuk: B&W "BUSINESS" luxury montage. **Reference.** |
| `v24044gl0000db7s28fog65qj6v8cr60.MP4` | 11.4 MB, not downloadable | **Probably the treadmill clip (IMAGE 02).** See MISSING-ASSETS.md. |

## Founder web images in claude-cook (~20)

Rights are unknown. Under the client's **private-use decision** of 2026-11-02 (see `production/licensing/UNRESOLVED-RIGHTS.md`), two are used unwatermarked in Act 1:
- `House where Facebook was built is up for rent.jpeg` (the early Facebook house interior, credited "© MCT" on the image). Act 1, 12.8–14.8.
- `images (7).jpeg` (a newspaper clipping, "Dot-commer puts profits into reliable, cheap rocket", about SpaceX). Act 1, 14.8–16.6.

The other ~18 were not downloaded, to save the connector and context.

## Archival plates with verified licences (Act 1)

See `production/licensing/LICENSE-REGISTER.csv`. In `assets/historical/commons/`:
- Altair 8800 Byte advert, 1975: public domain
- Apple-1 at the Computer History Museum: CC BY-SA 4.0
- Steve Jobs and Macintosh, January 1984, by Bernard Gotfryd: public domain (Library of Congress)
- Mark Zuckerberg, 2005: CC BY 2.5
- Falcon 1 Flight 4 liftoff, 2008: CC BY-SA 3.0

All are shown graded to B&W or sepia in a projector gate.

## Website (Act 8)

See `production/reports/WEBSITE-AUDIT.md`. Captures are in `assets/website/`, and the cut segments are in `assets/footage/website/`.

## v3.1 — POWER portfolio footage (power-studio.vercel.app, client-owned)

Downloaded read-only on 2026-11-02 from the site's **Selected Work** grid and **Before / After** levels (discovery by `src/utilities/capture_portfolio.cjs` → `assets/portfolio/discovery.json`; plain HTTPS GETs of the public `.mp4`/`.jpg` files, nothing on the site changed).
- **Originals** (byte-identical): `assets/portfolio/<name>.mp4` + poster `<name>.jpg`.
- **Working copies** (24 fps H.264, CRF 16, GOP 24, no audio): `assets/footage/v31/<name>.mp4`; Act 1 wall loops (raw sides + Light level ×3 = 36 s): `assets/footage/v31/*-loop.mp4`.
- **Site disclaimer, carried into the film's paperwork:** *“The talking-head pieces are spec edits of public interviews and podcasts, made to show the craft; they are not client work.”* In the film no person is named or labelled as a client; the client approved private use (2026-11-02).
- All sources are 720p (1280×720 or 720×1280; stream-bg 540×960). The 4K master upscales them (no generative upscaling).

| ID | File | Spec | Site label | Used in v3.1 |
|---|---|---|---|---|
| W01 | `iman-luxury.mp4` | 1280×720, 14.0 s | Luxury talking-head edit (16:9, spec edit) | Act 4 split (16:9 long-form); Act 8 wall |
| W02 | `mrbeast-retention.mp4` | 720×1280, 13.0 s | High-retention short (9:16, spec) | Act 4 split (9:16); Act 8 wall |
| W03 | `chess-3d.mp4` | 1280×720, 16.0 s | Puppeteer - 3D chess film (Blender 3D) | Act 5 3D hero (49.8-57.4 s), replaces v3 CG knight; teaser |
| W04 | `robert-doc.mp4` | 1280×720, 14.0 s | Financial documentary (spec) | Act 6 constellation 16:9 master tile; Act 8 wall |
| W05 | `luke-podcast.mp4` | 720×1280, 15.2 s | Podcast clip -> Short (spec) | Act 4 split (second 9:16); Act 8 wall |
| W06 | `podcast-neon.mp4` | 720×1280×, 12.0 s | Neon podcast story (spec) | Act 6 constellation 9:16; Act 8 wall |
| W07 | `eric-edmonds.mp4` | 720×1280×, 12.0 s | Masterclass intro (spec) | Act 6 constellation 9:16; Act 8 wall |
| W08 | `luke-type3.mp4` | 720×1280, 9.5 s | Type 3 hybrid edit (motion) | Act 5 motion montage |
| W09 | `mg-thumbnail-design.mp4` | 1280×720, 17.9 s | Thumbnail design, animated (motion) | Act 5 motion montage |
| W10 | `mg-thumbnail-wall.mp4` | 1280×720, 12.2 s | Thumbnail wall (motion) | Act 5 motion montage |
| W11 | `mg-youtube-3d.mp4` | 1280×720, 9.9 s | 3D YouTube homepage (motion) | Act 5 motion montage; Act 8 wall |
| W12 | `mg-curiosity-gap.mp4` | 1280×720, 11.5 s | Curiosity gap explainer (motion) | Act 6 constellation 1:1 crop |
| W13 | `mg-click-story.mp4` | 1280×720, 18.1 s | Story beat with captions (motion) | Act 6 constellation 1:1 crop; Act 8 wall |
| W14 | `stream-bg.mp4` | 540×960, 7.4 s | Stream alerts & overlay - background (streamer pack) | Act 5 motion montage |
| W15 | `robert-raw.mp4` | 1280×720, 12.0 s | Raw podcast -> documentary: RAW side (transformation, spec) | Act 1 wall (grey); Act 2 shut-off shot; Act 4 jump cuts + colour-return grey layer |
| W16 | `robert-edit.mp4` | 1280×720, 12.0 s | Raw podcast -> documentary: EDIT side (transformation, spec) | Act 4 B-roll insert + colour return; Act 8 wall |
| W17 | `luke-raw.mp4` | 720×1280, 12.0 s | Raw clip -> finished Short: RAW side (transformation, spec) | Act 1 wall (grey); Act 4 raw short (grey) |
| W18 | `luke-edit.mp4` | 720×1280, 12.0 s | Raw clip -> finished Short: EDIT side (transformation, spec) | Act 4 finished short; Act 8 wall |
| W19 | `iman-raw.mp4` | 1280×720, 12.0 s | Before/After - raw (Same moment. Three levels.) | Act 1 wall (grey) |
| W20 | `iman-edit.mp4` | 1280×720, 12.0 s | Before/After - LIGHT level | Act 1 wall (grey, desaturated) |
| W21 | `level-medium.mp4` | 1280×720×, 12.0 s | Before/After - MEDIUM level | Act 8 wall |
| W22 | `level-complex.mp4` | 1280×720×, 12.0 s | Before/After - COMPLEX level | Act 8 wall |

**Not available as video on the site** (DOM/CSS-built, no media file): Animated subscribe button (1:1), YouTube end screen, stream alerts (only the stream background exists as video). These beats are covered by other motion pieces; no stock was used in their place.
Posters seen but not used: facecam.jpg, card-edit-a/c.jpg, hook-still.jpg, phone-a/c.jpg.
**Mixkit:** v3.1 uses **no** Mixkit footage (F02–F11 remain registered for v3 only).

## v4: founder and rocket media for the cold open (private film, client-approved)

**Personal photos:** **none.** v4 uses no personal photo of the client. The v3 micro-flash (Act 7) is deleted, and QC confirms that no v4 composition references `assets/personal/` or `assets/img/flash/`.

**Wikimedia Commons** (`assets/founders/img/`; licences in `assets/founders/commons-sources.json` and LICENSE-REGISTER rows A01–A14):
- Fetched as 1920 px standard thumbnails. Wikimedia rate-limits this session's shared egress IP, and its policy asks bulk clients to use thumbnail sizes.
- Used:
  - apple-garage (CC BY-SA 2.0)
  - zuck-2005 (CC BY 2.5)
  - jobs-iphone-2007-b, jobs-leopard-2008, jobs-gates-2007, zuck-f8-2008-a/b, bezos-robotcoop-2005, gates-2014, google-first-server (CC BY 2.0)
  - apple-1-2019, musk-press (CC BY-SA 4.0)
  - bezos-2005, musk-2019 (public domain)
- Also reused from v1: falcon1-flight4-2008 (CC BY-SA 3.0) and apple-1-1976-chm (CC BY-SA 4.0).
- Downloaded but not used: jobs-keynote-2008 (a text slide), gates-1998.
- Failed with HTTP 429 (rate limit): jobs-iphone-2007-a, musk-raes-2008, windows-1-1986, and the **Falcon Heavy twin-booster landing video**. That video can be added later from a different network.

**NASA** (public domain): `assets/founders/video/nasa-pace-{liftoff,flame,engine,landing,lz1}.mp4`.
- 24 fps cuts from *NASA/SpaceX PACE Isolated Launch and Landing Views* (KSC-20240208, images.nasa.gov).
- `landing.mp4` is a copy of lz1: the Falcon 9 first-stage touchdown at Landing Zone 1.

**Client Drive images (claude-cook):**
- The 23 founder web thumbnails are 16–100 KB each, with unclear origin and watermarks.
- The Drive connector returns small files inline as base64. All 23 would cost about 350k tokens of context.
- The Commons originals are higher quality with clear licences, so they replace the thumbnails.
- The two already-local Drive images (the Facebook house and the SpaceX newspaper clipping) are kept in `assets/historical/founder-placeholders-RIGHTS-NOT-CLEARED/` but are not used in v4.

**Music** (`_src/drive/launch-songs/`, one file at a time through the Drive connector):

| File | Tempo / energy | Result |
|---|---|---|
| "Drip Too Hard" (Lil Baby & Gunna) | 74.98 BPM; quiet 2-bar intro; drop on bar 2 beat 3; 4-bar breaks at bars 10, 16, 29 and 35; outro keys from 128.7 s | **Chosen.** It has the clearest dynamics, with natural drops for POWER ON and FULL POWER. |
| "In & Out" (Rich Amiri) | 154 BPM; flat energy apart from one breakdown at 62–74 s | Not used |
| "Paranoid" (Rich Amiri) | 102 BPM; flat energy | Not used |
| "EURO JACK" (GoVanni) | 125 BPM; flat energy | Not used |
| "POWER" (Kanye West) | — | 11.6 MB, too large for the connector (limit about 6 MB). The client could re-upload a trimmed copy under 6 MB. |
