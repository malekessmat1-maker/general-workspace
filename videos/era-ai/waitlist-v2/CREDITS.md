# ERA AI waitlist v2 (four POV films): credits, licences, sources

Exports (git-ignored), 1920x1080, 30 fps:
- `exports/ERA-V2-A-CREATOR-POV.mp4` ("2:07 AM")
- `exports/ERA-V2-B-ERA-SPEAKS.mp4` ("Hi. I'm Era.")
- `exports/ERA-V2-C-OLD-VS-ERA.mp4` ("The Race")
- `exports/ERA-V2-D-VIEWERS-CHALLENGE.mp4` ("Pick anything.")

Rebuild one film: `src/render.sh A|B|C|D` (see `notes/README.md`). Each film is a demo of what Era AI does. None claims it was made in Era.

## Voice: VoiceStudio, Kokoro backend (all four films)
- **App:** VoiceStudio (github.com/debpalash/VoiceStudio, AGPL-3.0), cloned at `/home/user/tools/era-waitlist-work/VoiceStudio`.
- **Entry point:** `src/vs_kokoro.py`. It imports VoiceStudio's own backend module `backend/services/tts_backend.py` and calls
  `MLXAudioBackend().generate(text, voice=<Kokoro preset>, language=<iso>, speed=..., seed=...)`, the same call VoiceStudio's
  `/generate` route makes. The curated model key is `"kokoro"` (`OMNIVOICE_MLX_AUDIO_MODEL=kokoro`).
- **Model:** `mlx-community/Kokoro-82M-bf16`, at the revision VoiceStudio pins (`a71e4d38b236d968966a2002c4c895dbd12b1c3c`). It is the MLX
  conversion of hexgrad/Kokoro-82M, whose weights are Apache-2.0 (huggingface.co/hexgrad/Kokoro-82M).
  - VoiceStudio's own licence table (`backend/config/model_licenses.json`) lists the conversion as apache-2.0 with its review marked "unreviewed".
  - G2P: misaki 0.9.4 (English, Apache-2.0). Spanish and French go through espeak-ng (GPL tool, via espeakng-loader); it is used, not distributed.
- **How it runs on Linux:** VoiceStudio gates MLX-Audio behind `core.device_caps.mlx_supported()`, which is Apple-Silicon only, because
  mlx-audio is only *shipped* for mac-ARM.
  - MLX now publishes a Linux CPU build (`mlx[cpu]` 0.32.5), and mlx-audio 0.6.8 installs on it.
  - So the same backend class runs here on the MLX CPU device. We skip only the platform probe (`is_available`).
  - The pinned weights are installed into the HF cache the way the Model Catalogue does (`snapshot_download` at the reviewed revision).
  - Environment: `src/install_voice.sh` (venv `venv-vs`, Python 3.11).
  - Speed: about 30x slower than real time on this CPU (one 3 s line takes about a minute).
- **OmniVoice (CC-BY-NC) is never loaded.** KittenTTS was not needed. No cloning of anyone's voice. Every voice is a stock Kokoro preset.
- **Voices (one per film, distinct):**

  | Film | Kokoro voice | Character |
  |---|---|---|
  | A | `am_michael` | American male, tired creator, pace rising 0.90 → 1.10 |
  | B | `bf_emma` | British female, calm and precise AI, a little cheeky |
  | C | `bm_george` | British male, sports commentator, pushed to 1.12–1.14 |
  | D | `af_bella` | American female, playful magician host |

  - The dubbed lines are spoken by the **same preset voice** through Kokoro's Spanish (`e`) and French (`f`) pipelines, so "same voice, any language" is literally true.
  - No Arabic: Kokoro has no Arabic.
- **Verification:**
  - Every take is transcribed with faster-whisper `small` (`src/vo_check.py`, `notes/vo-takes-*.txt`). Every line used has word error rate 0.00 after normalising digits and homophones ("207" for "two-oh-seven", "too"/"2").
  - Lines that failed were rewritten and re-synthesised, not forced:
    - B: "I'm Era." was heard as "Aerith" in the British pipeline, so it became "I'm Era AI.".
    - B: "colour" was heard as "cullo", so it became "colour grade".
    - B: the French "C'est moi, Era." became "Je parle français, aussi.".
    - D: "Dans toutes les langues." became "Et en français, aussi.".
    - A: "Fine. Raw footage in." became "Okay. Raw footage goes in."
  - After the mix, `src/caption_check.py` re-transcribes the final audio and checks that no caption word is drawn before whisper hears it (`notes/caption-check-*.txt`).

## Music (CC BY 4.0, a different track per film, none used in v1)
All four are by Kevin MacLeod (incompetech.com). They are listed in incompetech's catalogue (`pieces.json`) and downloaded from incompetech's
royalty-free MP3 path. The site's licence statement is "Licensed under Creative Commons: By Attribution 4.0 License", checked on each track's
catalogue page on 2026-11-30. Each track is edited for length and level (cut, filtered, ducked); there is no time-stretch.

| Film | Track | ISRC | Use |
|---|---|---|---|
| A | "Ethernight Club" | USUAN2100002 | The quiet intro, low-passed, sits under the 2 AM cold open. The full groove (track 16.21 s) enters on the bar where Era takes the first job. |
| B | "Getting it Done" | USUAN1800004 | Clean bloopy synths, the orb's sound world. Muffled under "Hi", hushed under the clone. |
| C | "Raving Energy" | USUAN1900013 | Plays from bar 5. |
| D | "Mesmerizing Galaxy" (loop) | USUAN2300011 | Muffled under the prediction; opens on the reveal. |

**Credit lines** (for the post caption / page credits; not burned in):
- A: "Ethernight Club" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/
- B: "Getting it Done" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/
- C: "Raving Energy" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/
- D: "Mesmerizing Galaxy" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/

## Footage and images
- **Generated (reused, no new spend):** the v1 Higgsfield generations in `/home/user/tools/era-waitlist-work/gen`. These are the jellyfish 16:9 image set and 4 s shot, the jellyfish 9:16 shot, and the surfer 9:16 image and shot. Prompts are in `../waitlist/notes/higgsfield-prompts.md`. No new Higgsfield credits were spent.
- **Kling:** no Kling jobs were run. The session's permission check refused the first generation call, so the hero slots still hold the placeholders listed in `SLOTS.md`. Kling credits spent: 0.
- **The user's own ERA output:** `../concepts/_footage/` (f00-raw-slow, f01-graded, f03-looks, f04-askedit, f07-tiktok, f09-neon, f10-mono). These are always shown inside panels or phone cards.
- **Mixkit (Stock Video Free License, mixkit.co/license/#videoFree):**
  - `src/mixkit_fetch.py` fetched each clip's OWN page on 2026-11-30 and found the "Stock Video Free License" label and the clip's own media id on it. Results are in `WORK/stock/verified.json`.
  - Clips used:

    | Mixkit id | Page | Used as |
    |---|---|---|
    | 44074 | mixkit.co/free-stock-video/close-shot-of-a-guy-editing-a-video-on-a-44074/ | A: our hands at the desk, 2 AM (slot `A-desk`) |
    | 2948 | mixkit.co/free-stock-video/people-recording-a-podcast-in-a-studio-2948/ | the hour-long podcast that gets clipped (A–D); C round 7 |
    | 39854 | mixkit.co/free-stock-video/exhausted-man-working-in-an-office-overtime-39854/ | C round 2 (old way); a clip card (A, B, D) |
    | 8813 | mixkit.co/free-stock-video/young-team-brainstorms-ideas-with-sticky-notes-8813/ | C round 1 (old way) |
    | 23148 | mixkit.co/free-stock-video/young-creatives-making-working-on-video-editing-23148/ | C round 3 (old way: 6 apps, 2 editors) |
    | 5601 | mixkit.co/free-stock-video/stressed-businessman-rubs-eyes-while-working-on-laptop-5601/ | C round 4 (old way) |
    | 25575 | mixkit.co/free-stock-video/young-very-frustrated-woman-in-front-of-her-computer-25575/ | C round 5 (old way) |
    | 45922 | mixkit.co/free-stock-video/young-businessman-overwhelmed-with-paperwork-45922/ | C round 6 (old way) |

  - Verified but not in the cut: 1793, 41266, 28886, 28901, 51602, 100069, 41274, 41273, 45923, 50768.
- No real brands or app logos: the old way's apps are generic windows ("APP 1 · LAYERS" and so on). Message senders are invented first names.

## 3D (Blender 4.5.17 LTS, Cycles CPU, rendered once, cached in WORK/blender)
- **B: the orb's body.** `src/blender/orb.py` renders a 2 s seamless loop (60 frames, 512x512, transparent PNG, 24 spp + OIDN, about 5 s per frame).
  - It is a clear glass shell over a slowly turning ember core.
  - B.js draws it as the orb's body every frame. The 2D voice ring and the eye stay on top, so the orb still reacts to its own voice.
- **C: the 7–0 trophy.** `src/blender/trophy.py` renders a gold cup turning once in 2 s (60 frames, 720x720, transparent PNG, 16 spp).
  - It sits on the FINAL SCORE card.
- Both are generic shapes with no logos.

## Sound effects
Repo libraries only: `POWER-MEANING/production/sfx-gen/*.mp3` and `POWER-FIVE/sfx2/*.mp3`. They are trimmed to onset, filtered and levelled in `src/mix.py` and each film's `films/<F>.py`.

## Fonts
Bricolage Grotesque, Inter, JetBrains Mono and Instrument Serif (SIL OFL 1.1; the copies from v1).
