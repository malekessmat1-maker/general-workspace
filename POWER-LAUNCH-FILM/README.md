# POWER: Official Launch Film

**"Everything has a beginning. This is ours."**

This is a 2:45 documentary and brand film for POWER (https://power-studio.vercel.app). It is built in **HyperFrames** (HTML + GSAP + Three.js), with an original numpy score and an AI narrator. Current status is in `PROJECT-STATUS.md`.

## Layout

| Path | What |
|---|---|
| `src/scenes/*.html` | **Edit these.** One scene per act: `c1-archive`, `c2-childhood`, `c3-court`, `t-ball` (transition), `c4-work`, `c5-recognition`, `c6-unseen`, `c7-decision`, `c8-power`. Social: `s-day7`. |
| `src/typography/ds.css` | Shared design system: brand tokens (ink `#0B0B0D`, paper `#F7F7F7`, red `#E31737`), Geist / Geist Mono / Instrument Serif, chapter labels |
| `src/animations/helpers.js` | Shared motion helpers: `cam()` camera moves, `flicker`, `weave`, `rise`, `chapter` |
| `src/effects/fx.js` | Three.js layer: projector lamp and dust (Act 1), particle dissolve (Act 6), website depth layers (Act 8). Pure function of time, driven by `hf-seek`. |
| `src/utilities/build.py` | Inlines the design system into `compositions/` and writes `index.html` for one format (`hero`, `hero4k`, `vertical`, `logo6`, `logo6v`, `day7`, `day7v`) |
| `src/audio/` | `make_vo.py` (Kokoro TTS), `process_vo.sh` (VO chain), `instruments.py` + `make_score.py` (score, SFX, sonic logo, ducking, −14 LUFS master), `vo_lines.json` |
| `compositions/`, `index.html`, `formats/` | **Generated.** Don't edit by hand. |
| `assets/` | `img/` render-ready photos · `personal/` client originals and sorted copies · `historical/` archival · `footage/` cut clips · `website/` captures · `music/` mix and stems · `typography/` fonts · `vendor/` gsap and three |
| `production/` | Brief, screenplay, storyboard, shot list, timeline, VO script and guide, manifests, licensing, reports, contact sheets |
| `exports/` | Deliverables |
| `render-master.sh` | **One-command renders** (below) |

## Edit, preview, re-render

```bash
# 1. edit src/scenes/*.html (timings are local to each act; the act schedule is in src/utilities/build.py FILM)
python3 src/utilities/build.py hero              # regenerate compositions + index.html
npx --yes hyperframes@0.8.230 lint               # 0 errors expected
npx --yes hyperframes@0.8.230 preview --background   # Studio (stop it afterwards with: preview --stop)
# 2. stills for review (use --no-browser-gpu; keep TMPDIR on tmpfs, the disk is small)
TMPDIR=/dev/shm/tmp npx --yes hyperframes@0.8.230 snapshot --at 10,53,143 --no-browser-gpu
# 3. audio (only if VO or music changed)
python3 src/audio/make_score.py                  # -> assets/music/power-film-mix.flac/.m4a + stems
# 4. render
bash render-master.sh preview                    # 1080p preview
bash render-master.sh master4k                   # native 4K master (~2-3 h on 4 CPUs)
bash render-master.sh vertical                   # 1080x1920
bash render-master.sh all                        # everything
```

**Swapping the AI VO for the client's voice:** see `production/recording-guide/VO-RECORDING-GUIDE.md`. In short:
1. Put `vo_<id>.wav` files in `production/voiceover/ai-narrator/processed/`.
2. Run `python3 src/audio/make_score.py`.
3. Run `bash render-master.sh all`.

**Dropping in the treadmill clip:**
1. Cut it to `assets/footage/treadmill.mp4`.
2. In `src/scenes/c4-work.html`, replace the `#sh-alone` print with `<video class="clip" src="assets/footage/treadmill.mp4" muted data-start="12.9" data-duration="7.1" …>`.
3. Rebuild and render.

## Credits (mandatory attributions)
- "Apple-1, 1976, Computer History Museum" by The wub, CC BY-SA 4.0 (Wikimedia Commons)
- Mark Zuckerberg (2005) by Elaine Chan and Priscilla Chan, CC BY 2.5 (Wikimedia Commons)
- "Falcon 1 Flight 4 liftoff" by SpaceX, CC BY-SA 3.0 (Wikimedia Commons)
- Steve Jobs and Macintosh, January 1984, by Bernard Gotfryd. Public domain (Library of Congress).
- Altair 8800 advertisement, Byte, November 1975, MITS. Public domain.
- Typing b-roll: Mixkit (Mixkit Free License)
- Fonts: Geist and Geist Mono (Vercel, OFL 1.1); Instrument Serif (OFL 1.1)
- Narration: Kokoro-82M (Apache-2.0), generic synthetic voice
- Original music and sound design: POWER film studio

The adapted CC BY-SA images in Act 1 are shared under the same licence. No endorsement by any person or company shown is implied.
