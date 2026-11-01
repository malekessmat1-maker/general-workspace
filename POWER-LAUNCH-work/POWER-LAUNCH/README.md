# POWER — The Beginning of Something

Launch film for **POWER** (https://power-studio.vercel.app). Built in code: Remotion + React + Three.js. No AI imagery anywhere.
The brief is `BRIEF.md`. Picture and sound follow Appendix A (`production/scripts/FINAL_SCRIPT.md`); narration and on-screen text follow the merged script `production/scripts/MERGED_SCRIPT_v1.1.md` (Appendix A + your "Everything has a beginning" lines).
The live website was **not** touched; it was only read and screen-captured.

## What's here
| Path | What |
|---|---|
| `exports/preview/POWER_MAINFILM_v2_PREVIEW_TEMPVO.mp4` | Main film preview, merged script v1.1 (1080p, temp VO, stand-ins labelled `[PH]`) |
| `exports/preview/POWER_OPENING_POC_v1_PREVIEW.mp4` | The 6-second opening, proof of concept |
| `exports/preview/POWER_MAINFILM_PREVIEW.srt` | Captions (re-timed automatically with your VO) |
| `MISSING_ASSETS.md` | **Start here.** Everything still borrowed, placeholder or waiting on you |
| `production/licensing/` | `COPYRIGHT_REGISTER.csv`, `CLEARANCE_REPORT.md`, `documents/` (drop consent screenshots here) |
| `production/voiceover/` | `RECORDING_GUIDE.md`, `vo-lines.json`, `vo-map.json`, `temp/`, `final/` (your WAVs go here) |
| `production/asset-manifest/` | `manifest.csv`, `standins.json` (shot names for swapping) |
| `production/contact-sheets/` | Every asset + every beat of the film as stills |
| `production/REVIEW_v1.md` | Self-review scores and fixes |
| `production/brand.json` | Brand colours, fonts, logo taken from the live site |
| `src/` | The film: `timeline.ts` (VO-driven), `MainFilm.tsx`, `scenes/`, `components/` |

## Commands
```bash
npm install                 # once
npm run vo:sync             # pick up your real VO from production/voiceover/final/, re-time everything
npm run swap                # replace stand-ins with your clips from assets/personal/incoming/
npm run preview             # vo:sync + clearance + captions + render the main film preview
npm run preview:adsafe      # the _ADSAFE variant (showFounders=false) — for paid ads/boosts
npm run render:social       # 10 s "Places" teaser + 6 s logo reveal
npm run clearance           # rebuild the copyright register + clearance report
npm run render:master       # 4K _CLEARED_MASTER — refuses to run until clearance has zero open items
npm run analyze             # asset manifest + contact sheets
npm run photos              # re-grade working copies of your photos (originals never touched)
npm run audio               # regenerate all original SFX / sonic logo / music
npm run vo:temp             # regenerate placeholder narration (needs ./.venv with piper-tts)
npm run studio              # open Remotion Studio to scrub the timeline
```
Rendering needs Chromium. On this setup the scripts use `/opt/pw-browsers/...`; on your Mac, change `BROWSER` in `scripts/render.mjs` and `scripts/stills.mjs` (or delete that line so Remotion downloads its own).

## Usage limits (founder photos — Device A2)
- The main film **with founders** is for **organic posting only** (your pages and POWER's). You accepted that risk.
- **Paid ads / boosted posts:** use `_ADSAFE` (`showFounders=false`). Same edit, founders hidden, Places rooms kept. It's one switch.
- In the register, founder photos are `RISK_ACCEPTED_BY_OWNER`, **never** `CLEARED`. No version containing them is ever labelled copyright-cleared.
- End card carries: "Not affiliated with or endorsed by any person or company shown." plus the photo credits the CC licences require.
- Right now the founder files aren't downloaded (Wikimedia rate-limited this machine), so every render is effectively ad-safe. See `MISSING_ASSETS.md` §2.

## Two outputs (Section 9.6)
1. `_PREVIEW`: private creative preview. Temp VO and stand-ins allowed and labelled.
2. `_CLEARED_MASTER`: only when `CLEARANCE_REPORT.md` shows zero open items. `npm run render:master` enforces this.

## How the timing works
`src/timeline.ts` lists every beat from Appendix A with a minimum picture time and its VO cues. Each beat lasts
`max(minimum, gaps + measured VO + tail)`. `vo:sync` measures your real takes with ffprobe, so recording slower or faster re-times the film without touching code.

## Determinism
All randomness is seeded (`rand()` in `src/lib.ts`). Physics (ball drop/bounce, shard burst and magnetic pull) is analytic, evaluated by frame number, with no live simulation. Textures load through `delayRender`, so every frame is complete before capture.
