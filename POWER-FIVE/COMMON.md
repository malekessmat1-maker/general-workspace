# POWER-FIVE: shared rules for five new launch films

Client: POWER, a content production studio (powerstudios.online, contact@powerstudios.online). Services, from its site: long-form editing, short-form editing, motion design and Blender 3D, content strategy, content production support (ideas and scripts), distribution. Site promises that may be quoted: "First edit in 24 hours", "Unlimited revisions". Tagline: "Content that commands attention." POWER does NOT offer thumbnail design.

Audience: creators, streamers and brands who already make content and are stuck.

The client has rejected slow, explanatory, dark "cinematic" films as boring. Each film here is one sharp, original idea with its own visual world, fast and confident, readable with the sound off, and it ends by sending the viewer to powerstudios.online.

## Deliverable (per film)
- 16:9 only, 1920x1080, 30 fps, H.264 + AAC, 25-40 s, under 25 MB.
- Final at `POWER-FIVE/<film>/exports/<NAME>-16x9.mp4`, also copied to `POWER-FIVE/exports/`.

## Hard rules
- No voice-over and no TTS of any kind (the client's voice credits are exhausted; no other voice is acceptable). On-screen text, picture, music and sound carry everything. The only speech allowed is the original audio of POWER's own portfolio clips, used briefly and deliberately.
- Never call any generate tool (ElevenLabs, Higgsfield, etc.). Nothing is sent to external services beyond downloading public assets.
- No statistics, percentages, prices or result claims. Joke numbers inside an obviously fictional prop are fine only if they cannot be read as a claim about POWER or a client. No client names; the portfolio talking heads are spec edits of public interviews: never name or caption the speakers (level-complex has a speaker name burned into its top-left corner: crop or blur it on every frame). No third-party brand logos or platform branding (generic UI only). No thumbnails as a service. No em dashes in on-screen text. Nothing religious, political or gory.
- Type: Montserrat (`POWER-LAUNCH-FILM/assets/typography/montserrat/`) unless the film's world demands a specific face you can load from Google Fonts (OFL). Brand colours: near-black #0B0B0D, red #E31737, yellow highlight #FFD400, white.
- Readable on a phone: body text at least ~44 px at 1080p; every line on screen long enough to read (rule of thumb 0.3 s per word, minimum 0.8 s).
- Pace: nothing static beyond ~1 s unless it is a deliberate held beat; cuts and hits on the music's beat grid.
- Ending (every film): the POWER mark, "powerstudios.online" large, and a clear nudge to go there, styled in the film's own world. Hold ~1.5 s.

## Assets on disk (repo /home/user/general-workspace)
- POWER's own work, 720p: `POWER-LAUNCH-FILM/assets/portfolio/` (iman-raw, iman-edit, iman-luxury, iman-luxury-full [audio], level-medium, level-medium-full [audio], level-complex, level-complex-full [audio], luke-raw, luke-edit [vertical], robert-raw, robert-edit, btb-ep2, btb-ep2-full [audio], stream-bg [vertical]). Raw/edit pairs: iman-raw→iman-edit/iman-luxury/level-complex, robert-raw→robert-edit, luke-raw→luke-edit.
- POWER mark: SVGs in `POWER-LOGOS/`, PNGs incl. liquid glass in `POWER-LAUNCH-FILM/exports/logos/`. P-mark path (viewBox 0 0 100 100, even-odd): `M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z`, red dot (82,82) r9.
- Recorded-style sound effects (realistic; the only allowed SFX source besides sounds you derive from them by trimming, layering, pitching, reversing, filtering): `POWER-MEANING/production/sfx-gen/*.mp3` (impact_deep, impact_punch, braam, riser_short, riser_long, whoosh_fast, whoosh_heavy, tape_rewind, tv_off, mouse_click, keyboard_typing, stamp, marker_strike_write, heartbeat, camera_shutter, dust_gust, power_down, subway_ambience, phone_swipe, channel_surfing, glass_ring, room_tone, gasp, liquid_splash, car_drift). Quirks: the event is often late in the file (mouse_click at 1.61 s, stamp at 2.17 s, camera_shutter at 0.85 s): trim to the true onset; keyboard_typing is 0.52 s (loop with variation); phone_swipe has no swipe; whoosh_fast is short low bursts; riser_long peaks at 1.54 s. No oscillator/noise-generator sound effects: the client rejected synthetic SFX. Exception: a film whose world IS synthetic sound (the arcade film) may use chip-style sounds as part of its music track's world, see its brief.
- Music: source a real track that fits the film under CC0 or CC BY (no NC, no ND, nothing unclear) from freemusicarchive.org, incompetech.com (Kevin MacLeod, CC BY 4.0), ccmixter.org or archive.org (pixabay and chosic are blocked). Detect its beat grid and cut to it. Record source URL, licence and the exact attribution line in `POWER-FIVE/<film>/production/MUSIC-LICENCE.md`. Do not reuse "Memory Cache Reset" by Aldous Ichnite (already used twice); each film gets its own track.
- Mix: -14 LUFS integrated, true peak <= -1 dBTP. You cannot listen: say so, report measurements.

## Pipeline
- Frame-by-frame HTML/canvas (and Three.js where useful) rendered with Playwright Chromium, muxed with ffmpeg, mixed in Python. Working examples: `POWER-GLOWUP/src/`, `POWER-SIX/src/` (render.py with retries; render.sh shows the pip install of playwright and `PW_CHROMIUM`/executable path for the preinstalled browser under /opt/pw-browsers: do not run `playwright install`).
- This machine has 4 CPUs and other films are rendering at the same time: use at most 2 render workers.
- The container can restart without warning and wipe /dev/shm: keep every script in `POWER-FIVE/<film>/src/` with a `render.sh` that rebuilds from disk; frames in `/dev/shm/five-<film>/`; copy the final to exports the moment it is muxed; commit as you go.
- Git: branch `claude/adoring-cori-3qlk2j`, push with `git push -q origin claude/adoring-cori-3qlk2j`. Never commit media (.gitignore covers POWER-FIVE exports/assets/audio/progress; check). Stage only your own film's folder (`git add POWER-FIVE/<film>`), other agents are committing in parallel; on a push rejection, `git pull --rebase -q origin claude/adoring-cori-3qlk2j` and push again. Commit messages end with exactly:
```
Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V71okJAa8U94nbUDATETtK
```

## Verify before reporting
A 1 fps contact sheet and a 5 fps sheet of the busiest 6 s, both actually looked at (fix what reads badly: clipped or overlapping text, type too small, dull frames); ebur128 loudness and true peak; freezedetect/blackdetect; duration and size. Save 6-8 proof stills to `POWER-FIVE/<film>/production/progress/`.

## Report (prose)
Final path, duration, size; the timeline as built; music track with source, licence and exact attribution line; measured QC; what is weak, plainly.

## Addendum for the second set of five (board, captions, algo, blueprint, ransom)
- Music already used and NOT to be reused: "Memory Cache Reset" (Aldous Ichnite); Kevin MacLeod's "Sneaky Snitch", "Wallpaper", "Itty Bitty 8 Bit", "8bit Dungeon Boss", "Funkorama", "Voltaic", "Unseen Horrors", "Gymnopedie No. 1", "Lobby Time". Prefer variety of artists/sources where a good CC BY/CC0 track exists (freemusicarchive.org, ccmixter.org, archive.org netlabels as well as incompetech).
- Third-party marks in POWER's own footage: the iman clips show an "IAG MEDIA" backdrop sign in their side-angle shots, and level-complex has a speaker name burned into its top-left corner. Crop so neither is ever in frame (prefer a tighter crop to a blur patch). Check your stills for them.
- Lessons from the first set: any flash or insert meant to be understood needs at least ~0.8 s; reading time is 0.3 s per word with a 1 s minimum; small labels must still be >= 44 px at 1080p or be purely decorative; avoid flat white frames longer than 1 frame; the last card must show "powerstudios.online" large and hold >= 2 s; say plainly in the report what you could not verify by ear.
- These five are made at the client's request to "use your max potential": spend the effort on finish (lighting, texture, motion, timing, wit) rather than on length. 30-40 s each.

## Addendum for the third set of five (pick, texts, day24, sunday, unbox)
- Goal of this set, in the client's words: "so attracting... people attracted and really want to purchase our service". Each film must make a creator or brand WANT the service: show the outcome and the relief concretely, make the offer feel easy ("Send it raw. Get it back finished.", "First edit in 24 hours", "Unlimited revisions"), and end on a clear action: go to powerstudios.online. Trend-native formats, executed at a premium level.
- Voice: `day24` and `sunday` have a recorded voice-over in the client's own cloned voice at `POWER-FIVE/<film>/production/vo/VO.mp3` (final; do not alter words; you may re-space pauses between sentences). For those two films the "no voice-over" rule does not apply; get word timings with faster-whisper (`mkdir -p /dev/shm/py && TMPDIR=/dev/shm pip install -q --no-cache-dir --target /dev/shm/py faster-whisper`; run with `PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf` from /tmp; decode audio via ffmpeg to float32 numpy), subtitle the VO (never before the spoken word), and keep the voice >= 10 dB over music while speaking. The other three films have no voice.
- Never call any generate tool; the client's credits are nearly gone.
- Music already used, do not reuse: everything listed in the earlier addendum plus Kevin MacLeod's "Spy Glass", "Rollin at 5", "Fast Talkin", "EDM Detection Mode", "Plucky Daisy". Make a real effort to use artists other than Kevin MacLeod this time (freemusicarchive.org CC BY / CC0 search, ccmixter.org, archive.org netlabels); check each licence page; no NC/ND.
- Up to five films may be rendering at once on 4 CPUs: use at most 2 render workers and keep heavy 3D economical.
- Known issue to avoid: POWER's edits contain white flash transitions; when a clip plays on a surface (screen, card, slab), choose in/out points so a flash frame is never the frame the viewer dwells on.

## Addendum for `mission` (open-world game homage)
- Same rules as the third set (no voice, no generate tools, music not previously used, max 2 render workers because five other films are rendering).
- This film is a homage to the open-world crime game GENRE, made on the day a famous one launches. It must contain NO third-party assets or marks: no game footage, screenshots, logos, title treatments, typefaces associated with a specific game, character likenesses, map shapes, radio-station or in-game brand names, and it must not use any game's name in on-screen text. Everything is original: our own city, our own HUD, our own type. Genre conventions that nobody owns are fine: a minimap, mission text, a star meter, a slow-motion desaturated fail screen, illustrated loading cards with a sunset-and-palms coastal look.
