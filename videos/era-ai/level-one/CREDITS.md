# LEVEL ONE — asset credits

No paid AI services and no AI-generated images or video were used. Everything on screen is real-time 3D
(Three.js, rendered in HyperFrames via SwiftShader), procedural geometry and procedural canvas textures,
HTML/CSS overlays, and real ERA output footage. The audio is synthesised in numpy.

| Asset | Where it is used | Source | Licence |
|---|---|---|---|
| three.js r170 (`three.module.js`, `GLTFLoader`, `BufferGeometryUtils`, `SkeletonUtils`, `RoomEnvironment`) | the whole 3D layer | npm `three@0.170.0` (https://github.com/mrdoob/three.js), vendored in `assets/vendor/three/` | MIT (`assets/vendor/three/LICENSE`) |
| WebXR Input Profiles generic-hand models `left.glb` / `right.glb` | the hero's hands (re-rigged into a bone hierarchy, re-skinned as toon game hands with glove/skin vertex colours, an emissive knuckle strip and an ink outline; glove cuffs + sleeves added procedurally) | npm `@webxr-input-profiles/assets@1.0.20`, `dist/profiles/generic-hand/` (https://github.com/immersive-web/webxr-input-profiles) | MIT, © 2019 Amazon |
| GSAP 3 (`gsap.min.js`) | HUD / cards / end-card timeline | reused from `../remarkable/assets/vendor/` (https://gsap.com) | GSAP Standard "no charge" licence |
| Fonts: Bricolage Grotesque, JetBrains Mono, Inter, Instrument Serif (italic) | HUD, cards, canvas textures, end card | reused from `../remarkable/assets/fonts/` (Google Fonts) | SIL Open Font License 1.1 |
| ERA output clips `f00`–`f10` | monolith screens, loot clips, caption screen, tunnel streaks, 9:16 canyon walls, desk monitor (pre-extracted to frame atlases in `assets/atlas/`) | `../concepts/_footage/` (the user's own ERA launch footage) | owned by the user |
| Desk, keyboard, monitor, mug, cans, lamp, sticky note, room, timeline world, monoliths, dunes, timecode moon, portals, orbs, render-bar boss, voxels, tunnel | all scenes | built procedurally in `film/*.js` (geometry + canvas textures) | original |
| Score + SFX | `assets/audio/era-level-one.wav` | synthesised by `scripts/make_track.py` (instrument library adapted from `../remarkable/scripts/make_track.py`) | original |

Kenney / Quaternius / ambientCG packs were considered but not needed: every prop was cheaper to build
procedurally at the poly budget SwiftShader allows.

---

# v2 additions (`era-level-one-v2.mp4`)

## Mixkit stock footage — Mixkit Stock Video Free License (https://mixkit.co/license/#videoFree)
Free for commercial use, no attribution required. Each clip's own page was fetched and checked for the "Stock Video Free License"
label (not "Restricted"); results in `_src/mixkit_index/verified.json`. Downloaded at 1080p into `_src/mixkit1080/`, cut and graded by
`scripts/cut_stock.sh` (one look: lifted blacks, teal shadows, warm highlights, vignette), all muted.

| Mixkit id | Title | Page | Used as |
|---|---|---|---|
| 51609 | Fingers pressing the backlit gaming keyboard | https://mixkit.co/free-stock-video/fingers-pressing-the-backlit-gaming-keyboard-51609/ | 1.0–3.0 s: POV typing at 2:47 AM (`r1-typing`) |
| 51602 | A young gamer in front of a pc monitor with a green screen and an RGB … | https://mixkit.co/free-stock-video/a-young-gamer-in-front-of-a-pc-monitor-with-51602/ | the real monitor: 3.0–5.0, 6.6–9.8 (the pull), 52.6–53.65 (finished video), 59–61.85 (stinger). Cropped so the person is never in frame; green screen replaced by a tracked, corner-pinned UI (`scripts/track_screen.py`) |
| 818 | Coffee in green mug | https://mixkit.co/free-stock-video/coffee-in-green-mug-818/ | 5.0–6.0 s: the cold coffee (`r3-mug`) |
| 43539 | Woman's hand using computer mouse | https://mixkit.co/free-stock-video/womans-hand-using-computer-mouse-43539/ | 6.0–6.6 s: hand on the mouse (`r4-mouse`) |
| 3829 | Mouse cursor, seen very closely on a screen | https://mixkit.co/free-stock-video/mouse-cursor-seen-very-closely-on-a-screen-3829/ | 9.62–10.15 s dive into the real pixels; reversed at 50.85 s on the way out (`r6`/`r7`) |
| 51615 | Camera hovers over a hand on a backlit keyboard | https://mixkit.co/free-stock-video/camera-hovers-over-a-hand-on-a-backlit-keyboard-51615/ | 51.05–52.6 s: back at the desk, with the composited orange knuckle glow (`r8-hand`); still frame used as the exit window |
| 39846 | Trash basket of an office with paper balls | https://mixkit.co/free-stock-video/trash-basket-of-an-office-with-paper-balls-39846/ | 53.65–54.4 s: the crumpled note lands (`r10-bin`) |
| 808 | Steaming mug | https://mixkit.co/free-stock-video/steaming-mug-808/ | 54.4–55.0 s: the satisfied exhale (`r11-steam`) |

Candidates rejected: a 17669 index entry pointed at a different clip page (not used); 46038 likewise; several clips (101549, 101546,
101550, 101553, 99906, 100321, 100074) refused download (403) and were not used.

## Textures
| Asset | Used for | Source | Licence |
|---|---|---|---|
| ambientCG **Fabric026** (1K, NormalGL + Color) | glove fabric normal map on the game hands (`assets/tex/fabric_normal.jpg`) | https://ambientcg.com/view?id=Fabric026 | CC0 1.0 |

## Code
| Asset | Source | Licence |
|---|---|---|
| three.js `Reflector` (planar reflection for the wet floor) | three@0.170.0 `examples/jsm/objects/Reflector.js` | MIT |

Sound v2: `scripts/make_track_v2.py` — synthesised room tone, mechanical-keyboard / mouse / paper Foley, cleaner score (same instrument library).

---

# v3 additions (`era-level-one-v3.mp4`)

## New Mixkit stock (Mixkit Stock Video Free License, https://mixkit.co/license/#videoFree)
Both pages were fetched and show the "Stock Video Free License" label (not "Restricted"); see `_src/mixkit_index/verified.json`.
All v3 stock is re-cut at 24 fps by `scripts/cut_stock_v3.sh` into `assets/stock3/`.

| Mixkit id | Title | Page | Used as |
|---|---|---|---|
| 41638 | Programmer using his cell phone while working at his desk | https://mixkit.co/free-stock-video/programmer-using-his-cell-phone-while-working-at-his-desk-41638/ | 6.6–8.8 s: the client's message lands on his phone (`r5-phone`, cropped to the hands and phone) |
| 40654 | Night panorama of the skyscrapers of a big city | https://mixkit.co/free-stock-video/night-panorama-of-the-skyscrapers-of-a-big-city-40654/ | 61.4–62.5 s: he leans back and looks out the window, the release before the twist (`r12-city`) |

v2 clips reused, re-timed: 51609, 51602 (five tracked monitor shots), 818, 43539, 3829, 51615, 39846, 808.

## Derived / original in v3
| Asset | How it was made |
|---|---|
| `assets/stock3/r8-hand-glow.mp4` | Mixkit 51615 with an orange knuckle light wrap baked in: OpenCV (Apache-2.0) feature tracking (goodFeaturesToTrack + Lucas-Kanade + similarity fit) → additive orange falloff on the skin, a spill on the nearby keys, and grain (`scripts/bake_knuckle_glow.py`) |
| `assets/twist/*` (freeze frame, V1 thumbnails, A1 waveform, rewind supercut) | taken from this film's own v3 draft render and audio (`scripts/make_twist_assets.py`) |
| `assets/audio/era-level-one-v3.wav` | `scripts/make_track_v3.py`: numpy synthesis (v2 instrument library and world score spliced onto the v3 clock, plus new desk Foley, phone buzz, heartbeat, braams, a tape scrub built from the film's own mix, type hits), ffmpeg loudnorm |

No paid or AI generation services were used for any version.
