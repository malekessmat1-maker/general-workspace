# POWER-EXPLAIN "This video is unedited.": music licence

## v5 (POWER-EXPLAIN-16x9-v5.mp4, "THE P", made in Blender)

| Use in film | Track | Source URL | Licence |
|---|---|---|---|
| Whole film. 85.0 BPM (fitted on spectral-flux onsets, beat 0 of the file at 0.026 s); the film's beat grid is 0.267 + 0.70584 j s. Four segments joined bar line to bar line with 15 ms crossfades, no time-stretch or pitch change: film 0.000-22.854 s = track 0.464 s on (its opening hit, 0.731 s, lands with the mark at 0.267 s); film 22.854-31.324 s = track 48.733 s on (its bigger section); film 31.324-36.970 s = track 93.91 s on (its own fade to silence, so its drop at 96.737 s lands on "edit" at 34.147 s, just after DIE shatters); film 36.970 s-end = track 105.21 s on, so its last hit (108.03 s) lands at 39.79 s under the end card and rings out, faded over the last 1.2 s. Low-pass sweep and dip under "because our mission is simple."; ducked under the voice. | "Epic Trailer Cinematic" by AudioDollar, from the album "Cinematic Music" | https://freemusicarchive.org/music/audiodollar/cinematic-music-1/epic-trailer-cinematic/ (file: https://freemusicarchive.org/track/epic-trailer-cinematic/stream/) | Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/, as linked on the track page ("licensed under a Attribution 4.0 International License"), checked 2026-11-26 |

Attribution line:

"Epic Trailer Cinematic" by AudioDollar (freemusicarchive.org/music/audiodollar), licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Edited (cut, filtered, levels).

Not used anywhere else in this series (checked against every MUSIC-LICENCE.md in the repo and the lists in COMMON.md), a new artist for the series, not Kevin MacLeod. Chosen for a hybrid-trailer shape: a hit on its first beat, a bigger second section, and a real fade to silence before a drop (93.9-96.7 s).
Other candidates downloaded and rejected (not committed): "Epic Vista" by John Bartmann (CC0; clean drop, but the artist was already used for "pick"), "Post-Apocalyptic Hybrid Trailer" by Tommaso Motteran (CC BY 4.0; horror, too quiet), "Cinematic Trailer" by Music for Creators (CC BY 4.0; no dynamics), Komiku "Action Epic" (CC0), Soularflair "BOUNDLESS" (CC BY 4.0), three Alex Morgan trailer tracks (CC BY 4.0; same artist as v2-v4). ArcSound's many "hybrid trailer" tracks show no Creative Commons licence on FMA, so they were skipped; Lite Saturation (CC BY-ND), Yeah Music, Scott Holmes, Orchestraman (CC BY-NC) and BoDleasons (CC BY-NC-ND) are excluded by licence.
Vocals: none expected for a trailer cue; not separately checked by speech recognition this time.

Voice: the client's own recording, cleaned and edited exactly as for v3/v4 (src/v3/voice.py, production/v3_voice_edit.json); no voice was generated.

## v4 (POWER-EXPLAIN-16x9-v4.mp4, "more fire")

Same track, licence and attribution line: "Trap Beat Banger With Rolling Hi-Hats" by Alex Morgan (freemusicarchive.org/music/alex-morgan), licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Edited (cut, filtered, levels).

Edit in v4 (src/v4/shots.py, src/v4/mix.py): frame 1 = track bar 56 (its full return) with a sub-drop and impact; low-pass sweep under "because our mission is simple."; under "No good idea should ever" the track is thin (320 Hz low-pass, -7 dB) under a recorded riser, with a breath of silence; the DROP is a bar-line splice to track bar 32 on "die" (33.52 s, on the same beat grid); a bar-line splice to track bar 79 at 38.48 s so the track's own ending hits at 41.79 s under the end card. Ducked under the voice; music + SFX measured (K-weighted, 400 ms windows while he speaks) at least 12.8 dB under the voice. No time-stretch or pitch change.

## v3 (POWER-EXPLAIN-16x9-v3.mp4, founder voice)

Same track, licence and attribution line as v2 below: "Trap Beat Banger With Rolling Hi-Hats" by Alex Morgan (freemusicarchive.org/music/alex-morgan), licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Edited (cut, filtered, levels).

Edit in v3 (src/v3/shots.py, src/v3/mix.py): frame 1 = the track's bar 56 (92.68 s, its full return after the long break), so the music drops with the mark slam on the first word; it runs on to 32.23 s; a low-pass sweep (3 kHz to 320 Hz, -3 dB) over "because our mission is simple."; at "No good idea" (32.23 s) a bar-line splice to track bar 32 (the drop after its breakdown); at 37.61 s a bar-line splice to track bar 79 so the track's own ending (bar 81) lands at 40.92 s under the end card and rings out (1.2 s fade at the very end). Ducked under the voice (attack 40 ms, release 300 ms; K-weighted the voice sits about 16 dB over the music while speaking), free in the gaps and after the last word. No time-stretch or pitch change.

Voice: the client's own recording (production/vo/founder_raw.wav, not in git), cleaned in src/v3/voice.py; no voice was generated.

## v2 (POWER-EXPLAIN-16x9-v2.mp4)

| Use in film | Track | Source URL | Licence |
|---|---|---|---|
| Cold open 0.00-1.66 s: one bar of the track's full return after its long break (track bar 56, 92.68 s) at full power, then a tape stop (playback rate ramped to zero over 0.42 s, so it pitches down and dies). From 3.31 s (the music clip is dropped onto the draft's timeline): the track from its first bar, band-limited at first and opened up in four steps (3.31, 9.93, 16.97, 21.10 s), full from 24.83 s. One splice, bar line to bar line, at 48.00 s (track bar 27 to track bar 30), so the track's own two-bar breakdown sits under the end of the mission and its drop (track bar 32) lands on the end card at 51.31 s; faded over the last 1.6 s. 145.00 BPM, beats at 0.413793 k - 0.007 s; every cut sits on this grid. No time-stretch or pitch change except the deliberate tape stop. | "Trap Beat Banger With Rolling Hi-Hats" by Alex Morgan, from the album "Trap & Hip-Hop Beats" | https://freemusicarchive.org/music/alex-morgan/trap-hip-hop-beats/trap-beat-banger-with-rolling-hi-hats/ (file: https://freemusicarchive.org/track/trap-beat-banger-with-rolling-hi-hats/stream/) | Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/, as linked on the track page, checked 2026-11-21 |

Attribution line:

"Trap Beat Banger With Rolling Hi-Hats" by Alex Morgan (freemusicarchive.org/music/alex-morgan), licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Edited (cut, filtered, levels, tape-stop effect).

Not used anywhere else in this series (checked against every MUSIC-LICENCE.md in the repo and the lists in COMMON.md; POWER-GLOWUP only *considered* a different Alex Morgan track, "Phonk Drift Racing Montage"), not Kevin MacLeod, not Ketsa.
Vocal check: faster-whisper (base.en) with VAD over the first 100 s found no speech; without VAD over the whole track it returned only one line with no_speech probability 0.88 (a known hallucination on music). No vocals expected or found.
Grid: tempo fitted from hi-hat onsets in six windows across the track (144.98-145.00 BPM); hats and snare (beat 3 of each bar) confirm beat 0 at -0.007 s. Structure by per-bar band energy: 8-bar phrases, two-bar breakdowns at bars 14-15 and 30-31, a long break at bars 49-55, the full return at bar 56.
Other candidates downloaded and rejected: Eaters "Don't Stop the Beat" (120 BPM, sparse first 8 bars), Alex Morgan "Trap Beat Instrumental for Short Edits" (whisper heard a spoken line), "Dark Trap Atmosphere for Drill Edits" (many drop-outs), and others; not committed.

New sound in v2 (same recorded libraries, nothing synthesised): tape_rewind (sfx-gen, 0.3-1.3 s sped up 1.6x) under the rewind, stamp pitched down as the tape clunks to a stop, impact_punch and impact_deep on frame 1 and on the hard stop, whoosh_fast swishes on the cold-open cuts.

## v1 (POWER-EXPLAIN-16x9.mp4)

| Use in film | Track | Source URL | Licence |
|---|---|---|---|
| 5.00 s to the end. Film time t plays track time t + 1.05 s (track 6.05 s to 54.05 s), so the track's beats (0.05 + 0.5k s) fall on every whole and half film second and its bar lines on odd film seconds: it enters on a bar line at 5.0 s, its drums arrive at 7.0 s, its lighter break sits under services 05 and 06 (31.0 to 39.0 s) and its heavier section starts on "Send it raw." (39.0 s). At the end card (53.0 s) one splice, bar line to bar line, to the track's own outro (152.05 s, where its drums drop out), faded over the last 2 s. Band-limited copies of itself (high-pass and low-pass in four steps) make it arrive thin and open up as the film edits itself; full from service 04 (26.0 s). No time-stretch, no pitch change. | "Ten out of Ten" by Ketsa, from the album "CC BY: FREE TO USE FOR ANYTHING" | https://freemusicarchive.org/music/Ketsa/cc-by-free-to-use-for-anything/ten-out-of-ten/ (file: https://freemusicarchive.org/track/ten-out-of-ten/stream/) | Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/, as linked on the track page, checked 2026-11-21 |

Attribution line:

"Ten out of Ten" by Ketsa (freemusicarchive.org/music/Ketsa), licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Edited (cut, filtered, levels).

Not one of the tracks already used in this series (checked against every MUSIC-LICENCE.md in POWER-FIVE and the lists in COMMON.md), and not Kevin MacLeod.
Tempo and grid measured from the file (src: onset analysis): 120.00 BPM, kick onsets at 0.05 + 0.5k s. A speech-recognition pass (faster-whisper) found no vocals in the first 100 s.
Other candidates downloaded for comparison and not used (Ketsa: Priorities, Vision 2, Life is Great, Turning Up and others) stayed in /dev/shm and are not committed.

Sound effects: only the recorded libraries POWER-FIVE/sfx2 (mouse_clicks, keyboard_typing_long, notification_chime, message_send, card_flip, touchscreen_typing, phone_vibrate_wood, success_sting, gameshow_ding, clock_tick, upload_whoosh, night_room) and POWER-MEANING/production/sfx-gen (mouse_click, camera_shutter, whoosh_fast, whoosh_heavy, impact_punch, impact_deep, stamp, marker_strike_write, glass_ring, room_tone): trimmed, layered, pitched by resampling, reversed, filtered. Room tone is overlap-added grains of room_tone and night_room. No oscillators or noise generators. Portfolio clips play without their own audio (robert-raw/-edit and luke-raw/-edit have no audio track).
