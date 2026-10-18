---
workflow: general-video
flow: automation
storyboard: no
message: "You hit record — ERA does the real work: a finished, captioned, on-brand edit from one prompt."
destination: 16:9 launch film (web / X / LinkedIn / YouTube)
aspect: 1920x1080
language: en
length: 45s
audience: creators, YouTubers, podcasters, social teams, agencies
---

# ERA AI: launch film v2 ("cook a launch video for era ai")

## Intent
A ~45 s premium launch film for **ERA AI** (eraaistudio.vercel.app): an AI motion and video-editing studio. It recuts Malek's own 101 s
launch (`source/ERA_Launch_1080p.mp4`) into a tighter, more cinematic story that uses the motion language of the four references in `_inspo/`
(Zoro neon void, Trovebase soft cards + prompt, ReLabel staggered type, card wall and giant colour-field words).
Story: **You hit record → the real work (pain) → the spark (ERA) → one prompt → a finished edit → features rapid-fire → proof → "it was edited by ERA" → end card.**

## Assets
- `source/ERA_Launch_1080p.mp4`: the only footage source. Cut and cropped into `assets/footage/` by `scripts/cut_footage.sh` (every range and crop rect is listed there).
- `_inspo/*`: 4 reference contact sheets (Zoro, Trovebase, ReLabel, and a collage of all three). `../launch/INSPO.md` holds the earlier distillation.
- Fonts and GSAP come from `../launch/assets/` (Bricolage Grotesque, Inter, JetBrains Mono, Instrument Serif Italic). Nothing loads from the network.

## Decisions (made autonomously; the user was unavailable)
1. **Route:** `general-video` (a footage remix / brand reel). The product-launch-video pipeline (site capture, presets) does not fit a recut of existing footage.
2. **No voice exists in the source.** Transcription (`hyperframes transcribe`, whisper small.en on the full file, then medium.en on the talking-head
   sections) returned only `♪♪♪` and the hallucination "Thanks for watching!". The spectrogram shows music and SFX with no speech harmonics. The source audio is a music
   bed, and Malek's talking-head footage is silent. **Decision:** I did not fake his voice with TTS or voice cloning, since that would put words in a real person's mouth, and I did not add a stock narrator.
   His *real words* still carry the film, because they are burned into ERA's own caption edits in the footage:
   "Finding clients isn't actually the hardest part of sales" · "You can open Google, LinkedIn, YouTube… and find thousands of businesses".
   These appear on screen in the reveal, the captions beat and the "just ask" beat. With no voice there is nothing to duck, so the mix is a music-and-SFX bed.
3. **Grid:** 120 BPM (beat 0.5 s, bar 2 s). Every scene boundary sits on a beat of `scripts/make_track.py`. That script's cue sheet and `STORYBOARD.md` are the source of truth.
4. **Footage handling:** recomposed inside designed frames (neon-rimmed void card, editor thumbnail, wipe card, 3D card wall, style-panel card, chat card,
   platform phones, timeline card). It never plays full-screen as the old cut. Two segments get smooth 0.5× motion-interpolated slow-motion (the cold-open raw clip and the timeline);
   two get a constant playback rate (looks ×1.5, ask-edit ×1.25) so the real caption-style changes land on the beat.
5. **Palette:** charcoal and black, ERA orange `#FF5A1F` as the single glow and accent; cream `#F3F0E8` for the light beats (captions, platforms, end card);
   one blue field (`#1C3F9E`, which matches the source's "zero keyframes" blue) for the keyframes beat and one giant-word interstitial. Orange **text** on cream uses `#C8430E`
   so it passes contrast; on blue, the italic accent uses peach `#FFB596`.
6. **Type signature kept from the source:** Bricolage Grotesque headline + an orange Instrument Serif *italic* second half ("Then the *real work* starts.").
7. **Transitions:** hand-authored CSS "cut-the-curve" whips (motion blur via `filter: blur` + skew + x-travel) and zoom-throughs, plus one white flash on the dark → cream flip.
   I searched the registry first (`whip-pan`, `whip-pan-cut`); those are shader transitions that force the slower layered-composite render path on a 4-CPU, no-GPU box, so I hand-built CSS whips instead.
8. **Twist line:** "Every edit you just saw? It was edited by ERA." This is true of the Malek edits shown (they are ERA output from the source cut). I did not claim the HyperFrames recut itself was made by ERA.
9. **CTA:** "Start creating →" pill morphs into "eraaistudio.vercel.app".

## Rebuild
```bash
bash scripts/cut_footage.sh          # footage -> assets/footage/
python3 scripts/make_track.py        # music   -> assets/audio/era-v2-track.wav (-14 LUFS, true peak -3.4 dBTP)
python3 scripts/build_giants.py      # s08 / s11 giant-word interstitials
npx hyperframes check
npx hyperframes render --workers 2 --crf 20 --output renders/era-ai-launch-v2-r2.mp4 && cp renders/era-ai-launch-v2-r2.mp4 era-ai-launch-v2.mp4
bash scripts/verify.sh era-ai-launch-v2.mp4 renders/verify2   # specs, loudness, black/freeze/silence scans, contact sheets
```
