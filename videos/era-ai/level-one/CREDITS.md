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
