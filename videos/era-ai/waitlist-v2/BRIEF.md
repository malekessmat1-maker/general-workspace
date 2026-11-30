# ERA AI — WAITLIST v2: FOUR POVs (16:9 each)

The user asked: "create another one… change the voice, think of it with another POV". When offered four angles, they answered "do one 16:9 for each one u stated". So this is **four separate films**.

**Shared spec for all four films**
- 1920x1080, 30 fps, 40–55 s, under 25 MB each, −14 LUFS, true peak ≤ −1 dBTP.
- Same retention law as v1 (`../waitlist/BRIEF.md`):
  - a hard pattern interrupt at least every 2 s;
  - nothing static for more than 1.5 s;
  - every VO line lands on a visual change;
  - word-by-word captions with the active word in ERA orange, never before the spoken word.
- Tools to show (each one as a visible before → after): AI image, AI video, AI edit of raw footage, voiceover, voice cloning, dubbing, clipping, plus captions, motion graphics, brand kit and every format.
- **End:** the waitlist CTA, as in v1:
  - FOUNDING SPOTS OPEN, "Join the waitlist", early access + 20% off at launch;
  - `era-waitlist.eraai.workers.dev`, held at least 3 s;
  - no live count;
  - the small footer "Demo of Era AI tools. Early access, not yet launched."
- **Brand, honesty and licensing:** identical to v1.
  - Never claim the film was made in Era.
  - Staged numbers (virality scores, clocks) are fine as UI, but keep them plausible.
  - No real people or brands in generated media.
  - Footage: the user's own ERA clips (`../concepts/_footage`), the v1 Higgsfield generations (in `/home/user/tools/era-waitlist-work/gen`), or Mixkit videoFree (verify each page) / Coverr.
  - Music: CC BY 4.0 / CC0, verified, a **different track per film** and different from v1's.
  - SFX: from the repo libraries only.

## VOICE: VoiceStudio (the user insists; do not use any other app)
- VoiceStudio is cloned at `/home/user/tools/era-waitlist-work/VoiceStudio`. It ships a **Kokoro** backend (Kokoro-82M, Apache-2.0 weights) and KittenTTS (Apache-2.0).
- **Use VoiceStudio's own Kokoro backend**: its local API/server, CLI, or the backend Python module. **Never OmniVoice**: its weights are CC-BY-NC and this is an ad.
- Document the exact VoiceStudio entry point and model used in `CREDITS.md`.
- **No cloning of the user's voice this time:** the user wants a different voice.
- Pick a **distinct stock voice per film** to fit its POV, for example:
  - (A) a tired, warm young male creator;
  - (B) a calm, precise AI voice, female;
  - (C) an energetic sports-commentator male;
  - (D) a confident, playful female "magician" host.
- Kokoro voices to consider: am_michael, am_adam, am_fenrir, af_heart, af_bella, af_nicole, bf_emma, bm_george, bm_fable.
- **Dubbing lines:** Kokoro has Spanish/French/Hindi/Italian/Portuguese/Japanese/Chinese voices but no Arabic. Dub into Spanish + French (or Japanese), not Arabic.
- **Voice cloning beat:** show it as a UI demo, e.g. a "clone" of the film's own narrator voice, or a split "your voice → any language". Don't play a real person's cloned voice.
- **Verify every line** with faster-whisper (transcript = script).

## THE FOUR FILMS
**A · `ERA-V2-A-CREATOR-POV.mp4`: "2:07 AM"**
- First person: we ARE a creator at 2 AM, drowning. The camera is our eyes: desk, monitor, phone buzzing.
- Messages stack up: "need this cut by 9", "make it in Spanish too", "10 clips for TikTok", "where's the thumbnail?", "no budget for a voice actor".
- Each pain is crushed by ERA in seconds on the monitor, and a clock jumps back each time. The tired narrator's voice gets more alive with each win.
- Ends at 2:09 AM, all done: "Two minutes." Then the CTA.

**B · `ERA-V2-B-ERA-SPEAKS.mp4`: "Hi. I'm Era."**
- The AI itself narrates as a character: an orange ERA orb/waveform that reacts to its own voice.
- "Give me one sentence." It shows off each power directly at the camera, like a performer: "Watch." / "Want it in French? Done." / "I found your ten best moments."
- Its personality is confident and a little cheeky.

**C · `ERA-V2-C-OLD-VS-ERA.mp4`: "The Race"**
- A split screen with two running clocks.
  - Left, "THE OLD WAY": six apps, a team, coffee cups, a render bar crawling, the calendar flipping days. Use stock or graphic UI; no real brands or app logos.
  - Right, "ERA": one prompt, done in seconds.
- Each round is a tool (image, video, edit, voice, dub, clips) with a scoreboard. ERA wins each round with a hit.
- Commentator energy. Final score 7–0. Then the CTA.

**D · `ERA-V2-D-VIEWERS-CHALLENGE.mp4`: "Pick anything."**
- It dares the viewer directly: "Pick anything. Say it out loud."
- It "reads their mind" like a live magic trick: a prompt types itself, then image, video, voice, dubbing and clips are built in front of them in escalating tricks.
- "Still think it's a trick?" Payoff: "It's not magic. It's Era." Then the CTA.

## Media
- Higgsfield has 0.5 credits left: don't generate. Reuse the v1 generations in `/home/user/tools/era-waitlist-work/gen` (jellyfish, surfer, 9:16 + 16:9) and the ERA footage. Use Mixkit videoFree stock for the creator desk / old-way team.
- Kling isn't connected yet. Keep the hero-shot slots swappable: one file per slot in a `slots/` folder, re-renderable by `render.sh`. Fresh Kling shots can then replace placeholders later without rebuilding everything.
- Don't make one film's look a reskin of another's: each POV gets its own layout and visual idea.

## Build / QC
- **Work dir:** `/home/user/tools/era-v2-work` on disk (never /dev/shm). Run long jobs with setsid nohup and make them resumable.
- **Reuse** the v1 pipeline in `../waitlist/src/` (renderer, captions, mix, QC scripts).
- **Render one film at a time:** 4 CPUs.
- **QC every film:**
  - 1 fps + 5 fps sheets (Read them and fix what reads badly);
  - ebur128;
  - freezedetect / blackdetect;
  - flashes < 3 per second;
  - whisper caption-early = 0;
  - longest near-static stretch < 1.5 s.
- Exports go to `videos/era-ai/waitlist-v2/exports/` (git-ignored). Commit scripts and docs only, to branch `claude/adoring-cori-3qlk2j`.
