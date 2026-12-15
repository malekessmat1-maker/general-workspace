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
- [ ] Copy Rushes source from the PC into a scratch folder (read-only); record its hash in `docs/merge/RUSHES-SOURCE.md`
- [ ] `src/lib/engines/` skeleton, `tsconfig` path, tests folder `tests/engines/`
- [ ] Baseline: `npm run check`, `npm run test:convex`, `npm run cf:size`; screenshots of `/chat /video /voice /edit /editor /clips /creators /projects /settings` (EN + AR)

Spec
- [ ] Extend `sandbox/render/src/types.ts` `RenderSpec` with optional, versioned `archetype`, `stylePreset`, `seed`, `grade`, `audio.buses`, `qa`, `anim` (old specs still valid)
- [ ] `lib/editor/manual-spec.ts`: bound and whitelist every new field
- [ ] `lib/engines/seed.ts` (from `edit/seed.js`)

Brain and director (01 Studio)
- [ ] `lib/engines/brain/corpus.ts` + `corpus_330.json` + attribution; server-side lookup only
- [ ] `lib/engines/director/enhance.ts` (weak-prompt enhancer)
- [ ] `lib/engines/director/{preflight,directives}.ts`; one chat question only when ambiguity would ruin the edit; timestamp directives into the plan
- [ ] Wire into `lib/studio/plan.ts` and `app/api/studio/plan`; tests from `test/enhancer.mjs`, `test/directives.mjs`

Editing core (04 Edit / 05 Editor)
- [ ] `lib/engines/edit/archetypes.ts` (10), `styles.ts` (54 + presets)
- [ ] `lib/engines/motion/curves.ts` (9 Béziers, 5 springs, ease rules)
- [ ] `lib/engines/edit/calm.ts` (calm camera, punch-in ceilings)
- [ ] `lib/engines/edit/{cuts,intent,pass}.ts` (silence, hook, J/L cuts, 8 intents) for the Epoch-off path
- [ ] `lib/engines/captions/**` (caption look, arrange-last, safe zones with RTL mirroring); AR/EN caption tests
- [ ] `lib/engines/color/grade.ts` (33-point LUT, skin guardrail) + LUT apply in `sandbox/render`
- [ ] Kit host: `lib/engines/kit/**` + `sandbox/render/src/RushesKit.tsx`; port the 76 templates; frame-identity test preview vs render
- [ ] `lib/engines/timeline/otio.ts` + "Export .otio" in the existing export menu

Audio and voice (03 Voice)
- [ ] `lib/engines/audio/buses.ts` (6-bus FFmpeg graph builder, pure)
- [ ] `sandbox/render/master.mjs`: 24-bit 1/8-level stems, two-pass loudnorm −14 LUFS / ≤ −1 dBTP, re-measure after AAC
- [ ] `lib/engines/audio/preview-worker.ts` (30 s windows, 1.9 s overlap)
- [ ] `lib/engines/voice/resolver.ts` (VoiceActivationResolver); wire to `/voice` and `/chat` auto-narration; Epoch + Chatterbox stay primary

QA
- [ ] `lib/engines/qa/stageA.ts` + Auto-Fix All (one undo step)
- [ ] `sandbox/render/qa.mjs` Stage B on the export (R128 after AAC, black/freeze, safe zone, contrast)
- [ ] Visual Critic / Perfection Loop route, off by default, priced at the existing analysis credit

My DNA and 06 Clips
- [ ] `lib/engines/style/**` (blueprint, blend, vault, lessons) + Convex `dna_styles`, `dna_lessons` + tests
- [ ] Box job kind `measure` (reference edit → style), docker driver for tests
- [ ] Wire into `/creators` without new screens (inside existing DNA steps)
- [ ] `/clips`: part-by-part cutting for 30–60+ min sources + windowed mixer

Gate
- [ ] `npm run check`, `test:convex`, `cf:size`, engine tests, screenshot diff = none → update this file → draft PR

## Phase 2: Editor UX and zero-stutter state (05 Editor only)
- [ ] `lib/editor/store.ts` (Zustand): spec, selection, playhead, history (200 steps); replace `useEditorHistory.ts`
- [ ] Transient `.subscribe()` bindings for playhead, scrub and canvas transforms (no React re-render per frame); measure 60 fps with a long timeline
- [ ] Inspector: selection kinds clip / caption / character / voice line / canvas, no tabs
- [ ] Right-Click AI Edit → `app/api/editor/ai-edit` → spec patch, one undo step, revision credit
- [ ] `Ctrl+K` palette (`cmdk`) over the same actions; Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z everywhere in the editor
- [ ] Gate: as Phase 1, plus keyboard and RTL checks → update this file → draft PR

## Phase 3: Real-asset 2D/3D animated scenes (02 AI Video)
- [ ] three 0.187 bump; check `components/home/hero3d` and `home/cinema`
- [ ] Port `anim/core` (capture, ResourceRegistry, rng, 256-byte stride stripper)
- [ ] Port 3D pipeline (WebGPU/TSL, WebGL2 fallback, `MToonNodeMaterial`) and 2D Pixi v8 engine
- [ ] Delete-on-port: no SDF bodies, no projected 2D cutouts
- [ ] Asset manifest + `QA_LICENSE_01` (load and export); BYO `.vrm` meta check
- [ ] Asset-pack loader (R2, Meshopt, KTX2), first packs: MPFB2 CC0, Rocketbox MIT, KayKit/Kenney/Quaternius CC0
- [ ] HDRI (Poly Haven / ambientCG CC0), `PMREMGenerator`, `CSMShadowNode`; `VRMSpringBoneManager`
- [ ] 16-zone skin mask
- [ ] `.vrma` retargeting (UAL 1&2, Rocketbox, Overte, 100STYLE with credits), inertialization + dead blending, foot-lock 2-bone IK (≤5 mm)
- [ ] Co-speech gestures; lip sync ±15 ms with calibrated `jawOpen`
- [ ] Camera grammar: 3/4 OTS, two-shot, reaction; no static frontal mugshot
- [ ] Hard duration lock ±2 s
- [ ] 2D: Pixi 3-view skinned `MeshSimple` rigs, DiceBear (CC0 styles only), Open Peeps / Humaaans / Kenney CC0
- [ ] `PuppetEngine` interface: `@ikijs/engine` + `@ikijs/format` (MIT) when they load, else Pixi v8 skinned 2D rigs
- [ ] Browser render → WebCodecs → mux → R2 upload → asset; "2D/3D animated scene" option inside `/video`; `StudioPlan.animScenes`
- [ ] Gate: as Phase 1, plus GPU/no-GPU fallback runs and licence-gate tests → update this file → draft PR
