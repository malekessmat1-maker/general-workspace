# v3.1 sound: placement report

G = generated recorded-style library (production/sfx-gen/, ElevenLabs sound effects), P = the client's own pack (WAV (ready)). Nothing is made with an oscillator or a noise generator. Processing: trim to the true onset, fade, layer, pitch by resampling, granular stretch, reverse, filters, convolution reverb.

The pack planner (engine/plan_and_render.py) is not used for this mix: it forbids layers, processing and overlaps, fixes one gain per category and only knows the 16 pack sounds. Kept from its rules: every sound sits on a verified picture keyframe and never before it, no variant repeats back to back, and speech is never masked (effects ride 2.5 dB down under speech, the wall babble 10 dB, the score 9 dB, and every section keeps the voice at least 10 dB over everything else while speaking).

Placed sounds: 16:9 = 71, 9:16 = 71 (they differ only at the skip: mouse click in 16:9, a swipe in 9:16). Start = first video frame at or after the picture event; peak = level of the sound before the master (dBFS).

| start (s) | picture event (s) | formats | what happens on screen | source and processing | length (s) | peak (dBFS) |
|---:|---:|---|---|---|---:|---:|
| 0.300 | 0.267 | both | decoy: gold erupts around the bottle | G liquid_splash | 0.78 | -11.9 |
| 0.800 | 0.800 | both | decoy: flash cut | G whoosh_fast (burst 1) | 0.09 | -15.6 |
| 1.167 | 1.140 | both | decoy: the car drifts through spray | G car_drift (soft-limited, low-pass 9 kHz), trimmed to the 0.82 s shot | 0.82 | -14.8 |
| 1.967 | 1.960 | both | decoy: flash cut | G whoosh_fast (burst 3) | 0.08 | -15.0 |
| 2.467 | 2.440 | both | decoy: back to the bottle in the splash | G liquid_splash (-3 st) | 0.93 | -13.8 |
| 2.767 | 2.760 | 9:16 | idea 1 (9:16): the thumb swipes the ad off the frame | G dust_gust 0.30-0.62 s as a swipe (high-pass 500 Hz), ending on the black. G phone_swipe was not usable (see notes) | 0.25 | -9.5 |
| 2.933 | 2.933 | 16:9 | idea 1: the cursor presses Skip ad | G mouse_click (button down) + P click_01 | 0.08 | -7.6 |
| 2.933 | 2.933 | 16:9 | idea 1: the ad dies | G tv_off (+12 st), cut off at the black | 0.08 | -10.6 |
| 2.933 | 2.930 | 9:16 | idea 1 (9:16): the ad dies | G tv_off (+12 st), cut off at the black | 0.09 | -9.3 |
| 4.833 | 4.801 | both | mirror: inside the subway carriage | G subway_ambience, trimmed to the shot | 0.0 | -20.3 |
| 4.833 | 4.801 | both | mirror: whip into the wall of ads | G whoosh_heavy + G dust_gust 0.20-0.65 s (high-pass) | 0.45 | -10.9 |
| 4.833 | 4.801 | both | mirror: a wall of ads all talking at once | G channel_surfing (high-pass 200 Hz), under the wall until it collapses; ducked 10 dB under the voice | 4.9 | -18.3 |
| 4.900 | 4.891 | both | mirror: the wall multiplies | P multi_popup_01 | 0.41 | -14.7 |
| 6.800 | 6.767 | both | idea 4: Same is stamped (1 of 3) and every tile re-cuts | G stamp (take 1, +0 st) + G whoosh_fast burst 2 (-4 st) | 0.2 | -10.4 |
| 7.733 | 7.733 | both | idea 4: Same is stamped (2 of 3) and every tile re-cuts | G stamp (take 2, -1.5 st) + G whoosh_fast burst 2 (-4 st) | 0.22 | -9.6 |
| 8.933 | 8.933 | both | idea 4: Same is stamped (3 of 3) and every tile re-cuts | G stamp (take 1, +1 st) + G impact_punch | 0.45 | -9.1 |
| 10.133 | 10.121 | both | mirror: the grey wall collapses into her phone | G dust_gust 0.10-0.70 s reversed (a suck-in), cut at the end of the collapse | 0.38 | -13.3 |
| 10.533 | 10.521 | both | nothing: the room she is sitting in | G room_tone, looped with crossfades: room air instead of digital silence | 1.48 | -43.9 |
| 12.100 | 12.082 | both | waste: the budget beams extend | P multi_popup_01 | 0.41 | -16.8 |
| 12.700 | 12.667 | both | waste: the yellow MORE EFFECTS beam shoots past camera | G whoosh_heavy (+3 st) + P popup_03 | 0.36 | -10.3 |
| 14.300 | 14.298 | both | waste: whip to the wall of screens | G whoosh_heavy (-2 st) + G dust_gust 0.20-0.65 s (high-pass) | 0.45 | -11.9 |
| 16.133 | 16.115 | both | waste: the screens start going dark | G power_down | 0.96 | -13.5 |
| 16.833 | 16.822 | both | waste: the rest of the wall dies | G power_down (-5 st, longer and lower) | 1.28 | -11.7 |
| 18.133 | 18.133 | both | idea 4: disappears. turns to dust | G dust_gust | 1.62 | -14.7 |
| 18.567 | 18.542 | both | waste to turn: the camera flies into the last lit screen | G riser_short, stretched 1.5x to the 0.5 s move | 0.49 | -12.2 |
| 19.067 | 19.042 | both | turn: the screen lands as the footage | G impact_punch | 0.45 | -9.3 |
| 19.433 | 19.432 | both | turn: the generic first line types on (0.90 s) | G keyboard_typing looped to 0.90 s + P digital_typing_01 (low, same length) | 0.9 | -14.8 |
| 19.867 | 19.853 | both | idea 4: footage is struck out and feeling is written by hand | G marker_strike_write 0.05-0.67 s (strike, then the writing) | 0.62 | -14.6 |
| 20.400 | 20.382 | both | turn: the generic line dies, attention drops | P wrong_01 | 0.46 | -12.8 |
| 20.867 | 20.853 | both | turn: swiped away | G dust_gust 0.25-0.70 s as a swipe (high-pass) | 0.4 | -11.4 |
| 22.133 | 22.113 | both | turn: cut to the writer | G whoosh_fast burst 4 (-3 st) | 0.1 | -16.1 |
| 22.333 | 22.313 | both | turn: hands on the keyboard | G keyboard_typing looped under the shot | 1.22 | -18.5 |
| 23.633 | 23.631 | both | turn: cut to the eye | G whoosh_heavy (-7 st) | 0.6 | -14.7 |
| 24.733 | 24.733 | both | turn: goosebumps rise | G dust_gust 0.10-0.90 s reversed, high-pass 1.5 kHz, reverb (a rising shiver) | 1.9 | -16.4 |
| 25.733 | 25.733 | both | idea 2: cut to the flat face (Watch.) | G whoosh_fast burst 2 (-5 st) | 0.14 | -14.9 |
| 25.833 | 25.832 | both | idea 2: a heartbeat under the whole experiment | G heartbeat, repeated for the length of the experiment, low-pass 300 Hz | 6.23 | -21.4 |
| 26.667 | 26.653 | both | idea 2: the three identical takes pop in | P multi_popup_01 | 0.41 | -15.6 |
| 27.933 | 27.911 | both | idea 2: hard cut, first line 1 of 3 on the identical shot | G camera_shutter (+0 st) | 0.4 | -11.4 |
| 29.333 | 29.317 | both | idea 2: hard cut, first line 2 of 3 on the identical shot | G camera_shutter (-1 st) | 0.42 | -11.7 |
| 30.867 | 30.855 | both | idea 2: hard cut, first line 3 of 3 on the identical shot | G camera_shutter (+1 st) | 0.37 | -12.0 |
| 32.167 | 32.158 | both | turn: the same footage slides in | G riser_short (peaks as the card lands) | 0.33 | -13.3 |
| 32.467 | 32.458 | both | turn: SAME FOOTAGE. pops in | P popup_04 | 0.41 | -13.6 |
| 32.600 | 32.578 | both | turn: the strong first line lands word by word (1.02 s) | P digital_typing_01 (-2 st) trimmed to 1.02 s + G keyboard_typing looped | 1.02 | -15.8 |
| 32.800 | 32.778 | both | turn: DIFFERENT FIRST LINE. pops in | P popup_02 (+2 st) | 0.7 | -13.9 |
| 33.533 | 33.513 | both | turn: the line has landed, the card kicks | P correct_01 + G impact_punch (+2 st) | 0.79 | -10.4 |
| 34.467 | 34.464 | both | idea 3: the film scrubs backwards | G tape_rewind (+6 st: faster), trimmed to the 0.90 s rewind | 0.9 | -13.3 |
| 35.367 | 35.364 | both | idea 3: it lands on the opening shot | G impact_punch (-2 st) + G liquid_splash (-5 st): the bottle shot again | 1.04 | -12.4 |
| 35.467 | 35.464 | both | idea 3: INTRODUCING is crossed out | G marker_strike_write 0.05-0.27 s (one stroke) | 0.22 | -14.3 |
| 36.000 | 35.984 | both | idea 3: the new first line types on (0.93 s) | G keyboard_typing looped to 0.93 s + P digital_typing_01 (low) | 0.93 | -14.6 |
| 37.633 | 37.633 | both | claim: Curiosity. hits | G impact_punch + P caption_01 | 0.45 | -9.2 |
| 38.900 | 38.900 | both | claim: Recognition. hits | G impact_punch (-2 st) + P caption_01 (-3 st) | 0.51 | -8.9 |
| 40.033 | 40.033 | both | claim: Meaning. hits | G impact_deep + G braam | 2.4 | -8.6 |
| 40.900 | 40.870 | both | claim: cut to the edit (That is not decoration.) | G whoosh_heavy (+2 st) | 0.36 | -13.3 |
| 41.700 | 41.700 | both | claim: decoration is struck out | G marker_strike_write 1.30-1.50 s (one stroke) | 0.2 | -15.0 |
| 42.333 | 42.307 | both | claim: first panel of work | G whoosh_fast (burst 1) | 0.09 | -15.2 |
| 42.733 | 42.733 | both | claim: four panels, WORK. | G impact_punch (+3 st) + P multi_popup_01 | 0.41 | -9.6 |
| 43.433 | 43.416 | both | claim: new set of work panels (1 of 3) | G whoosh_fast burst 2 (+0 st) + P popup_04 | 0.41 | -13.0 |
| 43.500 | 43.467 | both | idea 4: the cursor locks Every into place | P click_01 (+0 st) | 0.08 | -13.4 |
| 43.800 | 43.767 | both | idea 4: the cursor locks second. into place | G mouse_click (-2 st) | 0.06 | -12.9 |
| 44.533 | 44.533 | both | claim: new set of work panels (2 of 3) | G whoosh_fast burst 3 (+2 st) + P popup_02 | 0.79 | -12.8 |
| 44.600 | 44.567 | both | idea 4: the cursor locks Every into place | P click_01 (+3 st) | 0.07 | -13.6 |
| 44.900 | 44.867 | both | idea 4: the cursor locks word. into place | G mouse_click (-4 st) | 0.07 | -13.6 |
| 45.633 | 45.614 | both | claim: new set of work panels (3 of 3) | G whoosh_fast burst 4 (-2 st) + P popup_01 | 0.28 | -12.8 |
| 45.633 | 45.614 | both | claim: the last mosaic pushes in toward the logo | G riser_long, its last 1.15 s of rise, peaking on the logo | 1.2 | -10.8 |
| 45.700 | 45.667 | both | idea 4: the cursor locks On into place | P click_01 (+2 st) | 0.07 | -13.6 |
| 45.833 | 45.833 | both | idea 4: the cursor locks purpose. into place | G mouse_click (-1 st) | 0.06 | -13.5 |
| 46.800 | 46.767 | both | close: the glass mark forms and lands | G glass_ring + G impact_deep + G braam (-3 st) | 2.85 | -8.1 |
| 47.733 | 47.733 | both | close: the POWER wordmark sets | P popup_02 + G whoosh_fast burst 2 (-6 st) | 0.79 | -12.7 |
| 50.233 | 50.233 | both | close: psychological lights up | P caption_01 (+2 st) | 0.34 | -16.3 |
| 51.733 | 51.733 | both | close: the address lands | P popup_03 | 0.36 | -14.4 |
| 53.600 | 53.595 | both | idea 5: the Skip button is back; the room again | G room_tone, looped with crossfades under the callback | 3.5 | -44.7 |
| 53.600 | 53.595 | both | idea 5: the Skip button fades back in | P popup_04 (-2 st) | 0.45 | -16.4 |
| 55.800 | 55.767 | both | idea 5: the address pulses on hook. | P correct_01 with reverb + G glass_ring (+5 st, low) | 2.19 | -15.5 |

## Score (not counted as placed sounds)

G music_score.mp3 (90 bpm), edited to the film: film 12.04-25.48 s = track 0.00-13.44 s at -30.0 LUFS before the master; film 32.28-37.61 s = track 16.00-21.33 s at -30.0 LUFS before the master; film 37.61-46.77 s = track 21.33-30.67 s at -26.5 LUFS before the master; film 46.77-52.83 s = track 53.33-59.40 s at -22.0 LUFS before the master. The beat entry (track 21.33 s) is on "Curiosity." and the final chord (track 53.33 s) is on the logo; the 14 beats between them are resampled by under 2 % to fit. No music under the dead stop, "And you felt nothing.", the experiment or the callback. The fake ad plays track 31.97-34.99 s at -23.5 LUFS, cut dead by the skip.

## Library files not used, or used differently

- G phone_swipe: 8 s of low-frequency thumps (all energy below 150 Hz, no airy swipe in it); the 9:16 swipe uses a slice of G dust_gust instead.
- G whoosh_fast: four 70-100 ms low bursts rather than an airy whoosh; used as cut thumps. Airy whooshes come from G dust_gust.
- G gasp: not used; a breath sound under a line read cannot be judged without listening.
- G car_drift: clipped at source (+1.9 dBFS true peak); attenuated, soft-limited and low-passed at 9 kHz before use.
- G tv_off: a quiet low thump of 0.56 s; pitched up an octave and cut off at the black so that the silence after the stop stays true.

## Measured

- 16:9: -14.05 LUFS integrated, -1.49 dBTP (4x oversampled, before AAC), peak in the black after the decoy -240.0 dBFS, effects + bed stem alone -25.8 LUFS; voice over effects + bed while speaking: decoy 10.0 dB, seen 100.3 dB, mirror 10.2 dB, nothing 17.7 dB, waste 13.3 dB, take A 11.1 dB, experiment 16.7 dB, take B 10.0 dB, rewrite 10.0 dB, claim 10.0 dB, close 10.7 dB, callback 20.1 dB
- 9:16: -14.05 LUFS integrated, -1.49 dBTP (4x oversampled, before AAC), peak in the black after the decoy -240.0 dBFS, effects + bed stem alone -25.8 LUFS; voice over effects + bed while speaking: decoy 10.0 dB, seen 100.3 dB, mirror 10.2 dB, nothing 17.7 dB, waste 13.3 dB, take A 11.1 dB, experiment 16.7 dB, take B 10.0 dB, rewrite 10.0 dB, claim 10.0 dB, close 10.7 dB, callback 20.1 dB
