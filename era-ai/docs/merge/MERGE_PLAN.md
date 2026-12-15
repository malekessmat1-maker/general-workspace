# MERGE_PLAN: Rushes v7.3 engines into Era AI

Status: **Step 1 audit, done 2026-12-15. No product code changed yet.** Phase work starts after this plan.

## 0. What was audited

| Source | Where | State |
|---|---|---|
| **Era AI** (the only UI) | `general-workspace/era-ai`, production branch `claude/vibrant-pascal-ikc1qk` @ `3ced1dc` (Cloudflare Workers Builds + Convex deploy both run on push to it) | Next 16.4, React 19.3, Remotion 4.0.533, three 0.186.1, Convex, Tailwind 4. No Zustand, no cmdk, no Pixi. |
| Era P0 fixes | branch `epoch-9/era-p0` (PR #24, DO NOT MERGE) | 24 files on top of production: signed Epoch tokens, media proxy, voiceover gating. Rebase onto it if it merges first. |
| **Epoch** | `malekessmat1-maker/epoch`, newest work on `claude/vibrant-pascal-ikc1qk` @ `dacf924` (main is older) | Python: ETS timeline + OTIO bridge, EBU R128 two-pass mix (`render/audio.py`), Chatterbox TTS, dub, lip sync, 43 style packs, Blender 3D, no hosted AI. |
| **Rushes 7.3.0** | full source on the Windows PC `C:\Users\youss\rushes-7.3.0\rushes`, and as fenced code in `rushes-v7.3-docs.zip` (`code/*.md`) | Electron 45 + plain JS/JSX (sucrase, preact). ~120 IPC handlers. `src/data/corpus_330.json` (1.48 MB). Tests use a fake voice and were never run on a real GPU or on Windows. |

The brief's "v8.0 real-asset animation architecture" exists only as the brief itself (no v8 code anywhere); Phase 3 builds it.

## 1. Ground rules this plan keeps

1. **Era's UI is the only UI.** No Rushes screen, toggle, tab strip or 9-tab inspector is imported. Rushes code comes in only as headless TypeScript under `era-ai/src/lib/engines/**` (pure, no React, no DOM unless it is a worker) plus the smallest wiring into Era's existing pages.
2. **Never push the production branch.** All work on `merge/rushes-engines` (and phase branches off it) → draft PRs. Pushing `claude/vibrant-pascal-ikc1qk` deploys live Era and Convex.
3. **$0 compute** (standing rule since 2026-12-05): no Modal spend, no paid APIs. Everything new must run in the customer's browser or in a job Era already pays for. Anything needing a new paid job ships behind a flag that stays off.
4. **New features are off by default** behind `lib/plan-features.ts` / Epoch `features.ts` switches.
5. **Customers never see vendor or model names.** Rushes copy that names Gemini, Whisper, NVENC etc. is not carried over.
6. **Licences:** commercial-safe only. Banned: CC-BY-NC, research-only, AGPL, plus the `QA_LICENSE_01` list (§6).

## 2. The one timeline (Preview == Export)

There are three timeline models today: Era's `RenderSpec` (`sandbox/render/src/types.ts`, drawn by Remotion in the browser player and in the render job), Epoch's ETS (`src/epoch/ets`), and Rushes' `take.edit` (scenes `a`/`g`/captions, drawn by its own OffscreenCanvas engine).

**Decision: `RenderSpec` stays the single source of truth.** Reasons: the same Remotion composition already plays in `@remotion/player` and renders in the job, so Preview == Export holds today; the manual editor, manual-spec validator, render service and credits already speak it; `lib/epoch/convert.ts` already maps it to ETS.

- Rushes' *decision* engines (cut rules, archetypes, styles, calm camera, intents, caption rules, arrange, grade/LUT maths, QA) are ported to emit and check `RenderSpec` (extended with versioned optional fields: `archetype`, `stylePreset`, `seed`, `grade.lut`, `audio.buses`, `qa`, `anim`).
- Rushes' drawing code is not ported as a second renderer. The 76 templates and the kit draw through a `RushesKit` Remotion component that hosts Rushes' frame-pure JSX runtime (`engine/jsx.js`, `kit-*.jsx`) on a canvas per frame, so they stay deterministic and identical in preview and export.
- `.otio` export: port `src/edit/otio.js` to read `RenderSpec` (`lib/engines/timeline/otio.ts`); keep Epoch's `otio_bridge.py` for Epoch jobs.
- Undo/redo: one history over `RenderSpec` (Phase 2 moves it into a Zustand store; every change one step, Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z).

## 3. Web vs server boundary (Rushes' Electron main process has no equivalent in Era)

| Rushes ran in | Era runs it in | Examples |
|---|---|---|
| Window (React) | **Browser, main thread** only for UI; engines as pure TS | archetypes, styles, director rules, resolver |
| Render workers (OffscreenCanvas) | **Browser Web Worker** | windowed preview mixer (WebAudio), Stage A QA, face track, animation render (WebGPU → WebGL2), WebCodecs encode |
| Electron main: FFmpeg, Whisper, master, Stage B, capture encode | **Era Box job** (`lib/box`, `sandbox/render`, `sandbox/transcribe`; drivers modal / docker / vercel) | 6-bus master + two-pass loudnorm, Stage B QA on the export, reference/style measurement |
| Electron main: AI calls with keys (Gemini etc.) | **Next route handler on the Cloudflare Worker**, using Era's existing server-side AI client; never from the browser | Smart Director pre-flight, prompt enhancer AI path, Visual Critic, Right-Click AI Edit |
| Electron main: voice engines (Chatterbox sidecar) | **Epoch** (`/v1/voiceover`, `/v1/voices`, dub) as today | 03 Voice stays Epoch-first |
| `%APPDATA%\Rushes\memory` (styles, lessons, vault) | **Convex** (new tables, §7) + R2 for files | Style Vault, taste memory, lessons |

Cloudflare Worker limits matter: no FFmpeg, 60 s CPU, 10,000 subrequests. Nothing heavy goes in a route handler.

## 4. Feature map: Rushes module → Era target

Paths are Rushes `src/…` / `desktop/…` → Era `era-ai/src/…`. "Wire" names the existing Era page that gets it.

### Phase 1: headless core under existing pages

| Feature | Rushes source | Era target | Runtime | Wire |
|---|---|---|---|---|
| 552-edit brain | `data/corpus_330.json`, `data/corpus.js`, `learn/corpus.js`, `learn/epoch.js` (222 Epoch timelines) | `lib/engines/brain/{corpus.ts,corpus_330.json}` (lazy-loaded chunk, not in the Worker bundle) | browser + route | `/chat` (01 Studio) |
| Weak-prompt enhancer | `director/promptEnhancer.js` | `lib/engines/director/enhance.ts` | pure | `lib/studio/plan.ts` before the AI plan call |
| Smart Director (pre-flight only when ambiguity would ruin the edit; timestamp directives) | `director/preflight.js`, `director/directives.js`, `ai/director.js` (prompt parts only) | `lib/engines/director/{preflight,directives}.ts` + `app/api/studio/plan` | route | `/chat`: one inline question in the chat, never a form |
| Auto-route (footage / motion / AI video / animated) | Era already: `lib/studio/plan.ts` + `orchestrate.ts` | extend `StudioPlan` with `animScenes[]` (Phase 3 fills it) | pure | `/chat` |
| 10 archetypes | `edit/archetypes.js` | `lib/engines/edit/archetypes.ts` | pure | `/edit`, `/editor` |
| 54 styles + presets | `edit/styles.js`, `styles44.js`, `presets.js`, `stylefacts.js` | `lib/engines/edit/styles.ts` | pure | `/edit`, DNA |
| 76 templates | `templates/*.vid`, `engine/kit*.jsx`, `jsx.js`, `kit-base.js` | `lib/engines/kit/**` + `sandbox/render/src/RushesKit.tsx` | browser + job | `/editor` Library panel, `/chat` |
| 9 Béziers + 5 springs, ease rules | `engine/motionmath.js`, `engine/anim.js` | `lib/engines/motion/curves.ts` | pure | renderer |
| Calm camera (nothing moves unless asked, ≤112 % / ≤125 %) | `edit/calm.js`, `engine/camera.js` | `lib/engines/edit/calm.ts` | pure | spec builder |
| Cuts, silence, hook, intents | `edit/transcript.js`, `silence.js`, `hook.js`, `intent.js`, `pass.js` (1,950 lines) | `lib/engines/edit/{cuts,intent,pass}.ts` | pure | Epoch-off path of `/edit`; Epoch keeps its own when on |
| Captions, arrange, safe zones (RTL mirror kept) | `edit/captionlook.js`, `engine/arrange.js`, `engine/safezones.js`, `engine/text.js` | `lib/engines/captions/**` | pure | keeps Era's AR/EN RTL captions and face-safe placement; arrange runs last |
| 3D LUT grade + skin-tone guardrail | `engine/grade.js` | `lib/engines/color/grade.ts` + LUT apply in `sandbox/render` | pure + job | renderer |
| 6-bus audio, −14 LUFS / ≤ −1 dBTP after AAC | `audio/buses.js`, `audio/mix.js`, `audio/dsp.js`, `desktop/master.js`, `desktop/pcm.js` | `lib/engines/audio/buses.ts` (graph builder, pure) + `sandbox/render/master.mjs` (FFmpeg) | job | every export; Epoch's `render/audio.py` stays for Epoch renders |
| Windowed preview mixer (30 s, 1.9 s overlap, 24-bit 1/8 level) | `audio/player.js`, `mix.js` | `lib/engines/audio/preview-worker.ts` | worker | `/editor`, `/clips` |
| VoiceActivationResolver | `voice/resolver.js`, `voice/track.js`, `voice/retime.js` | `lib/engines/voice/resolver.ts` | pure | `/voice`, `/chat` (auto-narrate silent/faceless/pure-AI/animated) |
| Stage A QA + Auto-Fix All | `edit/qa6.js`, `engine/checks.js` | `lib/engines/qa/stageA.ts` | worker | `/editor` |
| Stage B QA | `desktop/qa.js`, `qa6.js` | `sandbox/render/qa.mjs` | job | export result |
| Visual Critic / Perfection Loop | `review/*` | `lib/engines/review/**` + route | route | `/editor`, off by default (uses AI credits) |
| Style Cloner & Vault, taste memory | `learn/{blueprint,blend,vault,learned,library}.js`, `edit/refstyle.js`, `edit/lessons.js`, `desktop/clone.js`, `desktop/reference.js` | `lib/engines/style/**` + Convex `dna_styles`, `dna_lessons` + Box job kind `measure` | pure + job | `/creators` (My DNA) |
| Long-form 30–60+ min, part by part | `edit/spot.js`, `buildstages.js`, mixer windows | `lib/clips/service.ts` extension | job | `/clips` |
| Seeds | `edit/seed.js` | `lib/engines/seed.ts` | pure | everywhere a choice is drawn |

**Not ported:** `src/ui/**` (1.3 MB), `desktop/main.js` handlers, `ai/pack.js` + `desktop/askpack.js` ($0 browser-AI folder bridge is a desktop trick), `stock.js` (Era has its own media search), `whisper.js` (Era has `sandbox/transcribe`), `doctor.js`, `keys.js`, `trainer.js` (Gemini Vision trainer), Rushes' own exporter.

### Phase 2: Editor UX (inside `/editor` only)

| Feature | Today in Era | Change |
|---|---|---|
| Contextual Inspector | `components/editor/Inspector.tsx` already shows only the selection (or project settings) | extend selection kinds to caption, character, voice line, canvas; never tabs |
| Right-Click AI Edit | none | context menu on timeline/canvas → route `app/api/editor/ai-edit` → returns a `RenderSpec` patch (one undo step) |
| `Ctrl+K` palette | none | `cmdk`; actions are the same functions the Inspector calls |
| Global undo/redo | `useEditorHistory.ts` (useState, 200 steps) | `lib/editor/store.ts` (Zustand, same semantics, 200 steps) |
| 60 fps without re-renders | player time flows through React | playhead, scrub and canvas transforms via `store.subscribe()` + refs; React re-renders only on selection/commit |

### Phase 3: real-asset 2D/3D animated scenes in `/video` (02 AI Video)

| Keep from Rushes | Rushes source | Era target |
|---|---|---|
| Deterministic frame-indexed core | `anim/core/{capture,resources,rng,stridecheck,png}.js` (stridecheck = WebGPU 256-byte row stripper; resources = `ResourceRegistry` VRAM disposal) | `lib/engines/anim/core/**` |
| 3D pipeline WebGPU/TSL → WebGL2 | `anim/engine3d/{engine3d,pipeline,materials}.js` | `lib/engines/anim/three/**` (three r187, `MToonNodeMaterial`) |
| 2D Pixi v8 | `anim/engine2d/*` | `lib/engines/anim/pixi/**` |
| Film doc, planner, story director, retime | `anim/{schema,filmdoc,plan,storyDirector,retime}.js` | `lib/engines/anim/film/**` |
| Camera grammar, framing | `cinema/*` | `lib/engines/anim/cinema/**` (+ ban static frontal mugshots, add 3/4 OTS, two-shot, reaction) |
| Performer, gaze, IK, gestures | `motion/*` | `lib/engines/anim/motion/**` (rewritten on `.vrma` clips) |
| Lip sync (Cohen-Massaro + JALI) | `lipsync/*` | `lib/engines/anim/lipsync/**` (±15 ms, calibrated `jawOpen`) |
| Settings solver/DSL, spatial QA | `settings/{dsl,solver,kits}.js`, `qa/*` | `lib/engines/anim/settings/**`, `qa/**` |

**Discarded:** `characters/{sdf,body,mesher,project2d,skeleton,skin,tailor,hair,face,outfit,wardrobe,headgear,accessories,rig2d,build3d}.js`, `library2d.json`, `library3d.json` (procedural SDF bodies and projected 2D cutouts).

**New:** asset-pack loader (R2-hosted CC0/MIT packs, Meshopt + KTX2, manifest with SPDX, source URL, SHA-256), glTF/VRM 1.0 loader + BYO `.vrm` (gated on its VRM meta licence fields), 16-zone skin mask, HDRI (`PMREMGenerator`, `CSMShadowNode`), `VRMSpringBoneManager`, `.vrma` retargeting, inertialization + dead blending, 2-bone foot IK (≤5 mm slide), co-speech gestures, hard duration lock (±2 s), `QA_LICENSE_01`.

**Output path ($0):** the scene renders in the customer's browser (WebGPU, WebGL2 fallback), encodes with WebCodecs, muxes in-browser, uploads to R2 with Era's usual presigned upload, and becomes an asset like an AI clip, so `/chat`, `/edit` and `/editor` use it unchanged. A server render (headless Chromium in an Era Box job) is a later, flagged option.

## 5. Dependencies

| Add / change | Why | Licence | Note |
|---|---|---|---|
| `zustand` | Phase 2 store | MIT | |
| `cmdk` | palette | MIT | |
| `three` 0.186.1 → 0.187.x | Rushes' TSL/WebGPU code is r187 | MIT | check `components/home/**` 3D after the bump |
| `@pixiv/three-vrm` 3.6.x, `@pixiv/three-vrm-animation` | VRM, MToon node material, `.vrma` | MIT | |
| `pixi.js` 8.23, `pixi-filters` | 2D | MIT | |
| `meshoptimizer`, KTX2 transcoder (three's `KTX2Loader` + basis) | compression | MIT / Apache-2.0 | |
| `@dicebear/core` (+ CC0 styles only) | 2D faces | MIT (each style has its own licence: only CC0 styles allowed) | |
| `@ikijs/engine` 0.16 + `@ikijs/format` 0.15 | 2.5D puppets | MIT (`github.com/zeikar/iki`, confirmed on npm 2026-12-15) | behind a `PuppetEngine` interface; falls back to Pixi v8 skinned 2D rigs when it can't load |
| `mediabunny` | in-browser MP4 mux | MPL-2.0 (file-level) | unmodified use is fine |
| `simplex-noise`, `three-mesh-bvh`, `earcut`, `perfect-freehand`, `cmu-pronouncing-dictionary` | from Rushes | MIT / ISC / BSD | |
| **Not** added: `electron`, `electron-builder`, `puppeteer-core`, `preact`, `sucrase`, `three-subdivide`, `three-bvh-csg` (procedural bodies) | | | |

All new browser-only libraries load through dynamic `import()` inside the pages that use them, so the Cloudflare Worker bundle does not grow (`npm run cf:size` before/after each phase).

## 6. QA_LICENSE_01 (licence gate)

Every asset (model, rig, animation, texture, HDRI, sound, font, vector art) carries a manifest entry `{ id, spdx, source, author, sha256, attribution? }`. The gate runs at load and again before export, and fails closed.

- **Allowed:** CC0-1.0, MIT, Apache-2.0, CC-BY-4.0 (100STYLE: attribution written into the export's credits file), user-owned BYO `.vrm` whose VRM meta allows commercial use and modification.
- **Blocked:** Mixamo, VRoid preset redistribution, Spine runtime/assets, Live2D, Quaternius QAL, LAFAN1, Bandai Namco motion data, live Freesound API, Hunyuan models restricted in the EU/UK/South Korea; plus Era's standing bans (CC-BY-NC, research-only, AGPL, Wav2Lip, VoxCeleb, LRS2/3, HDTF).
- Quaternius UAL 1 & 2 are published CC0; Rocketbox MIT; Overte Apache-2.0. Each is pinned by hash in the manifest.

## 7. Conflicts with Era's database, auth and credits

| Area | Finding | Plan |
|---|---|---|
| **Credits schema** | `claude_credit_ledger.entry` is a fixed literal union (`grant … shot_refund`); a new kind of charge needs a Convex schema change, and Convex deploys from the production branch. | Phase 1 and 2 add **no new charge**: 6-bus master, QA, archetypes, styles, templates ride on the existing export credit (`CREDIT_TENTHS.export`). Animated scenes: **owner decided 2026-12-15: free to make (rendered in the customer's browser), charged only through the existing export credit when used in an export.** No ledger change. |
| AI-cost features | Smart Director, Visual Critic, Right-Click AI Edit call Era's AI. | Reuse the existing revision/analysis prices (`CREDIT_TENTHS.revision` / `analysis`); off by default. |
| New tables | Style Vault and taste memory need storage. | Convex `dna_styles`, `dna_lessons` (owner-scoped, `by_user` index). No change to existing tables. Ship in a PR; Convex deploys only when the owner merges. |
| Auth | Rushes has none (single-user desktop). | Every new route uses Era's existing session check (`lib/api-auth.ts`) and per-user rate limits; R2 keys stay server-side. |
| Era Box | New job kinds `measure` (style cloner) and a longer `render` with the master. | Same signed API (`lib/box/sign.ts`); `JOB_SECONDS` unchanged; the docker driver is used for tests ($0). |
| Epoch | Era → Epoch is 401 on live until a token rotation + Epoch redeploy (blocked by the $0 rule). | Phase 1 engines must work with Epoch **off**; with Epoch on, Epoch stays the planner and Rushes rules only fill gaps. |
| Corpus data | `corpus_330.json` is measurements of 330 reference edits plus 222 Epoch timelines; attribution in `EPOCH-ATTRIBUTION.md`. | Ship as data with its attribution file; never send it to the browser whole (route returns only the matched entries). |

## 8. Gates

Each phase: `npm run check` (typecheck, lint, node tests, build), `npm run test:convex`, `npm run cf:size`, the new engine tests (ported from Rushes' `test/v60-*.mjs`, `v61-*.mjs`, `v73-core.mjs` where they test pure logic), and a screenshot pass of every touched page against the current production pages (no visual change in Phase 1).

## 9. Open items

1. ~~Animated scene price~~ decided 2026-12-15: free to make, export credit only.
2. Nav labels stay exactly as in production (`content/site.ts`, unnumbered); owner confirmed 2026-12-15.
3. ~~`@ikijs/engine`~~ confirmed on npm (MIT); used through a `PuppetEngine` interface with a Pixi fallback.
4. Standing note from Nov 25 said Arabic is not a priority; this brief makes RTL a requirement, so RTL is kept and tested.
5. PR #24 (`epoch-9/era-p0`) touches `lib/editor/manual-spec.ts` and the voiceover route; whichever merges second rebases.
