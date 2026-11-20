# sfx2 index

Generated with ElevenLabs eleven_text_to_sound_v2 (flow IfYGCcTx1xGzLnKU5aYU). 36 of 36 files present.

Levels from ffmpeg volumedetect; leading silence from silencedetect at -45 dB (min 50 ms); peak time from decoded mono PCM. Notes are automatic measurements only, the files have not been auditioned by ear.

## Headline issues

- Durations were chosen by the model (the flow call has no duration parameter, and the "N seconds" in the prompts was mostly ignored). 20 of 36 are clearly shorter than asked; the ambiences and loops are the worst hit: morning_birds 1.0s (8 asked), clock_tick 1.0s (8), park_walk 1.0s (6), cafe_chatter 2.0s (8), city_evening 2.0s (8), computer_fan_night 2.0s (6), keynote_applause 2.0s (6), crowd_murmur_hall 2.0s (6), keyboard_typing_long 2.0s (6), mouse_clicks 1.0s (4), breakfast_pour 1.0s (4). Only night_room (8.05s) and audience_applause (6.03s) are long.
- Very quiet, need gain: glass_on_stone, envelope_open, booklet_pages, tissue_rustle, night_room, gameshow_ding, crowd_murmur_hall, clock_tick.
- Peak at 0 dBFS (check for clipping): box_lid_lift, laptop_lid_close, notification_chime, upload_whoosh, gameshow_tick, audience_ooh, car_engine_pass, tyre_screech_jump, crowd_cheer_street.
- Event starts late (trim head): tissue_rustle (899 ms), box_close (821 ms), booklet_pages (806 ms), laptop_lid_close (754 ms).
- No regenerations were made: the cap of 36 generations is fully used.

## Measurements

| file | duration (s) | mean (dB) | max (dB) | loudest peak at (s) | leading silence (ms) | note |
|---|---|---|---|---|---|---|
| paper_seal_tear.mp3 | 2.04 | -28.0 | -3.1 | 1.19 | 0 | mostly silence (64% below -45 dB) |
| box_lid_lift.mp3 | 1.04 | -23.3 | 0.0 | 0.67 | 0 | short: 1.0s vs 3s asked; mostly silence (58% below -45 dB); peaks at 0 dBFS (possible clipping); loudest peak late in file |
| box_lid_set_down.mp3 | 1.04 | -28.3 | -6.0 | 0.06 | 0 | mostly silence (57% below -45 dB) |
| tissue_rustle.mp3 | 2.04 | -45.3 | -21.9 | 1.31 | 899 | short: 2.0s vs 3s asked; mostly silence (72% below -45 dB); very quiet overall; late start (899 ms lead-in); loudest peak late in file |
| glass_on_stone.mp3 | 2.04 | -50.1 | -17.0 | 0.73 | 0 | mostly silence (87% below -45 dB); very quiet overall |
| card_flip.mp3 | 3.03 | -25.8 | -0.7 | 0.10 | 0 | mostly silence (72% below -45 dB) |
| envelope_open.mp3 | 1.04 | -54.3 | -32.1 | 0.58 | 0 | short: 1.0s vs 2s asked; mostly silence (62% below -45 dB); very quiet overall |
| booklet_pages.mp3 | 3.03 | -54.9 | -25.6 | 1.73 | 806 | mostly silence (75% below -45 dB); very quiet overall; late start (806 ms lead-in) |
| box_close.mp3 | 2.04 | -29.3 | -2.0 | 1.59 | 821 | mostly silence (73% below -45 dB); late start (821 ms lead-in); loudest peak late in file |
| phone_vibrate_wood.mp3 | 3.03 | -8.0 | -0.3 | 2.23 | 0 | 33% below -45 dB; loudest peak late in file |
| touchscreen_typing.mp3 | 2.04 | -32.3 | -0.7 | 0.50 | 0 | short: 2.0s vs 3s asked; mostly silence (76% below -45 dB) |
| message_send.mp3 | 2.04 | -21.3 | -0.4 | 0.39 | 0 | mostly silence (53% below -45 dB) |
| laptop_lid_close.mp3 | 2.04 | -34.4 | 0.0 | 0.78 | 754 | mostly silence (93% below -45 dB); peaks at 0 dBFS (possible clipping); late start (754 ms lead-in) |
| computer_fan_night.mp3 | 2.04 | -30.5 | -13.7 | 2.00 | 0 | short: 2.0s vs 6s asked; loudest peak late in file |
| night_room.mp3 | 8.05 | -50.9 | -38.4 | 4.67 | 0 | mostly silence (52% below -45 dB); very quiet overall |
| morning_birds.mp3 | 1.04 | -32.3 | -15.4 | 0.15 | 0 | short: 1.0s vs 8s asked |
| cafe_chatter.mp3 | 2.04 | -25.8 | -1.0 | 0.80 | 0 | short: 2.0s vs 8s asked |
| park_walk.mp3 | 1.04 | -29.8 | -6.2 | 0.00 | 0 | short: 1.0s vs 6s asked |
| breakfast_pour.mp3 | 1.04 | -25.6 | -0.2 | 0.06 | 0 | short: 1.0s vs 4s asked; mostly silence (64% below -45 dB) |
| clock_tick.mp3 | 1.04 | -44.7 | -20.4 | 0.69 | 0 | short: 1.0s vs 8s asked; mostly silence (69% below -45 dB); very quiet overall; loudest peak late in file |
| notification_chime.mp3 | 2.04 | -20.0 | 0.0 | 0.00 | 0 | longer than asked (1s); 27% below -45 dB; peaks at 0 dBFS (possible clipping) |
| upload_whoosh.mp3 | 1.04 | -16.2 | 0.0 | 0.39 | 0 | peaks at 0 dBFS (possible clipping) |
| gameshow_tick.mp3 | 4.05 | -16.5 | -0.1 | 0.96 | 0 | peaks at 0 dBFS (possible clipping) |
| gameshow_ding.mp3 | 2.04 | -43.5 | -26.3 | 0.01 | 0 | longer than asked (1s); mostly silence (63% below -45 dB); very quiet overall |
| audience_ooh.mp3 | 2.04 | -14.4 | 0.0 | 0.47 | 0 | peaks at 0 dBFS (possible clipping) |
| audience_applause.mp3 | 6.03 | -22.9 | -1.0 | 0.66 | 0 | ok |
| keynote_applause.mp3 | 2.04 | -17.3 | -0.5 | 0.55 | 0 | short: 2.0s vs 6s asked |
| crowd_murmur_hall.mp3 | 2.04 | -43.8 | -30.5 | 0.77 | 0 | short: 2.0s vs 6s asked; very quiet overall |
| keyboard_typing_long.mp3 | 2.04 | -39.8 | -15.7 | 0.25 | 51 | short: 2.0s vs 6s asked; 39% below -45 dB |
| mouse_clicks.mp3 | 1.04 | -31.0 | -5.0 | 0.60 | 0 | short: 1.0s vs 4s asked; 42% below -45 dB |
| car_engine_pass.mp3 | 2.04 | -13.4 | -0.1 | 0.18 | 0 | short: 2.0s vs 4s asked; peaks at 0 dBFS (possible clipping) |
| tyre_screech_jump.mp3 | 2.04 | -10.8 | 0.0 | 1.30 | 0 | short: 2.0s vs 3s asked; peaks at 0 dBFS (possible clipping); loudest peak late in file |
| city_evening.mp3 | 2.04 | -30.4 | -15.5 | 0.93 | 0 | short: 2.0s vs 8s asked |
| success_sting.mp3 | 2.04 | -19.5 | -0.3 | 0.01 | 0 | 33% below -45 dB |
| crowd_cheer_street.mp3 | 2.04 | -10.9 | 0.0 | 1.11 | 0 | short: 2.0s vs 3s asked; peaks at 0 dBFS (possible clipping) |
| fail_thud.mp3 | 3.03 | -22.9 | -7.1 | 0.14 | 0 | 42% below -45 dB |

## Missing

None: all 36 downloaded.
