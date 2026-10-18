# Footage slots

All footage is real Era material, transcoded into `assets/footage/` as muted H.264 (yuv420p, 30 fps, CRF 22): 720x1280 for 9:16 slots, 960x540 for 16:9 slots. Footage audio is never used; the only sound is `assets/audio/era-launch-track.wav`.

**To swap a clip:** transcode the new clip to the same file name, aspect and length (the commands are below), then re-render. Nothing else needs to change. To move a slot to a different place on the wall, edit `FOOTAGE` / `COLUMNS` / `FAN` in `scripts/build_s4_wall.py` and run `python3 scripts/build_s4_wall.py`.

| Slot file | Aspect | Trim length | Current source (range) | Intended replacement | Appears (global time) |
|---|---|---|---|---|---|
| `slot01-captions-neon.mp4` | 9:16 | 8.0 s | `footage/captions-neon-glow.mp4` 0.3–8.3 s | Joseph's VU captions demo, **neon** | Wall plane 13.0–16.0 (media 0.3 s+); fan centre card 16.0–19.0 (media 3.3 s+); centre phone "Captions." 19.0–20.5 (media 4.4 s+) |
| `slot02-captions-blue.mp4` | 9:16 | 8.0 s | `footage/captions-neon-glow.mp4` 3.6–11.6 s (placeholder) | Joseph's VU captions demo, **blue** | Wall plane 13.0–16.0; fan 16.0–19.0; left phone 19.0–20.5 (media 1.2 s+) |
| `slot03-captions-yellow.mp4` | 9:16 | 8.0 s | `footage/full-motion-4k-7-pancakes.mp4` 0.2–8.2 s (placeholder) | Joseph's VU captions demo, **yellow** | Wall plane 13.0–16.0; fan 16.0–19.0; right phone 19.0–20.5 (media 1.0 s+) |
| `slot04-ugc-edit.mp4` | 9:16 | 8.0 s | `footage/full-motion-4k-7-pancakes.mp4` 7.0–15.0 s (placeholder) | Hannah's UGC edit | Wall plane 13.0–16.0; fan 16.0–19.0; phone in "Motion." 20.5–21.5 (media 0.5 s+) |
| `slot05-client-video.mp4` | 16:9 | 6.0 s | `../lemo-opuscar/era-ai-lemo-opuscar.mp4` 13.5–19.5 s (placeholder) | Malek's client video | Wall plane 13.0–16.0 |
| `slot06-caption-template.mp4` | 16:9 | 6.0 s | `../hyperframes/era-ai-hyperframes.mp4` 17.5–23.5 s (placeholder) | Malek's caption-template video | Wall plane 13.0–16.0 |
| `slot07-output-motion.mp4` | 16:9 | 6.0 s | `../hyperframes/era-ai-hyperframes.mp4` 12.0–18.0 s | Era output card (keep, or any 16:9 Era output) | "Your video" node 11.4–13.0 (media 0.5 s+); wall plane 13.0–16.0; card in "Motion." 20.5–21.5 (media 3.0 s+) |
| `slot08-output-prompt.mp4` | 16:9 | 6.0 s | `../lemo-opuscar/era-ai-lemo-opuscar.mp4` 1.5–7.5 s | Era output card (keep, or any 16:9 Era output) | Wall plane 13.0–16.0 |

Each slot is read from at most `media-start + window` seconds in, and the longest use is 6.3 s (the fan reads 3.3–6.3 s). A replacement therefore needs at least **8 s** (9:16) or **6.5 s** (16:9) of good picture from its first frame. Put the best moment, such as a caption pop, between 3 and 6 s in.

Every placement is `object-fit: cover`, so a 9:16 clip in a 9:16 slot is never cropped. Keep the subject and captions inside the centre 80 % in case a slot is moved to a different card shape.

## Transcode commands (from `launch/`)

```bash
V="-c:v libx264 -preset medium -crf 22 -pix_fmt yuv420p -r 30 -an -movflags +faststart -threads 2"
# 9:16 slot: 8 s, 720x1280 (crop-to-fill if the source is not exactly 9:16)
ffmpeg -y -ss <start> -t 8 -i <source.mp4> -vf "scale=720:1280:force_original_aspect_ratio=increase:flags=lanczos,crop=720:1280" $V assets/footage/slot01-captions-neon.mp4
# 16:9 slot: 6 s, 960x540
ffmpeg -y -ss <start> -t 6 -i <source.mp4> -vf "scale=960:540:force_original_aspect_ratio=increase:flags=lanczos,crop=960:540" $V assets/footage/slot05-client-video.mp4
```
