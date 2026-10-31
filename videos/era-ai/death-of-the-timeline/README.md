# ERA AI: "The Death of the Timeline" (90s flagship ad)

A full 90-second, 1920×1080, 30fps commercial built from the director's script in
`era_ai_iconic_ad_script_and_prompt.md`. It cost nothing: no paid video model, no credits, no stock.

- **Picture**: every frame is drawn in an HTML canvas (`ad.html`) as a pure function of time.
  Headless Chromium captures the frames (`render.js`) in 4 parallel workers.
- **Voices**: Piper, an open-source text-to-speech tool that runs locally (`make_vo.py`).
  Narrator: `en_US-ryan-high`, pitched down. Maya: `en_GB-cori-high`.
- **Score and sound design**: synthesized from scratch in numpy/scipy (`audio.py`). This includes the
  128 BPM industrial beat, 808 bass, brass stabs, shutter-click percussion, Shepard riser, impacts,
  whooshes, the clang when the shears hit the floor, heartbeat, piano sting, and voice ducking.
- **Look**: graphic silhouettes with ember rim light, matching the script's "no screens, no UI, no cursors" rule.

Open `ad.html` in a browser and click to preview it live with sound (after building `build/`).

## Beat sheet (as built)

| Time | Beat |
|---|---|
| 0:00 | Extreme macro of a bloodshot eye with timeline tracks reflected in it, pushing into the pupil |
| 0:04 | **Keyframe Quarry**: endless desks buried in glowing tape; "DEAD AIR — 00:00:04:12" slabs crush them |
| 0:09 | Whip-pan montage: manual captions on a conveyor, a painted arrow that misses ("TRACKING LOST"), a "RENDERING: 99%" ball and chain |
| 0:14 | Maya breaks the fourth wall, film strip around her wrist. *"Cut the timeline."* The shears fall in slow motion and shatter into ember mercury |
| 0:18 | **Drop**: walls fold along ember seams; the 2.39 letterbox opens to 16:9 on a golden-hour city |
| 0:23 | Giant titanium words slam behind Maya on the beat: **YOUR IDEA IN.** then **MOTION OUT.** (depth occlusion, cracks, reflections) |
| 0:30 | Skater: 200% run-up, flash frame, slow-motion kickflip with a hand-drawn neon arrow and brass telemetry ring, slam, "UNREAL" sticker on a coupe |
| 0:38 | **Chameleon walk**: Film Burn, then Neon Noir, then a manga Impact Frame (lightning), then Luxe / Ember DNA (snap shockwave plus palette lock) |
| 0:47 | Skyscraper extrudes a 3D bar chart **+48% GROWTH**; a molten route line runs from LISBON to TOKYO |
| 0:55 | **Tectonic reframe**: the buildings slide in from 16:9 to 9:16 to 1:1 and burst back out to 16:9, with AUTO-REFRAME and subject lock |
| 1:06 | Crescendo: F1 telemetry, skincare in zero-G, podcast gold waveform, esports **CLUTCH!** |
| 1:16 | Freeze. Maya touches an ember and the world dissolves into particles. **STOP EDITING. / START DIRECTING.** |
| 1:24 | Particles gather into the **era AI** mark, then *YOUR IDEA IN. A FINISHED VIDEO OUT.*, `eraaistudio.vercel.app`, and POWERED BY VIVI 2.0 |

Where the script contradicted itself, these choices were made: the street words are YOUR IDEA IN. / MOTION OUT.,
the 4th brand colour is `#3B82F6`, the chart reads +48% GROWTH, the trick is a kickflip, and the end line is
"YOUR IDEA IN. A FINISHED VIDEO OUT."

## Rebuild

Needs `python3` (numpy, scipy, piper-tts), `node` with Playwright Chromium, and `ffmpeg`.

```bash
pip install piper-tts scipy numpy
./build.sh
```

To change timing, edit the `T` object in `ad.html` and the matching `T` dict in `audio.py`.
To change dialogue, edit `vo_lines.json`.
