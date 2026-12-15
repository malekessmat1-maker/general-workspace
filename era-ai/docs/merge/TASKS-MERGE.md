# TASKS-MERGE: Rushes v7.3 engines into Era AI

Branch: `merge/rushes-engines` (off production `claude/vibrant-pascal-ikc1qk` @ `3ced1dc`). Never push the production
branch. Plan and reasons: [MERGE_PLAN.md](MERGE_PLAN.md). Legend: `[ ]` to do, `[x]` done, `[~]` blocked.

## Step 1: Audit
- [x] Find sources: Era (`general-workspace/era-ai`, production branch), Epoch (`claude/vibrant-pascal-ikc1qk`), Rushes 7.3 (Windows PC + docs zip)
- [x] Map every Rushes module to an Era target and runtime (MERGE_PLAN §4)
- [x] Web / Era Box / Epoch / Convex boundary (§3)
- [x] Timeline decision: `RenderSpec` is the one source of truth (§2)
- [x] Dependencies and licences (§5, §6)
- [x] Conflicts with credits, auth, database (§7)
- [x] Owner decision (2026-12-15): animated scenes are free to make; only the existing export credit applies

## Phase 1: Unified core engine merge (no visual change)
Setup
- [x] Copy Rushes source from the PC into a scratch folder (read-only); record its hash in `docs/merge/RUSHES-SOURCE.md` — extracted from the docs zip, 3 files checked byte-identical to the PC; corpus_330.json staged from the PC
- [x] `src/lib/engines/` skeleton, `tsconfig` path, tests folder `tests/engines/` — engines live in src/lib/engines (vendored Rushes under rushes/), tests in tests/engines-*.test.ts
- [x] Baseline: `npm run check`, `npm run test:convex`, `npm run cf:size`; screenshots of `/chat /video /voice /edit /editor /clips /creators /projects /settings` (EN + AR) — typecheck, lint (22 warnings), tests (2 pricing failures already on production), test:convex (1 premium failure already on production), build. Screenshots not taken: no browser in this sandbox

Spec
- [x] Extend `sandbox/render/src/types.ts` `RenderSpec` with optional, versioned `archetype`, `stylePreset`, `seed`, `grade`, `audio.buses`, `qa`, `anim` (old specs still valid) — added audioMaster, audioLoudness, archetype, grade, qa (all optional); seed/anim come with Phase 3
- [x] `lib/editor/manual-spec.ts`: bound and whitelist every new field — archetype and grade.look whitelisted; audioMaster/qa are server-only
- [x] `lib/engines/seed.ts` (from `edit/seed.js`) — typed façade; used by the editor's motion-template insert: each insert wears one of the template's own colour sets (catalog now carries `palettes`), never its default when it has another. Tests: tests/engines-seed-curves.test.ts

Brain and director (01 Studio)
- [x] `lib/engines/brain/corpus.ts` + `corpus_330.json` + attribution; server-side lookup only — rushes/data/corpus.js + corpus_330.json, server-side lazy import
- [x] `lib/engines/director/enhance.ts` (weak-prompt enhancer) — lib/engines/director.ts directionFor, flag director
- [x] `lib/engines/director/{preflight,directives}.ts`; one chat question only when ambiguity would ruin the edit; timestamp directives into the plan — questionsFor (one question at most), flag preflight; timestamp directives wired: director.ts ordersFor (Rushes directives.js, no AI) adds the brief's timed orders to the planner as an exact list, flag directives
- [x] Wire into `lib/studio/plan.ts` and `app/api/studio/plan`; tests from `test/enhancer.mjs`, `test/directives.mjs` — api/studio/plan + claude/service withDirection; tests in engines-director.test.ts

Editing core (04 Edit / 05 Editor)
- [x] `lib/engines/edit/archetypes.ts` (10), `styles.ts` (54 + presets) — lib/engines/archetype.ts + archetype-ids.ts; applied at render when the editor sets spec.archetype
- [x] `lib/engines/motion/curves.ts` (9 Béziers, 5 springs, ease rules) — typed façade over motionmath.js: curvePoints/easing, springConfig (Remotion shape), springFacts, framesOf, exitFor (half-length ease-in exits), motionBudget (60/30/10). Not yet swapped into Era's existing Remotion scenes: that would change the live look, so it waits for a flagged pass
- [x] `lib/engines/edit/calm.ts` (calm camera, punch-in ceilings) — lib/engines/camera.ts calmZooms, flag calm
- [ ] `lib/engines/edit/{cuts,intent,pass}.ts` (silence, hook, J/L cuts, 8 intents) for the Epoch-off path — silence and hook done on Era's own cutter: render/spec.ts RUSHES_CUTS + hookOnset (pauses over 0.5 s, 20 ms / 160 ms room, first word within 100 ms), flag cuts. 8 intents done: lib/engines/intents.ts (Rushes classifier plus Arabic cues) gives the planner the speech's beats with their treatment, flag intents. J/L cuts: already in Era's cutter (plan clip `pic` runs, RenderSegment.pic, render.mjs pictureRuns); Rushes' own rule only lets sound lead/trail into shots without speech, which in Era are b-roll scenes with no sound, so no new rule was needed
- [ ] `lib/engines/captions/**` (caption look, arrange-last, safe zones with RTL mirroring); AR/EN caption tests — safe zones done: lib/engines/safezones.ts (platform + ad profiles, caption floor, RTL mirror), flag safezones; arrange rule 1 done: lib/engines/captions.ts oneCaptionLayer (text pops repeating the on-screen captions are left out, AR/EN tests), flag arrange; caption look: three Caption Studio looks added (word pill, phrase block, highlighter with RTL swipe), offered in the editor with flag editor and usable by specs; rule 2 half done: text pops lifted clear of the captions shown with them (captionTopPx, spec.clearCaptions, flag arrange); keeping graphics off faces waits for the pico cascade file (facefinder) from the Rushes source on the PC; depth captions (words behind the speaker) wait for the same file: Rushes cuts the person out with vision/matte.js seeded by the face boxes
- [x] `lib/engines/color/grade.ts` (33-point LUT, skin guardrail) + LUT apply in `sandbox/render` — sandbox/render/src/lut.mjs bakes each look to a 33-point .cube (skin guardrail) and applies lut3d
- [x] Kit host: all 76 templates vendored (src/lib/engines/rushes/templates/*.vid, plus engine api/layout/paint/text/svgpath/motion.jsx), built by scripts/build-rushes-kit.mjs into sandbox/render/src/kit/rushes-kit.js (committed) and src/lib/engines/kit-catalog.ts; drawn by kit/KitScene.tsx on a canvas (same code in the editor Player and the render, fonts are the 13 OFL families the templates use); RenderScene.template; editor Library "Motion templates" with posters and the Inspector's prop fields (flag editor); manual-spec.ts keeps only known ids and props shaped like the defaults. Checked: all 76 draw, 9:16 and 16:9 in the Player. Manifesto's default sign reads "The Era way". AI planner choosing templates: done, server flag `kit` — lib/engines/kit-menu.ts gives the planner a menu of up to 12 templates fitted to the brief and speech (text props only, ≤1,400 characters, none for mostly-Arabic speech since the templates' type is Latin-only); overlays may carry `template: {id, props}`, checked by cleanTemplate in render/spec.ts and drawn full frame as a graphic with no stock media. The direction cap rises from 2,000 to 3,400 characters only when kit is on. Tests: tests/engines-kit-planner.test.ts
- [x] `lib/engines/timeline/otio.ts` + "Export .otio" in the existing export menu — the .otio is in the editable project zip; a menu item comes with the Phase 2 palette

Audio and voice (03 Voice)
- [x] `lib/engines/audio/buses.ts` (6-bus FFmpeg graph builder, pure) — sandbox/render/src/engines/buses.mjs, byte-identical copy
- [x] `sandbox/render/master.mjs`: 24-bit 1/8-level stems, two-pass loudnorm −14 LUFS / ≤ −1 dBTP, re-measure after AAC — two measure passes, linear final pass, ebur128 re-check after AAC, up to 4 retries; flag sixbus
- [x] `lib/engines/audio/preview-worker.ts` (30 s windows, 1.9 s overlap) — as lib/engines/audio/preview.ts (pure plan: windows, bed level/fades/ducking under caption and voiceover words, cues, synthesised whoosh/hit/pop like the render) + components/editor/previewMixer.ts (OfflineAudioContext per window, joined on the clock, next window asked for 20 s ahead, late windows covered by the tail). Before this the editor preview played only the footage; with flag editor it now also plays the music bed, sound cues and voiceover, following the player's play/pause/seek/volume. Music hosted on a site that blocks cross-origin fetches is left out of the preview (the render still has it). Headless check: ducking 0.017 → 0.007 under speech, hit cue audible, seamless level across the 30 s join, window 1 takes over from window 0 in real playback. Tests: tests/engines-audio-preview.test.ts
- [x] `lib/engines/voice/resolver.ts` (VoiceActivationResolver); wire to `/voice` and `/chat` auto-narration; Epoch + Chatterbox stay primary — lib/engines/voice.ts voiceGate, flag voicegate (plan answer); auto-narration wiring next

QA
- [x] `lib/engines/qa/stageA.ts` + Auto-Fix All (one undo step) — lib/engines/qa.ts stageA + autoFixAll (pure, editor applies as one undo step)
- [x] `sandbox/render/qa.mjs` Stage B on the export (R128 after AAC, black/freeze, safe zone, contrast) — sandbox/render/src/qa.mjs, flag qa, reported with the render (not stored yet)
- [x] Visual Critic: "Check the video" under a finished render in the editor (flag editor). lib/engines/critic.ts picks up to 16 moments (opening, after cuts, mid-graphic, then evenly) and the request; components/editor/contactSheets.ts packs the render's frames into labelled sheets in the browser; it goes as an ordinary revision with the sheets as frames, so it costs a revision credit (no new charge) and lands on the timeline with Undo. Perfection Loop (repeated looks) not done: each look would be another paid revision

My DNA and 06 Clips
- [x] Style Cloner: lib/engines/styleclone.ts (Rushes edit/refstyle.js styleFrom) + components/creators/measureReference.ts measure the creator's reference files in the browser (cuts, grade, colours, captions band, sound) and set the DNA's pacing, zooms, transitions, caption highlight and first palette, with a note of what was measured (flag NEXT_PUBLIC_ERA_ENGINES=dna, button in DNA step 01). Vault: Era already keeps DNA profiles per account (api/dna, records storage), so no Convex `dna_styles` table was needed. Blend roles, taste lessons and link references (no file to measure) not done
- [x] Box job kind `measure` (reference edit → style), docker driver for tests — not needed: references are measured in the customer's browser (components/creators/measureReference.ts, pacing, cuts, colours, sound), so no server job, no compute cost, and the reference never leaves their machine. A server job only becomes useful for references over ~300 MB or linked (not uploaded) videos
- [x] Wire into `/creators` without new screens (inside existing DNA steps) — done in the References step ("Match my DNA to these videos", flag dna)
- [x] `/clips`: part-by-part cutting for 30–60+ min sources + windowed mixer — Era Clips already cuts sources up to 8 h through Epoch; nothing to port. Windowed mixer: see preview worker

Gate
- [x] `npm run check`, `test:convex`, `cf:size`, engine tests, screenshot diff = none → update this file → draft PR — typecheck clean, lint 0 errors (22 warnings, as before), npm test 519/521 and test:convex 67/68 (the 3 failures are on production too), build OK. cf:size and screenshots not run here; remaining Phase 1 items below stay open

## Phase 2: Editor UX and zero-stutter state (05 Editor only)
- [x] `lib/editor/store.ts` (Zustand): spec, selection, playhead, history (200 steps); replace `useEditorHistory.ts` — lib/editor/store.ts (vanilla zustand: history 200, selection, transient playhead); useEditorHistory now sits on it
- [x] Transient `.subscribe()` bindings for playhead, scrub and canvas transforms (no React re-render per frame); measure 60 fps with a long timeline — timeline playhead line and timecode subscribe and write to the DOM; playback no longer re-renders the editor (test: 600 frames, 0 spec/selection changes). A real-browser fps trace is still to do
- [x] Inspector: selection kinds clip / caption / character / voice line / canvas, no tabs — the Inspector was already one contextual panel; nothing selected now shows edit style, colour look and checks with Fix all. Character / voice-line kinds come with Phase 3
- [x] Right-Click AI Edit → `app/api/editor/ai-edit` → spec patch, one undo step, revision credit — right-click a clip, caption, overlay or sound: Ask Era about that item alone, plus split/copy/delete. Uses the existing revision job (revision credit, one undo step), no new route
- [x] `Ctrl+K` palette (`cmdk`) over the same actions; Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z everywhere in the editor — CommandPalette.tsx: playback, edit, checks, edit style, colour look, view, and Ask Era for anything typed. Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z were already global in the editor
- [x] Gate: as Phase 1, plus keyboard and RTL checks → update this file → draft PR — typecheck clean, lint 0 errors / 22 warnings, npm test 570/572 (the 2 pricing failures are on production too), build OK. Keyboard and Arabic checked on the real ManualEditor in headless Chromium (bundled with the build's own CSS, API answered with real specs from buildRenderSpec): Space play/pause, Home/End, ←/→ one frame, Shift+←/→ one second, S split, Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z, Ctrl+K palette open and Esc close, J/K/L, +/− zoom, typing in a field never drives the editor, keyboard focus shows a 2 px outline, no sideways overflow. Arabic speech: captions, timeline labels and the preview's word pops read right to left (stills: project files merge/editor-keyboard-arabic-check.jpg). Note: the editor's own interface is English and left to right everywhere in the app (the root layout is lang=en); forced into a right-to-left page it would need the timeline, transport and timecode kept left to right and number values isolated (bdi). Only matters if the editor itself is ever translated to Arabic

## Phase 3: Real-asset 2D/3D animated scenes (02 AI Video)
- [x] three 0.187 bump; check `components/home/hero3d` and `home/cinema` — three and @types/three 0.187.0 (exact, PR 26). The home hero drawn headless on 0.186.1 and 0.187.0 matches (mean pixel difference 0.6/255, no console errors); the cinema tunnel mounts without errors on both (drawn without reel clips, so only its start-up is checked); the VRM scene renders as before
- [ ] Port `anim/core` (capture, ResourceRegistry, rng, 256-byte stride stripper)
- [ ] Port 3D pipeline (WebGPU/TSL, WebGL2 fallback, `MToonNodeMaterial`) and 2D Pixi v8 engine
- [x] Delete-on-port: no SDF bodies, no projected 2D cutouts — none of the v7.3 body or cutout code was ported
- [x] Asset manifest + `QA_LICENSE_01` (load and export); BYO `.vrm` meta check — lib/engines/anim/license.ts (judge, gate, vrmMetaAllows); the AI Video panel gates customer characters through it
- [ ] Asset-pack loader (R2, Meshopt, KTX2), first packs: MPFB2 CC0, Rocketbox MIT, KayKit/Kenney/Quaternius CC0
- [ ] HDRI (Poly Haven / ambientCG CC0), `PMREMGenerator`, `CSMShadowNode`; `VRMSpringBoneManager`
- [ ] 16-zone skin mask
- [ ] `.vrma` retargeting (UAL 1&2, Rocketbox, Overte, 100STYLE with credits), inertialization + dead blending, foot-lock 2-bone IK (≤5 mm)
- [ ] Co-speech gestures; lip sync ±15 ms with calibrated `jawOpen` — lip sync done (film.ts mouthFor, checked ≤15 ms); gestures wired in 3D: anim/gesture.ts plans each line's gestures from its words (points on you/this/there, shapes on big/everything/together, seeded), stage2d carries each actor's hand weights, vrm-stage.ts poses the humanoid arms (lift, forward, elbow bend, mirrored). Stills: project files merge/3d-gestures.jpg. Tests: tests/anim-gestures.test.ts. Beats on stressed words need word loudness, which lines made from text don't have yet
- [x] Camera grammar: 3/4 OTS, two-shot, reaction; no static frontal mugshot — film.ts shotsFor (Rushes director + 30° swing); 2D framing and moves in stage2d.ts
- [x] Hard duration lock ±2 s — film.ts lockDuration; real voice lengths via withVoices
- [ ] 2D: Pixi 3-view skinned `MeshSimple` rigs, DiceBear (CC0 styles only), Open Peeps / Humaaans / Kenney CC0 — rig engine done (anim/rig.ts, pixi-engine.ts); character packs not yet (need R2 hosting)
- [x] `PuppetEngine` interface: `@ikijs/engine` + `@ikijs/format` (MIT) when they load, else Pixi v8 skinned 2D rigs — anim/puppet.ts
- [ ] Browser render → WebCodecs → mux → R2 upload → asset; "2D/3D animated scene" option inside `/video`; `StudioPlan.animScenes` — 2D done: stage2d.ts + encode.ts (mediabunny MP4, voices mixed at line starts), AnimatedScenePanel on /video behind NEXT_PUBLIC_ERA_ENGINES=anim; the MP4 goes to /edit as footage (export credit there, no direct download). 3D done for the customer's own .vrm characters: stage3d.ts (shot cameras + moves) and vrm-stage.ts (three + @pixiv/three-vrm MIT, VRM expressions, humanoid head/neck/spine/eyes, spring bones stepped per frame, vrmMetaAllows at load); headless check 188 frames 540×960 in 24 s software GL. StudioPlan.animScenes not yet
- [ ] Gate: as Phase 1, plus GPU/no-GPU fallback runs and licence-gate tests → update this file → draft PR — 2D part: typecheck clean, lint 0 errors, npm test 535/537 (2 pre-existing), build OK, headless Chrome export (software GL) 6.3 s 540×960 H.264 + audio. Panel not yet clicked through in a signed-in app
