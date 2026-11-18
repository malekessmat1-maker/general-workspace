# Music: POWER-DESKTOP "final_FINAL_v7"

## v2 (POWER-DESKTOP-16x9-v2.mp4)

Same two CC BY 4.0 tracks and the same attribution lines as v1 below ("Sneaky Snitch" and "Wallpaper", Kevin MacLeod, incompetech.com), now edited as one score:
- Key check (arcade/src/key.py, chroma + Krumhansl profiles, first 60 s): "Sneaky Snitch" tonic D (D major 0.72 / D minor 0.67), "Wallpaper" G major (0.77). D is the dominant of G, so the chaos sits on the dominant and the fix lands on the tonic.
- "Sneaky Snitch" (87.0 BPM) is used for its first 18 beats, each beat time-stretched a little more than the last (1.00x to 1.60x, pitch unchanged, ffmpeg atempo per beat) and 3 dB louder by the end; it is cut dead at 10.21 s by the crash dialog. Picture events sit on that accelerating grid (production/cues2.json, "CB").
- 10.21-13.57 s: no music (crash dialog, search bar, the push through it).
- "Wallpaper" (93.0 BPM, beat 0.645 s) from its first beat at 13.57 s; picture events on its grid; faded under the end card.
- Tonal effects are slices of the recorded glass ring pitched to notes of D (chaos notifications, falling) and G major (the fix; the four pipeline ticks climb G-B-D-G).

## v1 (POWER-DESKTOP-16x9.mp4)

Two tracks by the same composer, cut on the film's stop (the chaos ends on a hard cut at 8.97 s; the second track enters on its first beat at 11.00 s).

| Section | Track | Source URL | Licence |
|---|---|---|---|
| 0.00-8.97 s (the chaos) | "Sneaky Snitch", Kevin MacLeod | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Sneaky%20Snitch.mp3 (catalogue: https://incompetech.com/music/royalty-free/music.html) | Creative Commons Attribution 4.0 (CC BY 4.0) |
| 11.00 s-end (the fix) | "Wallpaper", Kevin MacLeod | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Wallpaper.mp3 | Creative Commons Attribution 4.0 (CC BY 4.0) |

Attribution lines (exact, to be published with the film):

"Sneaky Snitch" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/

"Wallpaper" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/

Edits: "Sneaky Snitch" used from 0.00 s for 8.97 s (87 BPM, beat 0.690 s, picture events on beats and half beats); "Wallpaper" used from 0.00 s (93 BPM, beat 0.645 s, picture events on the beat grid from 11.00 s), faded under the end card. Level changes and fades only.

Sound effects: only the recorded-style library in POWER-MEANING/production/sfx-gen, trimmed to onset, pitched, filtered or reversed (src/mix.py). No synthesized sound.
