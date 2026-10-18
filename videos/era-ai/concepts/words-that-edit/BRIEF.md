---
workflow: general-video
flow: automation
storyboard: no
message: "Every word you type becomes the edit: your idea in, a finished video out."
destination: 16:9 launch film (web / X / LinkedIn / YouTube)
aspect: 1920x1080
language: en
length: 32s
audience: creators, YouTubers, podcasters, social teams, agencies
angle: kinetic typography, where a typed prompt drives the edit
---

# ERA AI: "WORDS THAT EDIT."

## Intent
An original ~30 s launch film for **ERA AI** (eraaistudio.vercel.app), the AI motion and video-editing studio: you describe or upload something, and ERA returns a finished edit
with captions, motion and brand colour. The film is driven entirely by **typing**. One prompt line and one orange cursor are the protagonist,
and every word typed visibly turns into the edit, live, on Malek's raw clip. The type is the star. Big Bricolage Grotesque kinetic letters
physically travel out of the prompt and **become** the captions, the stickers, the letterbox title and the look name. The film ends on a single dark-to-cream
flip, where the last typed sentence collapses into the "era" wordmark.

## Assets
- `../_footage/*` (shared concept pack, no speech) is copied into `assets/footage/`:
  f00-raw-slow (raw dull clip), f01-graded (graded), f02-rawwipe, f03-looks (caption looks: minimal, cinematic, high-energy),
  f04-askedit (bold orange captions), f07-youtube / f07-tiktok (16:9 and 9:16 crops), f09-neon, f10-mono.
- Fonts (Bricolage Grotesque, Instrument Serif Italic, Inter, JetBrains Mono) and GSAP come from `../../launch-v2/assets/`. Nothing loads from the network.
- The music and SFX are synthesised by `scripts/make_track.py` (numpy + ffmpeg), using `../../launch-v2/scripts/make_track.py` as the base.

## Decisions (made autonomously; the user was unavailable)
1. **Route:** `general-video`, a custom kinetic-type footage remix. No site capture and no narration.
2. **Not a re-cut of the earlier launch films.** None of their headlines or beats ("You hit record", "real work", card wall, giant words, "It was edited by ERA") are reused.
   The only shared line is the brand's own headline, "Your idea in. A finished video out.", which the brief requires.
3. **Grid:** 120 BPM (beat 0.5 s, bar 2 s). Every keystroke lands on a 16th note (0.125 s). The opening and closing lines type slower, at 0.1 s and 1/32 notes.
   `scripts/cues.py` is the single source of truth: it writes `assets/cues.js`, which the compositions read, and `make_track.py` imports it, so clicks and visuals stay locked together.
4. **Commands typed** (all lowercase, prompt style): "i have a video." → "add captions" → "make it pop" → "cinematic" → "neon" / "mono" → "for tiktok" →
   a rapid-fire crescendo of 24 commands → silence → "your idea in." / "a finished video out." → era wordmark.
5. **Letter travel** is a single reusable primitive. Each source glyph flies to the matching glyph of a hidden target line set in the destination style, and the two cross-fade mid-flight,
   so the word restyles while it travels.
6. **Palette:** pure black for the opening and the silence; charcoal `#0A0908` with a faint grid and an orange glow for the stage; ERA orange `#FF5A1F` is the only accent and glow;
   the cream end card is `#F3F0E8`, and its orange text uses `#C8430E` for contrast.
7. **Footage stays inside a rim-lit, glowing frame.** It never plays full-bleed. "Raw" uses a dulling CSS filter (desaturated, low contrast) as a story device, so the graded footage reads as a change.
8. **Length:** 32 s. The slow resolve needs about 7 s, and cutting it any shorter rushed the end card.
9. **Render:** 1 worker, CRF 20. The output must stay under 25 MB.

## Rebuild
```bash
python3 scripts/cues.py         # timings -> assets/cues.js
python3 scripts/make_track.py   # music + SFX -> assets/audio/wte-track.wav (-14 LUFS)
# footage: assets/footage/*.mp4 are ../_footage clips re-encoded with a 0.5 s GOP so seeking is exact:
#   ffmpeg -i ../_footage/X.mp4 -c:v libx264 -crf 17 -pix_fmt yuv420p -r 30 -g 15 -keyint_min 15 -an -movflags +faststart assets/footage/X.mp4
npx hyperframes check
npx hyperframes render --workers 1 --crf 20 --output renders/wte-r2.mp4 && cp renders/wte-r2.mp4 era-words-that-edit.mp4
bash scripts/verify.sh era-words-that-edit.mp4 renders/verify2
```
