# ERA AI — WAITLIST FILM "UNLOCKED"

**Goal:** market test + the waitlist page launch. Show ERA's tools *working*; don't just explain them. The viewer must never get a second to drift: a new hook, reveal or change every 1–2 s. The viewer should come away wanting the *product*, not just admiring the edit.

**Deliverables:** two native cuts, each designed for its frame (not cropped from the other):
- `ERA-WAITLIST-9x16.mp4` (1080x1920)
- `ERA-WAITLIST-16x9.mp4` (1920x1080)

Both 30 fps, 48–55 s, each under 30 MB, −14 LUFS, true peak ≤ −1 dBTP.

## The idea: "every tool, unlocked live"
A game-like **TOOLS UNLOCKED 0/7** counter sits in the top corner for the whole film and ticks up with a hit each time a tool proves itself. It's an open loop: people stay to see 7/7. Every tool appears as a **before → after happening in front of you**, never as a description.

The narrator is **the founder's voice, cloned**. The film never says this until beat 4, where the reveal is the hook: *"This voice? I never recorded it."*

| # | Time (approx) | Tool | What happens on screen | VO (cloned founder voice, short) |
|---|---|---|---|---|
| 0 | 0–2 s | HOOK | A frozen black frame, then a cursor types `make something they can't scroll past`. Enter: SMASH into the first generated shot. | "Watch this." |
| 1 | 2–8 s | AI IMAGE | The prompt types out, four images snap in as a grid, one is picked and fills the frame. Counter 1/7. | "One sentence… an image." |
| 2 | 8–13 s | AI VIDEO | That still comes alive (image-to-video). Counter 2/7. | "Now it moves." |
| 3 | 13–21 s | AI EDIT (raw footage) | Raw boring clip (`../concepts/_footage/f00-raw-slow`, f02-rawwipe) → one tap: cuts, zoom punches, captions, grade, motion (f01-graded, f03-looks, f04-askedit). Split-screen wipe RAW / ERA. Counter 3/7. | "Drop your raw footage. Get the edit back." |
| 4 | 21–28 s | VOICE CLONING | A waveform. Text: "This voice isn't recorded." Show the clone panel (reference 10 s → clone). Counter 4/7. | "Oh — and this voice? I never recorded it." |
| 5 | 28–33 s | VOICEOVER + DUBBING | The same cloned voice says one line in Arabic, then Spanish, with flags and language chips flicking. Counter 5/7. | (AR) + (ES) one short line each, subtitled |
| 6 | 33–39 s | CLIPPING | A 1 h podcast timeline; ERA scans, highlights moments with virality scores, and 5 vertical clips fly out (use f07-tiktok and the generated shots). Counter 6/7. | "One long video. Ten clips." |
| 7 | 39–44 s | EVERYTHING ELSE | 0.4 s rapid fire: captions styles, motion graphics, brand colours, 9:16/16:9/1:1, thumbnails… Counter 7/7 → "ALL TOOLS UNLOCKED". | "Captions. Motion. Brand. Every format." |
| END | 44–52 s | CTA | Collapse into one prompt bar: "Era AI — one prompt, every tool." The waitlist UI card: "Founding spots open · early access + 20% off at launch". Hold the URL ≥ 3 s. | "Era AI. Founding spots are open. Join the waitlist." |

**Retention rules:**
- Hard pattern interrupt at least every 2 s: cut, zoom punch, UI pop, sound hit or text slam.
- Never more than 1.5 s of static frame.
- Every line of VO lands on a visual change.
- Captions are word by word, never before the spoken word. Use ERA orange on the active word.

## Brand (from ../BRIEF.md and the waitlist page)
- **Colours:** charcoal `#12110F` / `#090807`, Era orange `#FF5A1F` (`#ff5c20` on the waitlist), cream `#F3F0E8` / `#f6f1ec`.
- **Type:** Bricolage Grotesque for display, Inter for body, JetBrains Mono for labels and counters.
- **Wordmark:** "era" with an orange superscript AI. The waitlist favicon is three cream bars plus an orange vertical bar.
- **UI pieces:** rebuild ERA UI in HTML (prompt bar, node graph, timeline, panels) in the brand look. Reuse pieces from `../final-launch/` and `../level-one/` where they help.
- **CTA URL on the end card:** `era-waitlist.eraai.workers.dev`, with the text "Join the waitlist". The user gave `/api/count` (the live counter endpoint). It currently returns 0, so **do NOT show a live count**; show "Founding spots open" instead.

## Sources / tools
- **Voice: VoiceStudio** (github.com/debpalash/VoiceStudio, AGPL app), as the user asked. **Licence trap:** its default OmniVoice weights are CC-BY-NC (non-commercial), and this is a commercial ad. Use VoiceStudio with an engine whose weights allow commercial use: prefer **Chatterbox (Resemble AI, MIT; multilingual model for AR/ES)** for cloning. Kokoro (Apache-2.0) is the fallback for a non-clone voice.
  - If VoiceStudio's app or server won't run headless on this CPU box, run the same engine directly from its pip package. Note what you did.
  - **Clone reference:** the founder's own recording `/home/user/general-workspace/POWER-FIVE/explain/production/vo/founder_raw.wav` (the user's own voice; they asked for voice cloning). Pick a clean 10–20 s span.
  - Record each model and licence in `CREDITS.md`.
- **Generated hero shots (beats 0–2 and the clipping/montage shots):** Higgsfield via MCP, **18.25 credits total**.
  - Check prices first (`models_explore` / estimate tools). Plan the spend, never retry blindly, and stop before 0. Aim for 1 hero image set + 2–3 image-to-video shots.
  - Prompts: cinematic, brand-safe, no real people or brands.
  - Generate in the aspect each cut needs (or a square/16:9 hero you can reframe).
  - Kling MCP needs re-auth (unavailable). The user's Chrome/Flow is not reachable from this session.
- **Real ERA output footage:** `../concepts/_footage/*` (the user's own, see its README). It's low-res (720p / 540p), so present it inside UI panels and phone frames, not full-bleed 1080p.
- **Stock:** Mixkit "videoFree" licence only (check each clip page) or Coverr, if needed for raw talking-head / podcast footage.
- **Music:** CC BY 4.0 or CC0 only, high-energy and modern (not the epic trailer used for POWER). Check the licence on the track page.
- **SFX:** real libraries already in the repo (`/home/user/general-workspace/POWER-FIVE/sfx2`, `/home/user/general-workspace/POWER-MEANING/production/sfx-gen`).
- **Honesty:** never claim "this entire video was made in Era". Present the film as a demo of what Era does. Era isn't launched, so use the waitlist framing.

## Build
- Frame-by-frame HTML/canvas with Playwright Chromium (preinstalled; never run `playwright install`) + ffmpeg, as in the POWER films. HyperFrames is fine too.
- **Work dir:** `/home/user/tools/era-waitlist-work` on disk (not /dev/shm, which is wiped on container restarts). Make everything rebuildable from `src/render.sh`.
- Don't commit media; commit scripts and docs to branch `claude/adoring-cori-3qlk2j`.
- **QC (same as the POWER films):**
  - 1 fps and 5 fps contact sheets;
  - ebur128;
  - freezedetect / blackdetect;
  - flashes < 3 per second;
  - whisper caption-early check = 0 (faster-whisper at /dev/shm/py if present, else pip install to the work dir);
  - check that no 1.5 s+ static stretch exists (frame-diff).
- Exports go to `videos/era-ai/waitlist/exports/` (git-ignored).
