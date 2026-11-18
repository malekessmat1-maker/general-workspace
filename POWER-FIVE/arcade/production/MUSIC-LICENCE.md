# Music: POWER-ARCADE "SURVIVE THE SCROLL"

## v2 (POWER-ARCADE-16x9-v2.mp4): two tracks, so the losing level does not sit on the win music

| Section | Track | Source URL | Licence |
|---|---|---|---|
| 0.00-11.41 s (attract + level 1, silenced at every death) | "8bit Dungeon Boss", Kevin MacLeod | https://incompetech.com/music/royalty-free/mp3-royaltyfree/8bit%20Dungeon%20Boss.mp3 | Creative Commons Attribution 4.0 (CC BY 4.0) |
| 11.41 s-end (from "PLAYER 2 HAS JOINED") | "Itty Bitty 8 Bit", Kevin MacLeod | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Itty%20Bitty%208%20Bit.mp3 | Creative Commons Attribution 4.0 (CC BY 4.0) |

Attribution lines (exact):

"8bit Dungeon Boss" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/

"Itty Bitty 8 Bit" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/

Edits: "8bit Dungeon Boss" from its first beat (178.7 BPM, beat 0.3357 s = the level-1 picture grid), lower under the attract screen, cut to silence at each death and resumed on the grid at each retry; "Itty Bitty 8 Bit" from its first beat (145.3 BPM, beat 0.4128 s = the picture grid from 11.41 s), band-passed after the cabinet pull-back, faded over the last second.
Keys detected with src/key.py (chroma, Krumhansl profiles): "8bit Dungeon Boss" about B minor (weak estimate), "Itty Bitty 8 Bit" D major (clear). The blips are slices of the recorded glass ring (strongest partial 497.6 Hz) pitched to B-minor notes in level 1 and D-major chord tones afterwards.

## v1 (POWER-ARCADE-16x9.mp4)

| Track | Source URL | Licence |
|---|---|---|
| "Itty Bitty 8 Bit", Kevin MacLeod | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Itty%20Bitty%208%20Bit.mp3 (catalogue: https://incompetech.com/music/royalty-free/music.html) | Creative Commons Attribution 4.0 (CC BY 4.0) |

Attribution line (exact, to be published with the film):

"Itty Bitty 8 Bit" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/

Edit: used from the track's first beat (0.267 s) for 35.5 s; 145.3 BPM, beat 0.4128 s; every picture event sits on that beat grid (power-ups every 4 beats). Level dips on each GAME OVER, low-pass under "CONTINUE?", fade under the last 0.9 s. No other changes.

Game sound effects: built only by processing the recorded library in POWER-MEANING/production/sfx-gen (glass_ring, mouse_click, stamp, impact_punch, impact_deep, tv_off, power_down, whoosh_fast, braam, camera_shutter, dust_gust): trimmed, pitched, sample-rate-decimated and bit-crushed (src/mix.py). No oscillators or noise generators were used; the square-wave fallback the brief permitted was not needed.

Font: Press Start 2P (The Press Start 2P Project Authors, SIL Open Font License 1.1), from Google Fonts.
