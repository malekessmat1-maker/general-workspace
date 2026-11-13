# v3.1 sound: placement report

Every effect is one of the 16 recordings in the client pack (WAV (ready)), as recorded or processed from them. The pack planner (engine/plan_and_render.py) is not used for this mix: it forbids layers, processing and overlaps, fixes one gain per category and reserves each sound for one meaning, and the brief for v3.1 asks for layered, pitched, reversed and stretched uses on most cuts. Its rules that still hold here: only pack audio, every sound sits on a verified picture keyframe and never before it, popup variants never repeat back to back, speech is never masked (effects duck 2.5 dB and every section keeps the voice at least 9 dB over effects + bed).

Placed sounds: 16:9 = 90, 9:16 = 88 (they differ only at the skip: cursor click + tear in 16:9, a swipe whoosh in 9:16). Start = first video frame at or after the picture event; peak = level of the sound before the master (dBFS).

| start (s) | picture event (s) | formats | what happens on screen | source recording(s) and processing | length (s) | peak (dBFS) |
|---:|---:|---|---|---|---:|---:|
| 0.000 | 0.000 | both | decoy: the ad opens on the bottle, gold erupts | zoom_01, 0.25-1.25 s (whoosh, as recorded) | 1.0 | -12.4 |
| 0.800 | 0.800 | both | decoy: flash cut | popup_03, trimmed to the 0.16 s flash | 0.16 | -15.8 |
| 1.000 | 0.970 | both | decoy: flash cut | popup_01, trimmed to the 0.16 s flash | 0.16 | -15.8 |
| 1.167 | 1.140 | both | decoy: cut to the car drifting | camera_transition_01 (as recorded) | 0.62 | -11.3 |
| 1.967 | 1.960 | both | decoy: flash cut | popup_04, trimmed to the 0.16 s flash | 0.16 | -16.6 |
| 2.133 | 2.120 | both | decoy: flash cut | popup_03 (-2 st), trimmed to the 0.16 s flash | 0.16 | -15.3 |
| 2.300 | 2.280 | both | decoy: flash cut | popup_01 (+2 st), trimmed to the 0.16 s flash | 0.16 | -15.9 |
| 2.467 | 2.440 | 16:9 | decoy: back to the bottle, the cursor closes in on Skip ad | zoom_03 (swell), trimmed to end on the cut | 0.55 | -12.7 |
| 2.767 | 2.760 | 9:16 | idea 1 (9:16): the thumb swipes the ad off the frame | zoom_01 from 0.3 s (whoosh, high-pass 180 Hz), cut dead at the black | 0.24 | -9.6 |
| 2.933 | 2.933 | 16:9 | idea 1: the cursor presses Skip ad | click_01 (as recorded) | 0.08 | -7.4 |
| 2.933 | 2.933 | 16:9 | idea 1: the picture tears for two frames | glitch_transition_01 (high-pass 300 Hz), cut dead at the black | 0.06 | -11.1 |
| 4.833 | 4.801 | both | mirror: the subway carriage | zoom_01 (-12 st, low-pass 700 Hz): a low room swell | 3.09 | -20.3 |
| 4.833 | 4.801 | both | mirror: whip into the wall of ads | camera_transition_01 (as recorded) | 0.62 | -11.3 |
| 4.900 | 4.891 | both | mirror: the wall multiplies | multi_popup_01 (as recorded) | 0.41 | -14.7 |
| 5.133 | 5.101 | both | mirror: tiles keep arriving | multi_popup_01 (+3 st) | 0.34 | -17.5 |
| 6.800 | 6.767 | both | idea 4: Same is stamped (1 of 3) and every tile re-cuts | popup_02 + popup_01 pitched -17 st and low-passed (the stamp hitting) | 0.79 | -8.9 |
| 7.733 | 7.733 | both | idea 4: Same is stamped (2 of 3) and every tile re-cuts | popup_04 + popup_01 pitched -18 st and low-passed (the stamp hitting) | 0.79 | -9.5 |
| 8.233 | 8.233 | both | mirror: the wall keeps multiplying | multi_popup_01 (-2 st) | 0.45 | -18.9 |
| 8.933 | 8.933 | both | idea 4: Same is stamped (3 of 3) and every tile re-cuts | popup_01 + popup_01 pitched -19 st and low-passed (the stamp hitting) | 0.84 | -9.3 |
| 10.133 | 10.121 | both | mirror: the grey wall collapses into her phone | zoom_01 0.2-0.9 s reversed (a suck-in), cut at the end of the collapse | 0.38 | -13.8 |
| 12.100 | 12.082 | both | waste: the budget beams extend | multi_popup_01 (as recorded) | 0.41 | -15.3 |
| 12.700 | 12.667 | both | waste: the yellow MORE EFFECTS beam shoots past camera | zoom_03 from 0.25 s + popup_03 | 0.95 | -10.9 |
| 14.300 | 14.298 | both | waste: whip to the wall of screens | camera_transition_01 (-3 st) | 0.74 | -12.5 |
| 16.267 | 16.253 | both | waste: screens switch off | click_01 (-5 st) | 0.1 | -18.7 |
| 16.667 | 16.648 | both | waste: screens switch off | click_01 (+2 st) | 0.07 | -19.3 |
| 16.933 | 16.923 | both | waste: screens switch off | click_01 (-3 st) | 0.09 | -19.7 |
| 17.267 | 17.249 | both | waste: screens switch off | click_01 (+4 st) | 0.06 | -20.5 |
| 17.633 | 17.627 | both | waste: screens switch off | click_01 (-7 st) | 0.12 | -21.6 |
| 18.133 | 18.133 | both | idea 4: disappears. turns to dust | zoom_01 0.3-1.2 s reversed, high-pass 1.2 kHz, reverb (airy) | 2.0 | -19.6 |
| 18.567 | 18.542 | both | waste to turn: the camera flies into the last lit screen | fire_transition_01 (as recorded, from 0.12 s) | 1.52 | -9.6 |
| 19.067 | 19.042 | both | turn: the screen lands as the footage | zoom_02 (-5 st, attack trimmed) + camera_transition_01 (-4 st, low-pass) + popup_04, reverb | 2.29 | -11.8 |
| 19.433 | 19.432 | both | turn: the generic first line types on (0.90 s) | digital_typing_01 trimmed to the 0.90 s of typing | 0.9 | -14.7 |
| 19.867 | 19.853 | both | idea 4: footage is struck out by hand | camera_transition_01 first 0.3 s reversed, high-pass 900 Hz (a pen stroke) | 0.2 | -16.8 |
| 19.933 | 19.933 | both | idea 4: feeling is handwritten above it | digital_typing_01 (-9 st), trimmed to the 0.44 s of writing | 0.44 | -17.9 |
| 20.400 | 20.382 | both | turn: the generic line dies, attention drops | wrong_01 (as recorded) | 0.46 | -11.9 |
| 20.867 | 20.853 | both | turn: swiped away | zoom_01 from 0.35 s (whoosh), trimmed to the swipe | 0.42 | -12.4 |
| 21.200 | 21.193 | both | turn: the thumb keeps scrolling | multi_popup_01 (-7 st, low-pass 2.5 kHz) | 0.61 | -20.2 |
| 22.133 | 22.113 | both | turn: cut to the writer | camera_transition_01 (+2 st, low-pass 3 kHz) | 0.56 | -15.1 |
| 22.400 | 22.393 | both | turn: hands on the keyboard | digital_typing_01 (-4 st): the keys under the shot | 1.77 | -20.6 |
| 23.633 | 23.631 | both | turn: cut to the eye | zoom_03 (-5 st, from 0.2 s): a low swell | 1.41 | -13.4 |
| 24.200 | 24.200 | both | turn: the screen light clears from the eye | caption_01 (-5 st) | 0.51 | -19.6 |
| 24.733 | 24.733 | both | turn: goosebumps rise | zoom_01 0.2-0.8 s reversed, stretched 1.5x, high-pass 700 Hz, reverb (a rising shiver) | 2.0 | -14.4 |
| 25.733 | 25.733 | both | idea 2: cut to the flat face (Watch.) | popup_04 (-19 st, low-pass 420 Hz): a single pulse | 1.21 | -11.1 |
| 26.667 | 26.653 | both | idea 2: the three identical takes pop in | multi_popup_01 (as recorded) | 0.41 | -13.5 |
| 27.933 | 27.911 | both | idea 2: first line 1 of 3 lands on the identical shot | caption_01 + popup_03 (-19 st, low-pass 420 Hz) | 1.09 | -10.4 |
| 29.333 | 29.317 | both | idea 2: first line 2 of 3 lands on the identical shot | caption_01 + popup_04 (-20 st, low-pass 420 Hz) | 1.29 | -11.4 |
| 30.867 | 30.855 | both | idea 2: first line 3 of 3 lands on the identical shot | caption_01 + popup_01 (-21 st, low-pass 420 Hz) | 0.94 | -11.2 |
| 32.167 | 32.158 | both | turn: the same footage slides in | zoom_01 from 0.3 s (whoosh), trimmed to the slide | 0.4 | -13.4 |
| 32.467 | 32.458 | both | turn: SAME FOOTAGE. pops in | popup_04 (as recorded) | 0.41 | -13.0 |
| 32.600 | 32.578 | both | turn: the strong first line lands word by word (1.02 s) | digital_typing_01 (-2 st), trimmed to the 1.02 s of the line | 1.02 | -15.7 |
| 32.800 | 32.778 | both | turn: DIFFERENT FIRST LINE. pops in | popup_02 (+2 st) | 0.7 | -12.6 |
| 33.533 | 33.513 | both | turn: the line has landed, the card kicks | correct_01 + zoom_02 (attack trimmed 90 ms) + camera_transition_01 (low-pass 900 Hz) + popup_01, reverb | 2.0 | -10.1 |
| 33.667 | 33.663 | both | turn: retention punch-in | zoom_03 from 0.3 s | 0.91 | -14.4 |
| 34.467 | 34.464 | both | idea 3: the film scrubs backwards | glitch_transition_01 + camera_transition_01 reversed, resampled with a falling pitch ramp over the 0.90 s rewind | 0.9 | -10.6 |
| 34.600 | 34.584 | both | idea 3: frames ticking back | click_01 (+6 st) | 0.06 | -19.4 |
| 34.767 | 34.764 | both | idea 3: frames ticking back | click_01 (+3 st) | 0.07 | -20.0 |
| 34.967 | 34.934 | both | idea 3: frames ticking back | click_01 (+0 st) | 0.08 | -20.6 |
| 35.100 | 35.094 | both | idea 3: frames ticking back | click_01 (-3 st) | 0.09 | -20.7 |
| 35.267 | 35.244 | both | idea 3: frames ticking back | click_01 (-6 st) | 0.11 | -20.5 |
| 35.367 | 35.364 | both | idea 3: it lands on the opening shot | zoom_02 (+3 st, attack trimmed) + fire_transition_01 (-7 st, from its peak) + popup_02, reverb | 2.5 | -11.7 |
| 35.467 | 35.464 | both | idea 3: INTRODUCING is crossed out | wrong_01 (-3 st) | 0.55 | -12.4 |
| 35.667 | 35.664 | both | idea 3: SAME SHOT. NEW FIRST LINE. pops in | popup_03 (as recorded) | 0.36 | -14.9 |
| 35.800 | 35.784 | both | idea 3: the chrome title drops away | zoom_03 from 0.5 s (low-pass 600 Hz) | 0.4 | -17.4 |
| 36.000 | 35.984 | both | idea 3: the new first line types on (0.93 s) | digital_typing_01 trimmed to the 0.93 s of typing | 0.93 | -15.6 |
| 37.633 | 37.633 | both | claim: Curiosity. hits | zoom_02 (attack trimmed 90 ms) + camera_transition_01 (low-pass 900 Hz) + popup_01, reverb + caption_01 (+0 st) | 2.0 | -8.4 |
| 38.900 | 38.900 | both | claim: Recognition. hits | zoom_02 (-5 st, attack trimmed) + camera_transition_01 (-4 st, low-pass) + popup_04, reverb + caption_01 (-3 st) | 2.29 | -8.7 |
| 40.033 | 40.033 | both | claim: Meaning. hits | zoom_02 (+3 st, attack trimmed) + fire_transition_01 (-7 st, from its peak) + popup_02, reverb + caption_01 (+4 st) | 2.5 | -9.0 |
| 40.900 | 40.870 | both | claim: cut to the edit (That is not decoration.) | camera_transition_01 (+3 st) | 0.53 | -14.3 |
| 41.700 | 41.700 | both | claim: decoration is struck out | wrong_01 (+2 st), trimmed | 0.3 | -14.6 |
| 42.333 | 42.307 | both | claim: first panel of work | popup_01 (as recorded) | 0.28 | -15.7 |
| 42.633 | 42.633 | both | claim: second panel | popup_03 (-3 st) | 0.43 | -14.6 |
| 42.733 | 42.733 | both | claim: four panels, WORK. | zoom_02 (-5 st, attack trimmed) + camera_transition_01 (-4 st, low-pass) + popup_04, reverb + multi_popup_01 | 2.29 | -9.4 |
| 43.433 | 43.416 | both | claim: new set of work panels (1 of 3) | popup_04 + camera_transition_01 (-2 st, low-pass 1.5 kHz) | 0.7 | -12.5 |
| 43.500 | 43.467 | both | idea 4: the cursor locks Every into place | click_01 (+0 st) | 0.08 | -14.0 |
| 43.800 | 43.767 | both | idea 4: the cursor locks second. into place | click_01 (-2 st) | 0.09 | -13.1 |
| 44.533 | 44.533 | both | claim: new set of work panels (2 of 3) | popup_02 + camera_transition_01 (+0 st, low-pass 1.5 kHz) | 0.79 | -12.7 |
| 44.600 | 44.567 | both | idea 4: the cursor locks Every into place | click_01 (+3 st) | 0.07 | -14.1 |
| 44.900 | 44.867 | both | idea 4: the cursor locks word. into place | click_01 (-4 st) | 0.1 | -14.0 |
| 45.633 | 45.614 | both | claim: new set of work panels (3 of 3) | popup_01 + camera_transition_01 (+2 st, low-pass 1.5 kHz) | 0.56 | -13.2 |
| 45.667 | 45.634 | both | claim: the last mosaic pushes in toward the logo | zoom_01 0.1-1.3 s reversed and time-stretched to 1.13 s (the rise into the logo) | 1.13 | -13.0 |
| 45.700 | 45.667 | both | idea 4: the cursor locks On into place | click_01 (+2 st) | 0.07 | -13.6 |
| 45.833 | 45.833 | both | idea 4: the cursor locks purpose. into place | click_01 (-1 st) | 0.08 | -13.3 |
| 46.800 | 46.767 | both | close: the glass mark forms | fire_transition_01 (as recorded) + zoom_02 (-12 st, attack trimmed) + fire_transition_01 (-12 st, from its peak), reverb | 3.69 | -7.5 |
| 47.733 | 47.733 | both | close: the POWER wordmark sets | popup_02 + popup_01 (-12 st, low-pass) | 0.79 | -12.8 |
| 49.700 | 49.667 | both | close: a light sweep crosses the glass | zoom_01 0.3-1.2 s, high-pass 900 Hz (airy) | 0.9 | -21.5 |
| 50.233 | 50.233 | both | close: psychological lights up | caption_01 (+2 st) | 0.34 | -17.7 |
| 51.733 | 51.733 | both | close: the address lands | popup_03 (as recorded) | 0.36 | -15.4 |
| 52.600 | 52.567 | both | close: the email lands | caption_01 (-2 st) | 0.43 | -19.5 |
| 53.600 | 53.595 | both | idea 5: the Skip button is back | popup_04 (-2 st) | 0.45 | -15.5 |
| 55.267 | 55.242 | both | idea 5: the button greys out | zoom_01 0.3-0.9 s reversed, low-pass 1.8 kHz | 0.5 | -18.5 |
| 55.800 | 55.767 | both | idea 5: the address pulses on hook. | correct_01, reverb | 2.19 | -14.8 |

## Beds (not counted as placed sounds)

- Decoy jingle, 0.00-3.00 s, 128 bpm, cut dead with the ad: zoom_02 (+5 st, 0.06-0.30 s) as the kick, click_01 (+9 st) as the off-beat hat, correct_01 pitched 0 / -5 / -3 / +2 st as the chord stabs, popup_04 (+7 / +12 st) and caption_01 (+5 st) as ornaments.
- Room bed under the waste, the turn, the claim and the close (none under the dead stop, "And you felt nothing." or the experiment): the tails of fire_transition_01 (0.55-1.6 s) and zoom_01 (0.5-1.5 s), granular time-stretched 58x, layered with copies 5 and 12 semitones down, band-limited 45-600 Hz, about 41 dB below full scale before the master and ducked a further 6 dB under speech.
- Reverb: convolution with a decaying filtered-noise impulse response. This impulse response is the only generated signal in the soundtrack; it is never heard on its own.

## Measured

- 16:9: -14.06 LUFS integrated, -1.49 dBTP (4x oversampled, before AAC), peak in the black after the decoy -240.0 dBFS, effects + bed stem alone -28.6 LUFS; voice over effects + bed while speaking: decoy 9.0 dB, seen 100.3 dB, mirror 9.0 dB, nothing 16.9 dB, waste 13.4 dB, take A 9.0 dB, experiment 9.4 dB, take B 9.0 dB, rewrite 9.0 dB, claim 9.0 dB, close 12.3 dB, callback 17.2 dB
- 9:16: -14.06 LUFS integrated, -1.49 dBTP (4x oversampled, before AAC), peak in the black after the decoy -240.0 dBFS, effects + bed stem alone -28.5 LUFS; voice over effects + bed while speaking: decoy 9.0 dB, seen 100.3 dB, mirror 9.0 dB, nothing 16.9 dB, waste 13.4 dB, take A 9.0 dB, experiment 9.4 dB, take B 9.0 dB, rewrite 9.0 dB, claim 9.0 dB, close 12.3 dB, callback 17.2 dB
