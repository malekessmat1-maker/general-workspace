# POWER — THE BEGINNING OF SOMETHING
## FINAL MASTER PROMPT for Claude Code (v3 — brief + script, single source of truth)

> **How to use:** Create a folder `POWER-LAUNCH/`. Put this file in it as `BRIEF.md`, and put my 7 photos in `POWER-LAUNCH/assets/personal/_originals/`. Then tell Claude Code: *"Read BRIEF.md fully, including Appendix A, and execute it."*
> This replaces every earlier prompt, brief and PDF. If anything conflicts, **Appendix A (the final script) wins** for picture, text, VO and sound timing.

---

## 0. YOUR ROLE AND THE RULES THAT OVERRIDE EVERYTHING

You are acting as a full film production team: director, editor, colourist, motion designer, VFX artist, sound designer, composer, voice director, campaign strategist and senior engineer.

The mission is to **build and render** a cinematic launch film for **POWER** (https://power-studio.vercel.app), not just plan it.

**Non-negotiable rules:**

1. **I am the main character.** Use my real photographs and footage. Never replace me with stock footage, AI-generated people, face-swaps or synthetic versions of me. Never change my face, body, age or appearance, or anyone else's.
2. **Don't invent anything.** No made-up services, clients, stats, testimonials, awards, projects or historical facts. If something isn't verified, leave it out.
3. **Don't touch the live website.** All production work happens in a separate `POWER-LAUNCH/` directory. Read the website and record it, but don't modify it.
4. **Don't fake completeness.** If an asset (footage, voiceover, licence) is missing, put in a clearly labelled placeholder, log it in the missing-assets checklist, and keep building. Never say something is imported, recorded or cleared when it isn't.
5. **Stay legally defensible.** Section 9 (copyright) is a hard gate. Nothing ships publicly until it passes.
6. **No AI-generated imagery. Anywhere.** No AI images, AI video, AI upscaling that invents detail, AI "moodboards", or AI-animated photos. Everything on screen is either my real media, real screen recordings, or original motion graphics/3D built by hand in code (Three.js/shaders). The only AI allowed is the temporary placeholder voice (Section 4), which never ships.
7. **Tone:** This is not a film about being successful. It's about being willing to start, and finally letting people see the work. The audience should leave thinking *"I want to see what happens next."*

---

## 1. THE CONCEPT

**Core idea:** *Everyone sees the success. Almost nobody remembers the beginning.*

**Final message:**
> SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.
> THIS ONE WILL.
> **POWER.**
> Everything has a beginning. This is ours.

**Target length (main film):** about 2:25–2:30, 16:9. This is the artistic piece. Shorter cuts are separate edits (Section 11).

---

## 2. THE ICONIC DEVICES (creative upgrades — build the film around these)

### Device A — "The Places" (replaces archival founder footage)
Open with black screens and precise typewriter text over **original**, minimalist, low-light 3D/line-art scenes of the places where it started:

| Card | Original visual (no logos, no copied photos) |
|---|---|
| `A GARAGE. LOS ALTOS. 1976.` | Empty garage, a workbench, one desk lamp, dust in the light |
| `AN OFFICE. ALBUQUERQUE. 1975.` | Small office, a terminal glow, a window at night |
| `A DORM ROOM. CAMBRIDGE. 2004.` | Narrow dorm desk, laptop light, a messy bed |
| `A WAREHOUSE. EL SEGUNDO. 2002.` | Huge empty warehouse, one workbench, a sketch on the wall |

Then the real founder photo fades in inside the room (Device A2).
Then: `NONE OF THEM WERE FAMOUS YET.` → beat of silence → hard cut to:
**`A BEDROOM. CAIRO. 2026.`** and my real world begins.

- Before the final render, verify every place and year against reliable sources and log the source in the register. Change the wording if anything's wrong.
- No company logos, products, faces, signatures or trade dress in the recreations. Generic objects only.
- Never suggest any founder or company endorses POWER, or that my path is the same as theirs.

### Device A2 — THE FOUNDERS (in the MAIN film, ONE edit)
I've decided to accept the legal risk. **The main film is ONE edit containing the founders, my story and POWER.** The Places cards (Device A) are kept and the real founder photos appear inside them.

**How Act 1 plays:**
Each Places card plays as normal over the 3D room. Then a **real archival photo of that founder from that early era** fades in *inside the same room*, shown as a floating aged print in the 3D space with grain, gate weave, dust and a slow push. The 3D lamp light falls across it.
- `A GARAGE. LOS ALTOS. 1976.` → young Steve Jobs
- `AN OFFICE. ALBUQUERQUE. 1975.` → young Bill Gates
- `A DORM ROOM. CAMBRIDGE. 2004.` → young Mark Zuckerberg
- `A WAREHOUSE. EL SEGUNDO. 2002.` → Elon Musk, early SpaceX era
Names can appear small under the place line (e.g. `STEVE JOBS`) in the editorial serif.

**Sourcing rules (to keep the risk as low as possible):**
1. **Prefer photos with an open licence that allows commercial use** (e.g. Creative Commons BY / BY-SA or public domain on Wikimedia Commons, or official government/public-domain archives). Check the licence on each file's page and record the author and exact licence.
2. Never use movie, documentary, TV or news clips, or stock-agency "editorial use only" images. Platforms auto-detect those (Content ID) and can mute, block or strike the account.
3. **Stills only, no video**, unless I personally supply footage and confirm it.
4. No company logos or products prominent in frame. Crop them out where possible.
5. **No AI.** Never generate, enhance-invent or animate their faces. Real photos only: graded, cropped, moved in 3D space.
6. No implied endorsement. Add a small end-card line: `Not affiliated with or endorsed by any person or company shown.` plus photo credits (author + licence) in the end card or post description, as each licence requires.
7. If no properly licensed photo exists for someone, use the Places-only shot for that card and tell me.

**Usage limits (put these in the README and the register):**
- The main film (with founders) is for **organic posting** (my pages and POWER's pages). I accept the risk.
- **Paid ads / boosted posts:** use the auto-generated **ad-safe variant** (`_ADSAFE`). It's the same edit with a single config flag `showFounders=false` that hides the founder photos and keeps the Places rooms. Build the timeline so this is one switch, not a re-edit.
- In `COPYRIGHT_REGISTER.csv` mark founder photos `approval_status = RISK_ACCEPTED_BY_OWNER`, **never** `CLEARED`. Any version containing them is never labelled copyright-cleared.

### Device B — "The button I never clicked" (the motif that carries the whole film)
In the old-projects section, show my real unfinished projects with the cursor **hovering over "Publish" / "Deploy" / "Launch" and never clicking**. Repeat it 2–3 times, each a little longer, each ending in a cut away.
At the turning point, after black and a heartbeat, the cursor **clicks**. That click is the first note of the POWER sonic logo and triggers the reveal.
Use only real screens of my real projects. If I haven't supplied them, use labelled placeholders and add them to the checklist.

### Device C — Tennis ball = rhythm
The tennis ball impact is the film's pulse. Cut on impacts. The ball turns into circular transitions. The court line becomes a notebook line, then an editing timeline.

### Device D — The face is held back
Don't show my present-day face until the turning point. Before that: childhood photos, tennis, hands, screens, my back, silhouettes. The first clear present-day face shot comes right after the click.

### Device F — "OURS" (the partner payoff)
The whole film is "I", but the last line says **"This is ours."** That's the moment my co-founder **Yussuf Tamer** appears for the first time: the elevator photo (Yussuf is the one in the red t-shirt taking the mirror selfie, I'm in the black sweatshirt and cap), right after the logo. It turns the ending from a solo story into the start of something shared. **POWER is founded by both of us: Malek Essmat and Yussuf Tamer.** Use `partner_elevator.jpg` plus any other real footage of Yussuf I supply.

### Device E — Sonic logo
An original 2–3 second sonic logo made from **a tennis-ball strike + a mouse click + a low sub swell**, resolving to one clean tone. Original sounds only, recorded or synthesised.

---

## 2B. THE MOTION SIGNATURE — 3D, DYNAMIC, CINEMATIC (the "stunned" layer)

The film must feel like a title sequence from a premium streaming series, not a slideshow. Everything below is **built by hand in code** (Three.js / react-three-fiber / GLSL / Remotion). No AI-generated visuals. My real photos and footage are never altered, only framed, lit, moved and placed in 3D space.

### 2B.1 THE OPENING — "THE SLIT" (0:00–0:06) — the first thing people see
**Order of the film: the famous founders come FIRST (opening slit + Act 1), then me, then POWER.**

1. **0:00** Pure black. Silence. A **2-pixel vertical line of white light** appears dead centre. A faint electrical hum.
2. **0:01** The line breathes, then cracks open to a **thin vertical sliver**. Inside it, **the famous founders strobe at 2–4 frames each**, synced to clicks: real early photos of Jobs, Gates, Zuckerberg and Musk (the Device A2 photos), in black and white with heavy grain. **The famous people come first. I don't appear in the opening at all.**
3. **0:02.5** On a heartbeat, the sliver **snaps wider to a 9:16 vertical window** (a phone-screen shape, since POWER is a content studio). Flashbacks keep strobing inside, slightly slower. Edges have anamorphic flare, chromatic aberration, light leaks and halation bleeding into the black.
4. **0:04** A second heartbeat. The 9:16 window **tilts in 3D** (a slight Y-axis rotation with real perspective). The camera **pushes through the frame** as it expands to full 16:9. Motion blur, a lens-distortion warp at the edges, and a light burst on the breakthrough.
5. **0:05.5** We land inside the black-and-white garage of Act 1. **Sub drop.** Projector motor starts.
- Sound: reverse swell → a click/whoosh per flash → two heartbeats → sub-bass impact on the full open.
- **Bookend:** the film ends by **collapsing back into the same vertical slit of light** after the URL. This time **my own moments** strobe inside it (forehand, certificate, treadmill, plaque, the Deploy click), then the line disappears. The opening slit shows *their* beginnings and the closing slit shows *mine*.

### 2B.2 HERO 3D OBJECTS (recurring, physically simulated)
- **The tennis ball.** A photoreal 3D ball (procedural felt shader, seam, fuzz). It's the connective tissue between acts: it flies through frame with light trails, bounces with real physics, and its impact triggers cuts. **In the logo reveal, the ball rolls into place and becomes the "O" in POWER**, its seam morphing into the logo geometry. (Adapt this to the actual POWER logo from the website. If the logo has no "O" that works, the ball lands as the logo's focal point instead.)
- **The cursor.** A glossy 3D cursor that hovers over "Publish"/"Deploy" in Act 6 (Device B). On the final click it emits a shockwave ring.
- **Floating memory prints.** In Acts 2–5 my real photos are shown as **physical prints floating in a dark volumetric void**. They have paper thickness, slight curl, soft shadows and dust motes in god rays. The camera dollies between them on a smooth spline. Each print can carry subtle 2.5D parallax inside it. Prints flip and drift with gentle physics, never cheesy spins.
- **Glass project windows.** In Act 6 my old projects appear as **3D browser windows made of dark glass** (refraction, edge highlights) hanging in space. On the decisive click they **shatter** (pre-baked rigid-body fracture). The shards are pulled by magnetic attraction into the POWER logo.
- **The plaque.** In Act 5, the plaque reflection is rebuilt as a 3D reflective surface for the transition into the dark screen.

### 2B.3 CAMERA AND LENS LANGUAGE
- One virtual camera system across the whole film: smooth splines, slow dollies, occasional whip pans, speed ramps on impacts.
- Post stack on every 3D shot: **depth of field (bokeh), motion blur, bloom, anamorphic streaks, chromatic aberration at the edges, film grain, vignette, subtle lens distortion**.
- **Speed ramps:** fast into impact, 1-frame freeze, slow out. Use this for the forehand, the click and the logo.

### 2B.4 KINETIC 3D TYPOGRAPHY
- Story text is **extruded 3D type** with real depth, lit by the scene, and falls into focus from shallow DOF.
- Typewriter text for the Places cards. Each letter lands with a micro camera shake and a key-strike sound.
- `THIS ONE WILL.` assembles from particles. `POWER` is the 3D ball-to-logo moment.

### 2B.5 THE WEBSITE REVEAL (Act 7)
- Real website screen recordings mapped onto **floating, slightly curved 3D panels** in layered depth. The camera **flies through the UI layers** (hero → services → portfolio → BOOST → client portal), with parallax between layers, reflections on a dark glossy floor, and restrained light sweeps across the panels.
- Real footage only. No invented UI.

**Act 7 beat list (checked against the live site, Nov 2026; re-verify before render):**
1. **"First frame" callback.** The site hero line *"From the first frame to the final post…"* types on in 3D, an echo of the slit opening. Then *"Content that commands attention."*
2. **Before / After, the money shot.** Use the site's real *"Same moment. Three levels."* comparison: one real clip goes **Raw → Light → Medium → Complex**, with a 3D wipe and a speed ramp on each level change, timed to the music hits. This shows what POWER does in 3 seconds without a word.
3. **The six services** as six real panels flying past in depth: Long-form · Short-form · Motion design (incl. Blender 3D) · Content strategy · Production support · Distribution. Short labels only.
4. **Work.** Real spec edits, motion graphics and Blender 3D pieces from the site. **Don't label them as client work.** The site says client portfolio is still to come.
5. **BOOST.** A brief, elegant beat on *"Meet BOOST, the engine behind production."* Show only what the site shows.
6. **Client portal.** Real UI: uploads → production tracking → timecoded feedback → downloads.
7. **Hero logo.** The ball becomes the "O" (2B.2).
- **Don't show prices or turnaround times** in the film. Prices change, and the site's turnaround claims currently contradict each other (FAQ says 5–72h, Full Power says 24h). Flag that to me as a website fix.

### 2B.6 TECHNICAL RULES FOR THE 3D
- Stack: Remotion + `@remotion/three` + `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing` + custom GLSL. Use `@remotion/motion-blur` where useful.
- **Everything must be deterministic per frame.** Seed all randomness. Pre-bake physics (rapier/cannon) to keyframe JSON, then play it back by frame number. No live simulation during render.
- **Build and render the 6-second opening first as a proof of concept.** Review it as stills every 4 frames plus a full-speed watch. Iterate until it's genuinely striking, **then** build the rest.

### 2B.8 MAKE IT SEXY — the luxury layer
Think luxury fashion film meets Apple keynote meets A24 title sequence.
- **Light:** deep true blacks. One motivated key light per shot (lamp, screen, stadium light). Lots of shadow, highlights that glow and roll off softly (bloom + halation), never flat.
- **Grade:** rich, filmic contrast with crushed-but-detailed blacks and warm highlights. Act 7 shifts to POWER's brand colours, still on deep black.
- **Motion feel:** silky custom easing (slow-in, long slow-out, like `cubic-bezier(0.16, 1, 0.3, 1)`). **No bouncy or cartoon easing.** Everything glides, then hits.
- **Tension → release:** hold a shot a beat longer than comfortable, then cut hard on the hit. Breathe, then slam.
- **Macro detail inserts:** felt fibres on the ball, ink on the certificate, the plaque edge catching light, a cursor pixel grid, all built in 3D or shot real. 1–2 seconds each, extremely shallow DOF.
- **Slow motion:** key moments (forehand, click, shatter, logo) at a 4–8× slow-mo feel with motion blur and speed ramps.
- **Typography:** big, confident, perfectly kerned. An editorial serif in light weight for story lines, the brand sans for POWER. Very generous negative space. Text appears in focus pulls, never pop-ins.
- **Sound is half the sexiness:** deep sub, crisp transients, silence used as a weapon. Every visual hit has a sound hit.
- **Restraint:** one hero idea per shot. If a shot has three effects fighting, remove two.

### 2B.7 THE "STUNNED" QUALITY BAR (self-review every render)
Score each scene 1–10 on: first-2-seconds hook, depth/3D believability, motion smoothness (no jitter or pops), lighting quality, sexiness/luxury feel, sound–picture sync, typography craft, and restraint (effects serve the story). **Anything under 8 gets reworked before moving on.** Write the scores in `production/REVIEW_vX.md`.

---

## 3. STRUCTURE, SHOTS AND SCRIPT

Timings are targets. Scene lengths are driven by the voiceover timing map (Section 4).

### OPENING — THE SLIT (0:00–0:06)
See 2B.1. A vertical light slit opens, flashbacks strobe inside, it expands to 9:16, then pushes through in 3D to 16:9.

### ACT 1 — THE PLACES (0:06–0:24)
A projector motor starts. Device A cards over the original recreations, each followed by the real founder photo inside the room (Device A2). Black and white, 35mm grain, slow push-ins.
**VO 01:** "The world remembers the names. The companies. The success. … But every one of them started somewhere small. Before the headlines. Before anyone believed."
Text: `NONE OF THEM WERE FAMOUS YET.` → silence → `A BEDROOM. CAIRO. 2026.`

### ACT 2 — BEFORE I KNEW WHERE I WAS GOING (0:22–0:40)
Childhood photo (`IMG_4601`) → childhood certificates (`IMG_2667`). Warm, faded colour, slow Ken Burns, soft halation. Transition: certificate → clay court texture.
**VO 02:** "And then there's me. Just one in a million. … Long before I knew what I wanted to build, there were moments that shaped me."
Don't suggest I knew I'd build POWER as a child, and don't invent what the certificates say.

### ACT 3 — THE COURT (0:40–1:02)
Alone on clay (`IMG_4541`, quiet, music drops away, natural ambience) → forehand (`IMG_4532`, synced to a hard ball impact, music builds) → any real practice video, cut on impacts.
**VO 03:** "Tennis taught me that progress isn't always visible. That you can work for years without knowing where it leads. … And that losing a point doesn't mean the match is over."

### ACT 4 — THE WORK NOBODY SEES (1:02–1:18)
Treadmill (`IMG_6423`, natural machine sound, footsteps, breathing) → match cut from treadmill rhythm to keyboard rhythm → study notes, maths/physics, German vocabulary → gym photo with friends (`411E0E2A…`) as a brief warm moment (consent required, see 9.2).
**VO 04:** "Most of the work happens when nobody's watching. Repetition. Early mornings. Late nights. Learning things I couldn't do yet."

### ACT 5 — A MOMENT OF RECOGNITION (1:18–1:28)
Award photo (`DSC_6327`, Supa Koto event). Slow push towards the plaque, then reveal the full frame. The music lifts slightly. The plaque's reflection transitions into a dark computer screen.
**VO 05:** "There were moments that told me the effort mattered. … But I knew I wasn't finished."
It's a chapter, not the climax. Don't state what the award was for unless I confirm it.

### ACT 6 — THE THINGS NOBODY SAW (1:28–1:52)
Old projects, logos, drafts, browser tabs. Dark and intimate, slower cuts, isolated sounds (fan hum, clicks, clock). **Device B** hover-and-cut-away ×3.
**VO 06:** "I've started things that didn't work. Built things nobody ever saw. Some ideas never made it past the screen. … Some never made it outside my head. … I was afraid people wouldn't understand them. So I never showed them."
→ **Full music dropout #1.** 2 seconds of silence.
**VO 06f:** "Maybe that was the biggest failure of all."

### ACT 7 — THE DECISION + POWER (1:52–2:20)
Black. One heartbeat. Text: `BUT THIS TIME…`
**VO 07:** "But this time… I stopped waiting."
**The click (Device B + E).** The unfinished project screen breaks into particles that rebuild into the POWER logo. First present-day face shot (Device D). Music drops in, powerful but controlled.
Real POWER footage: actual website, services, portfolio, BOOST, client portal, real interactions, with restrained 3D interface transitions. Show only features that actually exist.
**VO 08:** "Not another idea I keep to myself. … This time, I'm putting it into the world. … This is POWER."
→ **Full music dropout #2** before the end card.

**END CARD (2:10–2:20):**
`SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.` → `THIS ONE WILL.` → **POWER** (logo animation + sonic logo) → `Everything has a beginning. This is ours.` → `power-studio.vercel.app` → small: `CHAPTER 01`.

**Colour progression:** Act 1 B&W archival look → Act 2 faded warm → Act 3–4 natural cinematic → Act 6 dark/cool → Act 7 deep black, then real POWER brand colours (taken from the website) → end card minimal brand.

---

## 4. VOICEOVER — PLACEHOLDER SYSTEM UNTIL I RECORD

My real voice is the final narration. I haven't recorded it yet, so build with **temporary placeholder audio** and make swapping it in automatic.

### 4.1 Placeholder rules
- Generate temp narration for every VO line with any available TTS (ElevenLabs if connected, otherwise a local TTS). Use a calm, neutral male voice, about 140 wpm, with the pauses marked in the script.
- **Do not use an AI clone of my voice in any public version.** Placeholders are for timing only.
- Name files `VO_01_TEMP.wav` … `VO_08_TEMP.wav` in `production/voiceover/temp/`.
- Every render that uses temp VO gets a small corner burn-in `TEMP VO` and the filename suffix `_PREVIEW_TEMPVO`.

### 4.2 Automatic swap
- Keep `production/voiceover/vo-map.json`: line ID → text, scene, file path, measured duration, in/out offsets.
- Scene durations in Remotion are **calculated from vo-map.json**, not hardcoded.
- Script: `npm run vo:sync` scans `production/voiceover/final/` for `VO_XX_FINAL.wav`. If found, it replaces the temp file, measures the real duration with ffprobe, re-times the scenes, and logs what changed. If not found, it keeps the temp.
- Missing real lines stay listed in `MISSING_ASSETS.md`.

### 4.3 Folders
```
production/voiceover/
  temp/  raw/  selected/  processed/  final/  pickup-recordings/
  vo-map.json
  RECORDING_GUIDE.md
```

### 4.4 RECORDING_GUIDE.md (generate this for me, and keep it simple)
**Voice:** calm, personal, controlled, reflective. Not a motivational influencer. No shouting, no forced deep voice. The most emotional lines are the quietest.

| # | Line(s) | Scene | Delivery |
|---|---|---|---|
| 01 | "The world remembers the names…" | Act 1 | Thoughtful, slightly mysterious. Give each phrase its own weight. Build a little on "Before anyone believed." |
| 02 | "And then there's me…" | Act 2 | Conversational. 2s pause after "me". "One in a million" is humble, not arrogant. |
| 03 | "Tennis taught me…" | Act 3 | Steady, like explaining a truth you learned the hard way. |
| 04 | "Most of the work happens…" | Act 4 | Rhythmic, matter-of-fact. |
| 05 | "There were moments…" | Act 5 | Warm, then a slight drop on "I wasn't finished." |
| 06 | "I've started things…" | Act 6 | Like remembering something real. Don't rush. |
| 06f | "Maybe that was the biggest failure of all." | Act 6 | The most emotional line, and the quietest. No acting. |
| 07 | "But this time… I stopped waiting." | Act 7 | Almost a whisper, then a decision. Not a slogan. |
| 08 | "Not another idea… This is POWER." | Act 7 | Calm conviction. Don't shout the name. |

**Recording rules:** quiet room with soft furnishings, WAV 48 kHz / 24-bit, mic 15–20 cm away and slightly off-axis, peaks around −12 to −6 dBFS, no processing. Leave 2–3 s of silence before and after each take. 3 takes per line. Record 5 s of room tone. On iPhone, use an external mic and a lossless/WAV recording app.

**Post-processing (done by you):** light noise reduction, gentle EQ, compression, de-ess, volume automation, very light reverb only if it helps, loudness to target. Then three VO passes: **A** natural documentary, **B** cinematic, **C** minimal/intimate. Pick the strongest and explain why.

---

## 5. MY PERSONAL ARCHIVE — IMPORT, MAP, EDIT

### 5.1 Files and mapping
| File | Content | Folder | Scene |
|---|---|---|---|
| `IMG_4601.jpeg` | Childhood photo with another child | `assets/personal/childhood/` | Act 2 |
| `IMG_2667.jpeg` | Childhood, holding tennis certificates | `assets/personal/childhood/` | Act 2 |
| `IMG_4541.jpeg` | Alone on clay court | `assets/personal/tennis/` | Act 3 |
| `IMG_4532.jpeg` | Forehand action | `assets/personal/tennis/` | Act 3 |
| `IMG_6423.jpeg` | Treadmill training (get the original video if it is one) | `assets/personal/fitness/` | Act 4 |
| `411E0E2A-BA47-49A6-9896-C5FF7D6BE587.jpeg` | Gym with two friends | `assets/personal/friends/` | Act 4 |
| `DSC_6327.jpeg` | Receiving a plaque, Supa Koto event | `assets/personal/recognition/` | Act 5 |
| `present_mirror_redtie.jpg` | Present day: mirror selfie, white shirt, red tie | `assets/personal/present/` | Act 5 lead-in (blur/crop the phone case artwork) |
| `present_blackshirt_2026-07-18.jpg` | Present day: black shirt against a dark curtain, camera date stamp `18.07.2026 02:45` | `assets/personal/present/` | **Act 7: the first present-day face reveal** (Device D). Keep the date stamp, it's real and on-theme |
| `partner_elevator.jpg` | Me (black sweatshirt, cap) and my co-founder **Yussuf Tamer** (red t-shirt, taking the mirror selfie) in a steel elevator | `assets/personal/partner/` | **End card: "This is ours."** |

**Use only these 10 files.** Exclude `e4c2cc31-3fff-4647-b088-d6128a8abf45.jpeg` (the night clay-court portrait) and any moodboard or AI-generated reference image, even if they turn up in the workspace or an older brief/PDF.

If a file isn't in the project, **stop pretending**: list it in `MISSING_ASSETS.md`, put a labelled placeholder in its slot, and continue.

### 5.2 How to edit them (edit them for real, don't just place them)
- Keep originals untouched in `assets/personal/_originals/`. Work on copies.
- Per photo: best crop for 16:9 **and** 9:16, exposure/white balance/contrast correction, cinematic grade, subtle grain, controlled halation and vignette.
- Motion: Ken Burns push-ins/pull-outs, subtle 2.5D parallax (depth map + layer separation) only where it looks real. Never animate people into movements they didn't make.
- Per video: watch the whole clip, choose the strongest moments, cut dead time, stabilise, speed-ramp only with purpose, sync to music. Never just drop a full clip onto the timeline.
- Hold each photo long enough to be felt (usually 2–4 s).
- Generate a contact sheet of every asset (`production/contact-sheets/`).

### 5.3 Transitions to build
Childhood → certificate → clay texture · ball → circular wipe · court line → notebook line → editing timeline · treadmill rhythm → keyboard rhythm · plaque reflection → dark screen · unfinished project → particles → POWER logo.
They should be original and physically convincing. No generic template transitions.

---

## 6. VISUAL LANGUAGE

- **Camera feel:** 35mm grain, 50mm/85mm look, macro details, slow push-ins, the occasional whip pan, match cuts, handheld documentary energy for the real footage.
- **VFX (in service of the story only):** particles, gravity/magnetic attraction, shatter-and-rebuild, volumetric light, light trails, depth displacement, glass reflections, custom shaders.
- **Typography:** an editorial serif for story lines and a geometric sans for POWER/brand. Oversized type, lots of negative space, physical depth and motion. Typewriter reveal for the Device A cards. Minimal, well-designed captions.
- **POWER logo animation:** original and recognisable. Rebuilt from the particles of the unfinished project.

---

## 7. SOUND AND MUSIC

- **Music:** original (composed, not AI-generated) or properly licensed from a real music library. Builds through Act 3, gets intimate in Act 6, drops in Act 7.
- **At least 2 complete music dropouts** (Act 6 and before the end card).
- **Sound design:** projector motor, room tone, ball impacts, shoes on clay, treadmill, breathing, keyboard, clock tick, fan hum, heartbeat, the cursor click, sub bass, reverses, restrained impacts, real silence.
- **Sonic logo:** Device E.

---

## 8. RESEARCH THE WEBSITE FIRST

Before building Act 7, explore https://power-studio.vercel.app fully: brand colours, fonts, services (long-form, short-form, motion design, content strategy, production support, distribution, BOOST), portfolio, client portal, pricing, animations.
Record real screen captures with Playwright at 4K/60fps (scripted smooth scrolls and hovers). Show only what exists. Log the brand colours and fonts in `production/brand.json`.

---

## 9. COPYRIGHT, LICENSING AND COMMERCIAL DISTRIBUTION — MANDATORY GATE

This is a commercial campaign for public, multi-platform distribution and possibly paid ads.

### 9.1 Historical and third-party visuals
- Device A deliberately avoids archival footage. If any third-party photo or video is ever considered, verify the rights holder and the exact licence. Prefer licensed commercial, verified public-domain, or CC assets that allow commercial use. If it's unclear, don't use it.
- Never use film, documentary, TV or news clips without permission. Don't assume short clips are fair use. Don't assume YouTube footage is free.
- Founder photos only per Device A2 (owner-accepted risk, openly licensed stills, credited). No company logos or trade dress. No implied endorsement.
- If something can't be cleared, replace it with an original metaphor, an original animation, or a recreation that doesn't copy protected material.

### 9.2 My personal archive
- Record who **created** each photo or video. Being in a photo doesn't mean I own the copyright (for example, the event photographer at the Supa Koto ceremony).
- Record whether I own it or have permission.
- **Consent status (owner-confirmed, Nov 2026):** I've got the OK from **Yussuf Tamer** and from **Supa Koto** (covers the award photo `DSC_6327` and the event). I've also confirmed OKs for the other people in my photos. Mark these `consent_obtained = YES (owner-confirmed)` in the register and add a `proof_file` column where I can drop screenshots or messages later. Previously listed as needed: the two friends in the gym photo, and the other child in `IMG_4601` (a minor when the photo was taken, so consent from them or their guardian). Without consent, crop or blur them out of the public master and log it.
- Check every image for private info (documents, screens, addresses, plates, names on certificates) and blur if needed.

### 9.3 Music and sound
Licence must cover video sync, social distribution, paid ads, worldwide use, monetisation, and must stay valid if a subscription ends. No trending social audio unless the licence explicitly allows commercial use. The sonic logo is original.

### 9.4 Fonts, stock, plugins, templates, SFX, AI tools
Verify commercial and advertising rights and attribution requirements. Save licences, receipts and source URLs. Nothing with unclear provenance. Don't copy other brands' logos or campaigns.

### 9.5 Copyright register
`production/licensing/COPYRIGHT_REGISTER.csv` with columns:
`asset_filename, description, creator_or_rights_holder, source_url, license_type, license_doc_or_receipt, commercial_use, paid_ads, attribution_required, geographic_restrictions, expiry_or_renewal, consent_obtained, approval_status`
Licence documents go in `production/licensing/documents/`.

### 9.6 Clearance gate
Before any public release, audit every third-party asset, licence, trademark visible on screen, music right and personal-image permission. List every unresolved item in `production/licensing/CLEARANCE_REPORT.md`.

Two outputs:
1. **`_PREVIEW`**: private creative preview. Placeholders and temp VO allowed and labelled.
2. **`_CLEARED_MASTER`**: only produced when the register shows zero unresolved items.

**Never call anything cleared while a permission is missing.**

---

## 10. TECHNICAL PIPELINE

- First inspect the existing repo and the environment. Keep the website untouched.
- **Stack:** Remotion + React + TypeScript (timeline and scenes), FFmpeg/ffprobe (media analysis, proxies, encoding), Three.js via `@remotion/three` (3D recreations, particles, logo), GLSL shaders, Playwright (website capture). Use Blender only if it's clearly needed.
- Build modular scenes, reusable effects and transitions. Generate proxies for heavy media.
- **Scripts:** `npm run analyze` (media probe + contact sheets), `npm run vo:temp`, `npm run vo:sync`, `npm run preview`, `npm run render:master`, `npm run render:social`, `npm run clearance`.

```
POWER-LAUNCH/
  BRIEF.md  README.md  MISSING_ASSETS.md
  assets/
    places/                      # Device A original recreations
    personal/_originals/ childhood/ tennis/ fitness/ friends/ recognition/
             education/ german/ old-startups/ power-development/
    product/ website/ portfolio/ services/ boost/ client-portal/
    vfx/ music/ sfx/ typography/
  production/
    storyboard/ scripts/ contact-sheets/ asset-manifest/
    voiceover/ temp/ raw/ selected/ processed/ final/ pickup-recordings/
    licensing/ documents/
    brand.json
  src/ scenes/ animations/ components/ effects/ transitions/ audio/
  exports/ preview/ master/ vertical/ teasers/ social/
```

**Asset manifest** (`production/asset-manifest/manifest.csv`): filename, category, scene, photo/video, resolution, aspect, duration, crop notes, people shown, consent status.
Don't silently drop any asset. If one doesn't fit the main film, say why and propose where it goes (teaser, BTS, social).

---

## 11. DELIVERABLES

Re-edit each version. Don't just crop the master. Respect platform safe areas. Burned-in captions plus `.srt` files.

| Version | Spec |
|---|---|
| Main film | 2:15–2:20, 3840×2160, 16:9 |
| Vertical master | 1080×1920, re-framed and re-edited |
| 60 s founder cut | vertical + horizontal |
| 30 s cut | own hook |
| 15 s teaser | "The button I never clicked" |
| 10 s teaser | "The Places" cards → `CAIRO. 2026.` |
| 6 s logo reveal | click → particles → POWER + sonic logo |
| Product demo | real website features only |
| BTS cut | making the film |
| Ad-safe variant | Main film with `showFounders=false` (Places only), for paid ads/boosts only |

Plus: storyboard, final script, recording guide, vo-map, contact sheets, manifest, copyright register, clearance report, missing-assets checklist, render instructions, social calendar and captions.

**Alternative hooks (first 2 seconds), produce 3:**
1. `A GARAGE. LOS ALTOS. 1976.` on black.
2. Cursor hovering over "Publish". It doesn't click.
3. `SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.`

---

## 12. LAUNCH ROLLOUT (7 days)

| Day | Post |
|---|---|
| −7 | Cryptic teaser: one Places card, then `CAIRO. 2026.` |
| −4 | "The button I never clicked" teaser |
| −2 | Countdown: `CHAPTER 01` |
| 0 | Main film everywhere (platform-specific cuts) |
| +2 | Founder story / BTS |
| +4 | Product demo of the real POWER services |
| +7 | "Why I built POWER" (talking to camera, my real voice) |

Write platform-specific captions, thumbnails and descriptions for TikTok, Reels, IG feed, YouTube, Shorts, X, LinkedIn, Facebook and Reddit. No fake engagement, no fabricated testimonials.

---

## 13. REVIEW LOOP (don't stop at the first render)

1. Render `_PREVIEW_v1`. Watch the whole thing frame by frame (extract stills every 0.5 s and review them).
2. Check: VO sync and clarity, cut rhythm on impacts, transitions, colour consistency, typography, safe areas, captions, product accuracy, audio levels, export quality, licensing.
3. Write `production/REVIEW_v1.md`: weaknesses and fixes. Fix them. Render v2. Repeat until it holds up.
4. Final masters only after review **and** the clearance gate.

---

## 14. FOOTAGE I STILL NEED TO RECORD (put this in MISSING_ASSETS.md)

4K, 30fps normal / 60fps for slow motion. Imperfect, documentary-style is fine.

- **Present day (key for Device D):** standing alone looking into camera, then looking away. Sitting alone looking at old projects.
- **Tennis:** tying shoes, hand gripping the racket, shoes on clay, ball bounce, strings, a full serve, a missed shot, a good rally.
- **Training:** adjusting the treadmill, walking away after training.
- **Education:** writing notes, solving a problem, desk late at night, closing a book.
- **German:** writing vocabulary, reading or speaking German.
- **Old projects:** screen recordings scrolling through old projects, opening unfinished designs, browser tabs, **hovering over Publish/Deploy without clicking** (Device B), closing an abandoned project.
- **Building POWER:** hands typing, real development, editing, reviewing the site, looking at the finished site, **the click**.
- **Voiceover:** VO 01–08 (Section 4.4).
- **Consents:** gym friends, the other child in the childhood photo (or their guardian), the Supa Koto event photographer.

---

## 14B. STAND-INS UNTIL I RECORD — REAL FOOTAGE ONLY, NEVER AI

Don't leave grey placeholder boxes. Fill every missing shot with **real** material so the preview already looks like a finished film. Then swap each one for my own footage as I send it.

**Rule 1: no stand-in ever pretends to be me.** Stock people never play me. Stand-ins are only:
- **Non-identifiable details:** hands, objects, textures, places, with no faces.
- **Real screen recordings** that Claude Code captures itself.

**Where stand-ins come from (in this order):**
1. **Real screen recordings captured with Playwright** at 4K/60fps:
   - The live POWER website (Act 7).
   - Any of my other project folders or repos you can find on this machine. Run them locally and record them for the old-projects section.
   - The cursor hovering over a real "Publish"/"Deploy" button in one of my own projects (Device B).
   - If you find no old projects, ask me where they are. Meanwhile, use recordings of my real sites with the URL bar hidden.
2. **Free commercial stock video from Pexels** (pexels.com/videos). The Pexels licence allows commercial use and modification with no attribution required. Still check each clip for logos, brands and recognisable faces, and avoid any that have them.
   - Tennis: ball bounce on clay, racket strings close-up, shoes on clay, a ball hitting the net, a court line at night.
   - Training: treadmill belt close-up, sneakers on the belt.
   - Study: hands writing maths or physics, a notebook page turning, a desk lamp at night, hands typing on a keyboard.
   - German: a handwritten notebook (check any visible text isn't wrong or embarrassing).
3. **My real photos, used longer.** For example, a slower push on `IMG_4541` instead of a missing practice clip.

**Present-day face shots:** use my real photos (`present_blackshirt_2026-07-18`, `present_mirror_redtie`). Never stock faces.

**Voiceover:** a neutral TTS placeholder, as in Section 4. That's the only non-real element, and it's labelled `TEMP VO`.

**Tracking and swapping:**
- Every stand-in is logged in `MISSING_ASSETS.md` and `manifest.csv` as `STANDIN` (source URL + licence for stock).
- Name stand-in files `STANDIN_<scene>_<shot>.mp4`.
- Script: `npm run swap` scans `assets/personal/incoming/`. If I drop a file there named after the shot (e.g. `ACT3_serve.mov`), it replaces the matching stand-in, re-cuts that scene, and logs the change.

---

## 15. DEFINITION OF DONE

- [ ] `_PREVIEW` main film rendered with labelled placeholders and temp VO
- [ ] `vo:sync` works: dropping my WAVs in `final/` re-times and re-renders
- [ ] All cut-downs re-edited (not cropped)
- [ ] Register, manifest, clearance report and missing-assets list are complete and honest
- [ ] `_CLEARED_MASTER` produced only once clearance shows zero open items

**Take creative control. Make it feel expensive, honest and unforgettable. The story is mine, the footage is mine, and POWER is the next chapter.**

---

# APPENDIX A — FINAL SCRIPT (source of truth)
## Final Script (v1.0) · Main film · 16:9 · ~2:20

> Also save a copy of this appendix as `production/scripts/FINAL_SCRIPT.md`. This is the source of truth for picture, text, voiceover and sound. VO line IDs match `vo-map.json` and the Recording Guide.
> `[PH]` = placeholder until real footage arrives. No AI-generated visuals anywhere.

---

## OPENING — THE SLIT · 0:00–0:06
*All built in code. Famous founders first; I don't appear until Act 2.*

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 0:00 | Pure black → 2px vertical line of white light, centre | — | — | Silence → faint electrical hum |
| 0:01 | Line cracks into a thin sliver. **Founders strobe (2–4 frames each):** early B&W photos of Jobs, Gates, Zuckerberg, Musk | — | — | Reverse swell, a click per flash |
| 0:02.5 | Heartbeat → sliver **snaps to a 9:16 window**, founder flashes continue, slightly slower. Flare, chromatic edges, light leaks | — | — | Heartbeat 1 |
| 0:04 | Heartbeat → window **tilts in 3D**, camera **pushes through** as it expands to 16:9. Motion blur, lens warp, light burst | — | — | Heartbeat 2 → rising whoosh |
| 0:05.5 | Breakthrough into the B&W garage | — | — | **Sub-bass drop.** Projector motor starts |

## ACT 1 — THE PLACES · 0:06–0:24
*Black & white. 35mm grain. Projector flicker. Slow 3D camera dollies through original rooms, volumetric dust in the light.*

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 0:06 | Original 3D: empty garage, one lamp, dust in the light → **young Steve Jobs photo** fades in as a floating aged print in the lamp light | `A GARAGE. LOS ALTOS. 1976.` (3D typewriter) | **VO 01a:** "The world remembers the names." | Low room tone. Key-strike per letter |
| 0:09.5 | Original 3D: small office, terminal glow → **young Bill Gates photo** fades in | `AN OFFICE. ALBUQUERQUE. 1975.` | **VO 01b:** "The companies. The success." | Fan hum |
| 0:13 | Original 3D: dorm desk, laptop light → **young Mark Zuckerberg photo** fades in | `A DORM ROOM. CAMBRIDGE. 2004.` | **VO 01c:** "But every one of them started somewhere small." | Distant hallway ambience |
| 0:16.5 | Original 3D: vast empty warehouse → **early-SpaceX-era Elon Musk photo** fades in | `A WAREHOUSE. EL SEGUNDO. 2002.` | **VO 01d:** "Before the headlines. Before anyone believed." | Huge reverb space, metal creak |
| 0:20.5 | Quick 4-frame flash of all four prints side by side → black | `NONE OF THEM WERE FAMOUS YET.` | — | Projector runs out. Silence |
| 0:23 | Hard cut. Black. A 3D tennis ball drops into frame, bounces once, rolls off | `A BEDROOM. CAIRO. 2026.` | — | One clean key-strike. Then room tone of a real bedroom. |

---

## ACT 2 — BEFORE I KNEW WHERE I WAS GOING · 0:24–0:42 *(all later timecodes shift about +2s)*
*Colour returns: faded, warm. Soft halation. Photos shown as floating 3D prints in a dark volumetric void (2B.2), camera dollying between them. Face of present-day me never shown yet.*

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 0:22 | `IMG_4601` childhood photo — slow push-in (black bars cropped) | — | **VO 02a:** "And then there's me." *(2s pause)* | Soft piano note enters. Faint home ambience. |
| 0:27 | Hold on `IMG_4601` | — | **VO 02b:** "Just one in a million." | — |
| 0:30 | `IMG_2667` certificates — push toward the certificates | — | **VO 02c:** "Long before I knew what I wanted to build, there were moments that shaped me." | Paper rustle. |
| 0:37 | Transition: certificate paper texture → clay court texture | — | — | First distant tennis-ball bounce. |

---

## ACT 3 — THE COURT · 0:40–1:02
*Natural cinematic colour. Ball impacts = rhythm.*

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 0:40 | `IMG_4541` alone on clay, looking down — slow wide push | — | **VO 03a:** "Tennis taught me that progress isn't always visible." | Music falls away. Wind, distant traffic, shoes on clay. |
| 0:47 | Hold, drift right | — | **VO 03b:** "That you can work for years without knowing where it leads." | — |
| 0:53 | **CUT on impact:** `IMG_4532` forehand, ball frozen mid-air, micro push | — | — | Hard ball strike (synced to cut). Music starts building. |
| 0:55 | `[PH]` practice clips: grip, shoes on clay, serve, missed shot, rally — fast cuts on impacts | — | **VO 03c:** "And that losing a point doesn't mean the match is over." | Impacts every beat. |
| 1:00 | Ball → circular wipe | — | — | Whoosh into treadmill hum. |

---

## ACT 4 — THE WORK NOBODY SEES · 1:02–1:18

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 1:02 | `IMG_6423` treadmill — tight crop, slow push | — | **VO 04a:** "Most of the work happens when nobody's watching." | Treadmill motor, footsteps, breathing. |
| 1:07 | Match cut: footstep rhythm → `[PH]` keyboard typing | — | **VO 04b:** "Repetition. Early mornings. Late nights." | Footsteps become key-presses on the same beat. |
| 1:11 | `[PH]` maths/physics notes, German vocabulary, desk at night | — | **VO 04c:** "Learning things I couldn't do yet." | Pen scratch, page turn, clock tick. |
| 1:15 | `411E0E2A` gym with friends — brief warm hold *(only if consent; else cut)* | — | — | Music warms for 2 seconds. |

---

## ACT 5 — A MOMENT OF RECOGNITION · 1:18–1:28

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 1:16 | `present_mirror_redtie` as a floating print: slow push from the red tie up to the face. A brief 'growing up' beat (phone case artwork blurred) | — | — | Music warms, a single note |
| 1:18 | `DSC_6327` — start tight on the plaque, slow pull-out to full frame | — | **VO 05a:** "There were moments that told me the effort mattered." | Music lifts slightly. Faint applause texture, very low. |
| 1:24 | Push back into plaque reflection → reflection becomes a dark computer screen | — | **VO 05b:** "But I knew I wasn't finished." | Applause cuts. Computer fan. |

---

## ACT 6 — THE THINGS NOBODY SAW · 1:28–1:52
*Dark, cool, intimate. Slower cuts. Isolated sounds. Device B: the button I never clicked.*

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 1:28 | `[PH]` screen recording: scrolling old projects, old logos | — | **VO 06a:** "I've started things that didn't work." | Fan hum, scroll ticks. |
| 1:32 | `[PH]` unfinished design file. **Cursor hovers over "Publish"** → cut away | — | **VO 06b:** "Built things nobody ever saw." | Hover tick. Silence on the cut. |
| 1:36 | `[PH]` browser tabs of abandoned projects | — | **VO 06c:** "Some ideas never made it past the screen." | — |
| 1:40 | `[PH]` **Cursor hovers over "Deploy"** — longer → cut away | `SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.` (small, low third) | **VO 06d:** "Some never made it outside my head." | Clock tick louder. |
| 1:45 | `[PH]` closing an abandoned project window | — | **VO 06e:** "I was afraid people wouldn't understand them. So I never showed them." | Window close click. |
| 1:49 | **Black** | — | *(2s silence)* | **MUSIC DROPOUT #1.** Total silence. |
| 1:51 | Black | — | **VO 06f:** "Maybe that was the biggest failure of all." | — |

---

## ACT 7 — THE DECISION + POWER · 1:52–2:20

| Time | Picture | On-screen text | VO | Sound |
|---|---|---|---|---|
| 1:54 | Black | `BUT THIS TIME…` | **VO 07a:** "But this time…" | One heartbeat. |
| 1:57 | `[PH]` **Cursor over "Deploy" — third time. It clicks.** | — | **VO 07b:** "I stopped waiting." | **The click = sonic logo start.** |
| 1:59 | The 3D glass project windows **shatter** (shockwave ring from the click) → shards magnetically pull together → the 3D tennis ball rolls in as the "O" → POWER logo | — | — | Music drops in: powerful, controlled. Sub swell. |
| 2:01 | **First present-day face reveal:** `present_blackshirt_2026-07-18`. Slow push in, deep shadows, the orange date stamp `18.07.2026` glowing (a callback to the date cards in Act 1). Swap for filmed footage later if better | — | **VO 08a:** "Not another idea I keep to myself." | — |
| 2:04 | 3D type: *"From the first frame to the final post…"* → *"Content that commands attention."* | (site copy) | **VO 08b:** "This time, I'm putting it into the world." | Interface whooshes, restrained |
| 2:07 | **Before/After:** one real clip goes Raw → Light → Medium → Complex, a 3D wipe + speed ramp on each music hit | `SAME MOMENT. THREE LEVELS.` | — | Four hits, building |
| 2:11 | Six service panels fly past in depth | Long-form · Short-form · Motion · Strategy · Production · Distribution | — | Rhythmic ticks |
| 2:14 | Real spec work + Blender 3D pieces → BOOST → client portal UI, camera flying through layered panels | — | — | Music climbing |
| 2:17 | Logo hero frame | — | **VO 08c:** "This is POWER." | Music peaks then cuts. |
| 2:10 | Black | — | — | **MUSIC DROPOUT #2.** |
| 2:11 | Black | `SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.` | — | Silence. |
| 2:13 | Black | `THIS ONE WILL.` | — | Single low note. |
| 2:15 | POWER logo animation | **POWER** | — | **Sonic logo:** ball strike + click + sub → one tone. |
| 2:17 | Logo slides up. `partner_elevator` fades in as a floating print in the dark, steel reflections catching the light: **Malek & Yussuf** | `Everything has a beginning. This is ours.` |
| 2:19 | Hold on the print, slow push | `FOUNDED BY MALEK ESSMAT & YUSSUF TAMER` (small, editorial serif) | — | Low tone sustains | — | Tone decays. |
| 2:19 | Under logo | `power-studio.vercel.app` · small `CHAPTER 01` | — | Silence. |
| 2:21 | Whole frame **collapses back into the vertical slit of light** (bookend). **My moments strobe inside it:** forehand, certificate, treadmill, plaque, Deploy click. The line fades out | — | — | A click per flash → reverse hum → silence. End. |

---

# VOICEOVER — READING SCRIPT (for recording)

*Calm. Personal. Controlled. Like you're remembering, not advertising. Quietest = most emotional. Record each block 3×, 2–3 s silence before/after.*

**VO 01 — The places** *(thoughtful, slightly mysterious)*
> The world remembers the names. … The companies. … The success. … But every one of them started somewhere small. … Before the headlines. Before anyone believed.

**VO 02 — Me** *(conversational, humble)*
> And then there's me. *(2s)* … Just one in a million. … Long before I knew what I wanted to build, there were moments that shaped me.

**VO 03 — Tennis** *(steady, a truth learned the hard way)*
> Tennis taught me that progress isn't always visible. … That you can work for years without knowing where it leads. … And that losing a point doesn't mean the match is over.

**VO 04 — The work** *(rhythmic, matter-of-fact)*
> Most of the work happens when nobody's watching. … Repetition. Early mornings. Late nights. … Learning things I couldn't do yet.

**VO 05 — Recognition** *(warm, then drop)*
> There were moments that told me the effort mattered. … But I knew I wasn't finished.

**VO 06 — Nobody saw** *(remembering something real — don't rush)*
> I've started things that didn't work. … Built things nobody ever saw. … Some ideas never made it past the screen. … Some never made it outside my head. … I was afraid people wouldn't understand them. … So I never showed them.

**VO 06f — The line** *(quietest in the film, no acting — record 5 takes)*
> Maybe that was the biggest failure of all.

**VO 07 — Decision** *(near whisper → a decision, not a slogan)*
> But this time… *(pause)* … I stopped waiting.

**VO 08 — POWER** *(calm conviction, don't shout the name)*
> Not another idea I keep to myself. … This time, I'm putting it into the world. … This is POWER.

`…` = short breath pause · ~190 words · ~1:30 of speech inside a 2:20 film.

---

## On-screen text (complete list)
1. A GARAGE. LOS ALTOS. 1976.
2. AN OFFICE. ALBUQUERQUE. 1975.
3. A DORM ROOM. CAMBRIDGE. 2004.
4. A WAREHOUSE. EL SEGUNDO. 2002.
5. NONE OF THEM WERE FAMOUS YET.
6. A BEDROOM. CAIRO. 2026.
7. SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD. *(Act 6, small)*
8. BUT THIS TIME…
9. SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.
10. THIS ONE WILL.
11. POWER
12. Everything has a beginning. This is ours.
12b. FOUNDED BY MALEK ESSMAT & YUSSUF TAMER
13. power-studio.vercel.app · CHAPTER 01

*Places 1–4: verify each place/year against reliable sources before final; log sources in the copyright register. Small names (STEVE JOBS, BILL GATES, MARK ZUCKERBERG, ELON MUSK) under each place line. End card adds: `Not affiliated with or endorsed by any person or company shown.` + photo credits.*
