# Client footage catalogue: "Claude Footage" Drive folder

Catalogued 2026-11-13 from Drive folder `1t_4yQM0qOkfRt6rur08UJBiyJlJiLk2r`. Local copy: `/dev/shm/cf/<subfolder>/<title>` (RAM disk; it does not survive a container restart). Full file list with ids, sizes and fetch status: `DRIVE-MANIFEST.csv` next to this file. Contact sheets: `/dev/shm/cf/_sheets_mine/` (one per clip) and `progress/drive_*.jpg` (overviews).

## 1. Headline findings

1. **There is almost no usable source footage on the Drive.** The folder is 332 files but only about 74 MB. `shots/` and `shots2/` hold the previous cut's pre-trimmed fragments, each 4 to 34 frames long (0.17 to 1.4 s), 1920x1080, 24 fps, no audio. They are upscaled from 720p (or smaller) sources and cannot be re-timed or extended.
2. **The six bins do not contain their videos.** `bin5_human` is empty. `bin6_quiet` holds three 111-byte stubs. `bin1`-`bin4` hold almost only `*.f251.webm` files, which are the audio-only (Opus) halves of yt-dlp downloads; the picture halves are missing. Only four bin files have picture: `sony_ad.mp4`, `sony_ad.f398.mp4`, `creator_vlog.f398.mp4`, `podcast_reels_comp.f397.mp4`. The file names (`.f251`, `.f398`, `.part`) show the bins were downloaded from YouTube.
3. **`licensed/` is effectively empty and carries no licence paperwork.** It holds one real clip (`q_light_leak.mp4`, truncated) and five 111-byte stubs. The one stub fetched is an XML error body (`<Error><Code>AccessDenied</Code>...`), i.e. a failed download saved under a media file name. The `_sheets/lic_*.jpg` files are **contact sheets of the 54 clips that used to be in `licensed/`, not licence documents**: they show clip name, duration and resolution only. No provider name, licence type, licence id or invoice is legible anywhere in the folder.
4. **`shots2/` (the latest cut) is mostly third-party brand advertising and third-party creators' videos**: 48 of its 49 fragments (the 49th is the end card). `shots/` (the earlier cut) is built from the stock-style `licensed/` set and is brand-free apart from app UI on screens.
5. **The two top-level voice-over takes are each about 91 s raw sessions with repeated passages and wrong or missing lines**, not finished 60 s reads. Four cleaner single-pass takes (53 to 59 s) sit in `build/v3/`.
6. No file exceeded the connector size limit; nothing was skipped for size. Direct (curl) download returned an HTML sign-in page on all three tests, so everything came through the connector.

## 2. What was fetched

| Folder | Fetched / listed | MB fetched | Note |
|---|---|---|---|
| (top level) | 2 / 3 | 2.97 | both VO takes; .DS_Store not fetched |
| _sheets | 14 / 14 | 2.84 | client's own contact sheets of bins and of licensed/, plus info.txt |
| _sheets/tmp | 0 / 77 | 0.00 | tiny per-frame thumbnails, not fetched |
| _sheets/v2 | 1 / 29 | 0.37 | only master3.jpg (previous cut, frame by frame) |
| bin1_flashy | 5 / 6 | 3.91 | 5 audio-only webm; 1 stub not fetched |
| bin2_ads | 15 / 15 | 10.54 | 13 audio-only webm, sony_ad.mp4 (picture and sound), sony_ad.f398.mp4 (picture only) |
| bin3_launch | 4 / 4 | 1.35 | 4 audio-only webm |
| bin4_creator | 6 / 6 | 3.21 | 4 audio-only webm (one an unfinished .part), 2 video-only mp4 |
| bin6_quiet | 0 / 3 | 0.00 | 3 stubs, not fetched |
| build | 13 / 40 | 2.89 | json/txt/wav/png fetched; 27 py/lua/log scripts not fetched |
| build/v3 | 11 / 11 | 4.12 | four earlier VO takes with timing json |
| exports | 1 / 1 | 0.01 | shot list only; exports/_old is empty; no rendered film on the Drive |
| licensed | 2 / 6 | 0.94 | q_light_leak.mp4 (truncated) and one stub |
| overlays | 14 / 23 | 2.32 | 8 word PNGs, vignette, 2 word movs, 3 of 12 dip/fade movs |
| shots | 38 / 38 | 16.05 | all |
| shots2 | 49 / 49 | 15.98 | all |
| sound_design | 1 / 1 | 0.04 | sub_hit.wav |
| text_cards | 6 / 6 | 0.07 | all |
| **Total** | **182 / 332** | **67.6** | empty folders: bin5_human, exports/_old, build/txt, build/v7, _sheets/t2 |

The listing came from paged Drive searches, which can repeat or drop entries at page boundaries; counts for `_sheets/tmp` in particular may be short. Every file in the priority folders was cross-checked by byte size on arrival.

## 3. Voice-over

### Take 1: `/dev/shm/cf/voiceover_take1.mp3`

MP3, 44.1 kHz mono, 128 kb/s. Duration 92.40 s.

```
  0.00 -   0.58  You.
  1.48 -   2.70  You stopped.
  3.64 -   4.98  Not because of the edit.
  5.80 -   7.50  Not because of the transition.
  8.38 -   8.90  You.
  9.78 -  10.50  You stopped.
 11.34 -  12.58  Not because of the edit.
 13.32 -  14.90  Not because of the transition.
 15.68 -  19.34  Not because of the effect somebody paid $80 for.
 20.00 -  23.42  You stopped because something in you was touched.
 24.04 -  26.58  Before you noticed. Right now,
 27.08 -  29.74  millions of videos are fighting for your eyes.
 30.52 -  31.14  Faster cuts,
 31.94 -  32.70  louder colors,
 33.22 -  33.96  bigger effects,
 34.58 -  39.68  and every one of them believes the same thing. That you fall for what you see.
 40.76 -  40.78  Curiosity,
 41.90 -  42.64  longer colors,
 43.24 -  43.96  bigger effects,
 44.62 -  49.96  and every one of them believes the same thing. that you fall for what you see.
 50.76 -  51.46  You don't.
 52.02 -  53.96  You fall for what you feel.
 54.82 -  55.32  Curiosity.
 56.10 -  56.54  Tension.
 57.20 -  58.66  The fear of missing something.
 59.24 -  61.66  The quiet relief of being understood.
 62.40 -  63.16  Every word.
 63.82 -  64.62  Every second.
 65.34 -  66.14  Every frame.
 66.82 -  68.92  There is always a reason underneath.
 69.72 -  71.56  The eye is only the door.
 72.10 -  73.78  The eye is the room. room.
 74.24 -  75.78  The eye is the room.
 76.50 -  78.48  Most studios edit for the door.
 79.12 -  80.56  We edit for the room.
 81.24 -  81.56  Power,
 82.12 -  83.30  not visual hooks.
 84.10 -  85.16  Psychological ones.
 85.84 -  86.14  Power,
 86.92 -  88.18  not visual hooks.
 89.32 -  90.06  Psychological ones.
 90.70 -  91.12  Feel. So,
 91.64 -  92.24  you stopped.
```

### Take 2: `/dev/shm/cf/voiceover_take2.mp3`

MP3, 44.1 kHz mono, 128 kb/s. Duration 91.04 s.

```
  0.00 -   0.58  You,
  1.28 -   2.08  you stopped,
  2.92 -   4.26  not because of the edit,
  5.10 -   6.86  not because of the transition.
  7.46 -   8.16  You,
  8.72 -   9.70  you stopped,
 10.56 -  11.80  not because of the edit,
 12.68 -  14.16  not because of the transition,
 14.98 -  16.40  not because of the transition,
 17.34 -  20.82  not because of the effect somebody paid $80 for.
 21.56 -  28.04  You stopped because something in you was touched before you noticed. Right now,
 28.54 -  30.86  millions of videos are fighting for your eyes.
 31.82 -  32.24  Faster cuts,
 32.82 -  33.54  louder colors,
 34.00 -  34.72  bigger effects,
 35.32 -  40.24  and every one of them believes the same thing. That you fall for what you see.
 41.06 -  41.40  Curiosity.
 42.40 -  42.80  Tension.
 43.64 -  45.18  The fear of missing something.
 45.80 -  48.02  The eye is only the door.
 48.88 -  49.26  Curiosity.
 50.40 -  52.94  Tension. the fear of missing something,
 53.66 -  55.94  the quiet relief of being understood.
 56.76 -  57.52  Every word,
 58.22 -  59.06  every second,
 59.76 -  60.66  every frame,
 61.16 -  63.44  there is always a reason underneath.
 64.16 -  66.08  The eye is only the door,
 66.62 -  68.36  the eye is the room.
 69.14 -  69.46  Power,
 70.12 -  71.22  not visual hooks,
 72.08 -  73.24  psychological ones.
 73.92 -  74.56  Right now,
 75.06 -  78.88  millions of videos are fighting for your eyes. Faster cuts,
 79.54 -  80.22  louder colors,
 80.68 -  81.38  bigger effects.
 82.14 -  84.86  And every one of them believes the same thing.
 85.36 -  88.42  That you fall for what you see. curiosity,
 89.36 -  89.70  tension,
 90.60 -  91.02  the fear
```

Transcribed with faster-whisper small.en, word timestamps, phrases split at pauses over 0.45 s. Word-level timings: `/dev/shm/cf/_work/vo2.json`. The repeats are in the audio (confirmed against an energy-based phrase count: 45 phrases in take 1, 42 in take 2), not transcription artefacts. A few lines above run across a phrase boundary ("Before you noticed. Right now,"); the pauses are still there in the audio.

### Measurements

| | Take 1 | Take 2 |
|---|---|---|
| Duration | 92.40 s | 91.04 s |
| Integrated loudness (EBU R128) | -25.1 LUFS | -23.0 LUFS |
| Loudness range | 7.1 LU | 8.6 LU |
| True peak | -1.9 dBFS | -1.0 dBFS |
| Sample peak / samples at full scale | -1.93 dBFS / 0 | -1.05 dBFS / 0 |
| Noise floor (5th percentile of 50 ms RMS) | -86.6 dBFS | -86.6 dBFS |
| Speech level (95th percentile of 50 ms RMS) | -18.8 dBFS | -17.1 dBFS |

**Which is cleaner.** Technically they are equal on noise and clipping: both have a noise floor near -87 dBFS (the gaps between phrases are close to digital silence) and neither clips. Take 2 is 2.1 LU louder with 0.9 dB less headroom. **Take 1 is the more usable take on content**: it contains every scripted line at least once, including "You don't. You fall for what you feel." and "Most studios edit for the door. We edit for the room.", which take 2 lacks entirely. Take 1 faults: lines 1-4 are read twice (0-7.5 s and 8.4-14.9 s); a garbled repeat at 40.8-50 s ("Curiosity, longer colors, bigger effects..."); it says "The eye is the room" twice (72.1 s, 74.2 s) where the script has "The mind is the room"; the close is read twice (81.2 s and 85.8 s); and it ends with a stray "Feel. So, you stopped." Take 2 faults: opening read twice, an extra "not because of the transition" at 15.0 s, "The eye is only the door" out of place at 45.8 s, "Most studios / We edit" missing, and the file restarts the "Right now" section at 73.9 s and cuts off mid-sentence at 91.0 s. A clean 60 s read would have to be assembled phrase by phrase from take 1, and the "mind is the room" line does not exist in either take.

Voice, in technical terms only: single voice, mono, dry (no audible room tail between phrases), even level across phrases, phrase gaps of 0.5 to 1.0 s. The near-silent gaps and identical floor in both files indicate gated or generated audio rather than an untreated room recording.

### Earlier takes in `build/v3/` (for reference)

| File | Duration | Loudness / true peak | Script | Notes |
|---|---|---|---|---|
| `build/v3/take4.mp3` | 58.67 s | -26.9 LUFS / -5.1 dBFS | B ("You're still here. It wasn't the edit...") | single pass, complete; matches `lines4.txt` and `timings.json` |
| `build/v3/take5.mp3` | 53.08 s | -29.3 LUFS / -9.2 dBFS | B | single pass, complete, faster |
| `build/v3/takeA.mp3` | 56.76 s | -26.1 LUFS / -4.1 dBFS | A ("You stopped. Not because of the edit...") | single pass, complete, says "The mind is the room"; "you" said three times at the start |
| `build/v3/takeB.mp3` | 56.03 s | -26.8 LUFS / -3.8 dBFS | A | single pass, complete, says "The mind is the room"; "you" said three times at the start |

Script A is the wording in the two top-level takes. Script B is the wording the previous cut was finally timed to. Other audio: `build/intro.wav` (4.58 s stereo, non-speech), `build/room1-3.wav` (1.8 s room tone each), `build/v3/_s.wav`, `_t.wav` (about 1 s scratch files), `sound_design/sub_hit.wav` (0.2 s low hit).

## 4. The previous cut: structure and script

Sources read: `exports/POWER_shot_list.md`, `build/edl2.json` (63 shots), `build/edl.json`, `build/timings.json`, `build/timings_v2_backup.json`, `build/lines4.txt`, `build/overlays2.json`, `build/overlays.json`, `build/v3/tim*.json`, and `build/make2.py` (read inline, not saved). `_sheets/v2/master3.jpg` shows the assembled cut frame by frame and agrees with the EDL.

"POWER: The Psychological Hook", 60.0 s, 24 fps, 1920x1080, assembled by script into a DaVinci Resolve timeline (picture on V1, words on V2, fades on V3). Frame numbers below are record frames from `edl2.json`.

| # | Time | Section | Picture | VO line (script B, `lines4.txt`, with `timings.json` start) |
|---|---|---|---|---|
| 1 | 0:00-0:03 | Hook | 41 f black with a low sub hit, then a man's eye behind glasses lit by a screen (39 f, slow push-in) | 0.50 "You." / 1.74 "You're still here." |
| 2 | 0:03-0:11 | Not the trick | 7 fast cuts of editing timelines, transitions and VFX reels (21-34 f each) | 3.51 "It wasn't the edit." / 5.23 "It wasn't the transition." / 7.29 "It wasn't the effect somebody paid eighty dollars for." |
| 3 | 0:11-0:16 | Something touched you | 85 f held close-up of a screen reflected in glasses, then 44 f black | 11.27 "Something reached inside you and held you here" / 14.96 "before you could decide." |
| 4 | 0:16-0:29 | Overload montage | 36 brand-ad and creator fragments accelerating 20 > 12 > 8 > 6 > 4 frames (frames 398-694); low drone enters | 16.85 "Right now, millions of videos are begging for your attention." / 20.56 "Faster cuts." / 21.74 "Louder colors." / 23.00 "Bigger effects." / 24.19 "And every one of them makes the same mistake." / 27.00 "They think you choose with your eyes." |
| 5 | 0:29-0:30 | Turn | 39 f black, drone cuts dead | 29.35 "You don't." |
| 6 | 0:30-0:39 | What you feel | four slow shots with one word each on screen: brown eye (52 f), woman's eyes reading [CURIOSITY] (32 f), grey eye [TENSION] (24 f), hand texting at night [FEAR OF MISSING] (45 f), man laughing after effort [RELIEF] (63 f, taken from the Apple Watch ad) | 30.60 "You choose with what you feel." / 32.80 "Curiosity." / 34.09 "Tension." / 35.08 "The fear of missing something." / 36.96 "The quiet relief of being understood." |
| 7 | 0:39-0:45 | Craft | two editor-timeline shots, a 29 f freeze frame, then a blue eye fading to black (58 f) | 39.75 "Every word." / 40.90 "Every second." / 42.16 "Every frame." / 43.39 "Chosen for a reason you'll never see." |
| 8 | 0:45-0:50 | Door / room | return to the opening eye (50 f), then out-of-focus coloured light (46 f) | 45.90 "The eye is only the door." / 48.07 "The mind is the room." |
| 9 | 0:50-0:54 | Most studios | 8 of the montage sources again, desaturated and darkened, 6 f each; then 53 f black | 50.02 "Most studios knock on the door." / 52.36 "We're already in the room." |
| 10 | 0:54-1:00 | End card | 136 f: POWER in crimson, the film's only colour accent | 54.55 "Power." / 55.35 "Not visual hooks." / 56.82 "Psychological ones." (ends 58.43) |

- **Two script versions exist.** Script A (the top-level takes, `takeA/B`, `timings_v2_backup.json`): "You. You stopped. Not because of the edit. Not because of the transition. Not because of the effect somebody paid $80 for. You stopped because something in you was touched. Before you noticed. Right now, millions of videos are fighting for your eyes. Faster cuts. Louder colours. Bigger effects. And every one of them believes the same thing. That you fall for what you see. You don't. You fall for what you feel. Curiosity. Tension. The fear of missing something. The quiet relief of being understood. Every word. Every second. Every frame. There is always a reason underneath. The eye is only the door. The mind is the room. Most studios edit for the door. We edit for the room. Power. Not visual hooks. Psychological ones." Script B is the rewrite in the table above. The shot list still quotes script A for the last lines ("We edit for the room.").
- **Words on screen** (`overlays2.json`, track 2, composite mode 5): CURIOSITY at frame 785 for 32 f, TENSION 817 for 24 f, FEAR OF MISSING 841 for 45 f, RELIEF 886 for 63 f. Style: white, wide letter-spacing, low-centre (the `*_b.png` and `word_*.mov` versions); the first version (`overlays.json`, `text_*.mov`) was small centred DejaVu Sans.
- **Fades** (track 3, mode 4): dip out 6 f at 348, dip in 4 f at 733, dip out 8 f at 941, dip out 14 f at 1084, dip in 6 f at 1150, dip out 10 f at 1186.
- **Sound** per the shot list: voice-over, one low hit on "You.", a low drone that enters at the montage, cuts dead on "You don't." and returns quietly. No music.
- **Version history**: `shots/` + `edl.json` is cut 1 (stock-style clips, prefixes a/c/e/f/l/h/q = ads, creators, editing, flashy, launch, human, quiet). `shots2/` + `edl2.json` is cut 2, which replaced the stock in the montage with real brand ads and creator videos. `shots2/` is missing 17 of the 63 shots the EDL lists (00, 03-05, 07, 08, 10, 12, 14, 44-48 incl. 48b, 52-54): every eye/human/licensed shot plus seven reel and ad shots.
- No rendered export of the film is on the Drive.

## 5. "Licence sheets" (`_sheets/lic_0.jpg` to `lic_3.jpg`)

Looked at all four. They are 6-frame contact sheets labelled `name duration WxH,fps`, nothing else. **Provider: not shown. Licence type: not shown. Licence id / invoice / download receipt: none.** They record that these 54 clips, all 1280x720 or 720x1280, once sat in `licensed/`:

- lic_0: a_dress 16.8 s, a_honey 11.0, a_juice 30.0, a_mascara 28.4, a_red_car_close 12.3, a_red_car_road 7.4, a_skincare 14.8, a_white_car 13.0, a_woman_car 17.1, c_bts_speaker 11.2 (vertical), c_colorful_girl 14.6 (vertical), c_influencer 16.9 (vertical), c_mic 13.4, c_podcast_studio 10.2
- lic_1: c_podcast_talk 15.8, c_podcast_women 12.3, c_tiktok_dance 14.7 (vertical), c_vlogger_face 13.1 (vertical), c_youtuber_studio 14.3, e_big_screen 16.2, e_color_correct 43.3, e_cursor_edit 9.4, e_screen_edit 6.0, e_timelapse_edit 14.4, f_abstract_seq 11.0, f_color_tunnel 6.7, f_cube_tunnel 15.0, f_fireball 11.8
- lic_2: f_fractal 15.0, f_hacker_glitch 12.0, f_neon_lights 10.0 (black frames), f_neon_tunnel 15.0, f_particles 15.0, f_purple_neon3d 3.4, f_screens_anim 12.6, f_static 11.3, f_tv_glitch 119.6, h_app_glasses 10.5, h_eye_tablet 12.6, h_girl_bed_phone 11.7, h_girl_night_msgs 12.0, h_laptop_night 40.0
- lic_3: h_screen_glasses 20.1, h_texting_night 10.4, h_woman_chat 7.1 (vertical), l_circuit 10.3, l_code 18.3, l_devices 5.0, l_smarthome 9.6, l_worldmap 15.0, q_blur_lights 27.8, q_hotel_room 8.4, q_light_leak 8.2 (only 2 frames show picture, matching the truncated file), q_tv_dark 52.6

The content looks like royalty-free stock (generic models, no brands, search-term file names), but that is an inference from the pictures. Treat the set as **unverified** until the client supplies the provider and licence. The other client sheets (`_sheets/bin1_flashy_0.jpg` etc. and `info.txt`) list what the bins used to hold: 13 + 14 + 10 + 16 + 15 + 13 entries (five of them already marked BAD) with durations from 5.8 s to 11.6 min. In `bin5_human`/`bin6_quiet` several files do not match their names (`hands_typing_dark` is a container ship, `woman_face_dark_light` is sea water, `woman_watching_screen` is a lake time-lapse, `face_closeup_moody` is a baby, `contemplative_dark` is banknotes, `dark_abstract` is a cocktail at sunset, `dark_silhouette` is a mosque at night, `slow_dark_texture` is a man with a laptop), which points to automated search-and-download.

## 6. Video catalogue

Every video fetched. Descriptions come from looking at the overview sheets `progress/drive_shots2_A/B.jpg`, `drive_shots_A/B.jpg`, `drive_bins_licensed_overlays.jpg` and the per-clip sheets in `/dev/shm/cf/_sheets_mine/`. Real people are described, not named, unless the file name or on-screen text names them.

### `shots2/` (latest cut, 49 fragments, all 1920x1080 24 fps H.264, no audio)

| Path (under /dev/shm/cf/) | Duration | Res | fps | Audio | What is in it | Brand / logo / product / real person | Burned-in text or watermark |
|---|---|---|---|---|---|---|---|
| `shots2/01_editing_showreel.mp4` | 1.42 s (34 f) | 1920x1080 | 24 | no | Screen recording of an editing-software timeline with a circular presenter webcam inset | third-party tutorial/reel; presenter face visible in inset | burned-in caption "WITH NO PLUGINS" |
| `shots2/02_smooth_transitions.mp4` | 0.88 s (21 f) | 1920x1080 | 24 | no | Two people on a dark fireside interview set, then a cut to a wok over flame | third-party reel; two faces visible | red graphic "COO..." on last frames |
| `shots2/06_ae_showreel.mp4` | 1.17 s (28 f) | 1920x1080 | 24 | no | Red neon title "VFX" on black, dissolving out | third-party showreel title card | all text |
| `shots2/09_mrbeast_short.mp4` | 0.83 s (20 f) | 1920x1080 | 24 | no | Creator at a desk with a MacBook, gesturing; animated list graphic and channel mascot logo | third-party creator content (file name attributes it to MrBeast); identifiable real person; Apple logo on laptop; YouTube icon | on-screen graphic "Top Recent Videos" |
| `shots2/11_figma_launch.mp4` | 0.83 s (20 f) | 1920x1080 | 24 | no | Yellow card, heavy black type typing on: "FINAL_FINAL_FINAL_RD99 NVM_FINAL_3AM_" | brand launch film graphic (file name: Figma) | all text |
| `shots2/13_food_creator.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Man in a cap talking to camera at a desk with a MacBook | third-party creator; identifiable real person; Apple logo | none |
| `shots2/15_stripe_launch.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Two presenters on a keynote stage | Stripe keynote: "stripe" logo on screen; named real people | lower-third "John Collison | Cofounder and President, Stripe" |
| `shots2/16_ig_product_ads.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Young woman in profile by a window, period styling | from a luxury-brand ad (client sheet of the source ends on a DIOR logo); actor face | none in this fragment |
| `shots2/17_talking_head_tiktok.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Man in glasses and cap talking into a mic, dark studio | third-party creator; identifiable real person | none |
| `shots2/18_coca_cola_ad.mp4` | 0.33 s (8 f) | 1920x1080 | 24 | no | Illuminated red Christmas truck on a snowy road past lit trees (CG) | Coca-Cola Christmas ad imagery (the truck is a brand icon) | none legible |
| `shots2/19_podcast.mp4` | 0.33 s (8 f) | 1920x1080 | 24 | no | Bald man in a suit speaking on a stage, blue curtain | third-party talk (client sheet of the source shows TEDxMileHigh and a sponsor card); identifiable real person | none in this fragment |
| `shots2/20_porsche_ad.mp4` | 0.33 s (8 f) | 1920x1080 | 24 | no | Grey SUV driving a mountain road, front three-quarter | Porsche ad: crest on bonnet, German plate "S GO 6103" | plate text |
| `shots2/21_editing_reel2.mp4` | 0.33 s (8 f) | 1920x1080 | 24 | no | Aerial of a coastal city at sunset | third-party editing reel | burned-in title "MOTION TRACKING" |
| `shots2/22_perfume_ad.mp4` | 0.33 s (8 f) | 1920x1080 | 24 | no | Man in white T-shirt, arms outstretched, dark background | from a fragrance ad (client sheet of the source ends on a Dior bottle); recognisable actor | none |
| `shots2/23_app_demo_tiktok.mp4` | 0.33 s (8 f) | 1920x1080 | 24 | no | SaaS calendar UI mock floating on a purple gradient | app promo (client sheet of the source shows "INFINITY / startinfinity.com") | UI text "Calendar View" |
| `shots2/24_samsung_ad.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Close-up of a young person in profile, warm light | from a Samsung Galaxy AI ad (per file name and client sheet); actor face | none |
| `shots2/25_ali_abdaal_short.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Parchment-textured card with the number "1737" underlined in yellow; soft, blown up from a 360x640 vertical | third-party creator short (file name attributes it to Ali Abdaal) | burned-in number/graphic |
| `shots2/26_apple_watch_ad.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Shirtless man in sunglasses running through a water splash on a beach | from an Apple Watch ad; actor | none |
| `shots2/27_motion_design.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Green line illustration of a person leaning back at a desk, white background | brand animation; "taxfix.it" logo top right | logo text |
| `shots2/28_sony_ad.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Two PS5 consoles with controllers on grey | Sony PlayStation 5 ad; product | "SAME IMMERSIVE POWER." |
| `shots2/29_fashion_reel.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | B&W portrait of a woman with a bob and a long earring | third-party fashion film; model face | none |
| `shots2/30_tiktok_viral_ads_comp.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | CG polar bear standing on a city street among pedestrians | cola-brand ad mascot (client sheet of the source shows cola cans) | none |
| `shots2/31_drone_edit.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Aerial of orange desert dunes | third-party creator drone footage; no brand, no people | none |
| `shots2/32_car_commercial.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Rear of a dark car with pink sequential arrow tail-lights | car ad (client sheet of the source shows a pony badge, Ford Mustang) | legal small print "Professional driver on closed course. Do not attempt." |
| `shots2/33_gym_motivation_comp.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Muscular torso in a white tank top, fists together, face out of frame | third-party social compilation | none |
| `shots2/34_product_animation.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | B&W macro of a watch dial | Rolex: crown logo and "ROLEX ... PERPETUAL" on dial | dial text |
| `shots2/35_travel_tiktok_comp.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Eiffel Tower lit at dusk over the Paris skyline, beam on | third-party travel compilation; landmark (its night lighting is itself rights-managed) | none |
| `shots2/36_lifestyle_ad.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Top-down of a cluttered study desk, hands on a book | from a brand ad; no logo visible in this fragment | none |
| `shots2/37_podcast_reels_comp.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | 3D studio microphone shattering on a teal/purple split background | third-party motion template | faint repeated "PODCAST" pattern |
| `shots2/38_product_launch.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Orange juice pouring into a glass on an orange-red set | drink-brand ad (client sheet of the source shows a "go good" can) | faint embossed text on glass |
| `shots2/39_music_video_edit.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Person in a white shirt behind billowing translucent fabric | third-party music video (client sheet of the source shows artist credits); performer | none |
| `shots2/40_ai_product_launch.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Blue round microphone-with-sparkle button and a hand cursor on a pale gradient | AI product UI promo (a real product launch film) | icon only |
| `shots2/41_tiktok_edits_comp.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Young man with dark hair against a brick wall, soft/low-res crop of a vertical clip | third-party social clip (client sheet of the source shows TikTok and InShot watermarks); identifiable person | none in the crop |
| `shots2/42_color_grading_reel.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Woman in a yellow dress holding a toy blaster | third-party reel; face visible | burned-in red title "#NEMSWORLD" |
| `shots2/43_ig_reels_compilation.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Tokyo train platform with vending machines and commuters | third-party reel; shop/vending signage | burned-in yellow title "TOKYO" |
| `shots2/49_talking_head_tiktok.mp4` | 1.17 s (28 f) | 1920x1080 | 24 | no | Screen recording of an editing timeline with the presenter in the viewer | third-party creator tutorial; identifiable real person | UI text |
| `shots2/50_tech_review_short.mp4` | 1.25 s (30 f) | 1920x1080 | 24 | no | Editing timeline with a vertical video of a shirtless person in the preview | third-party creator content; person visible | overlay text "Day 5" with a green tick animating in |
| `shots2/51_speed_ramp_tiktok.mp4` | 1.21 s (29 f) | 1920x1080 | 24 | no | Freeze frame of Adobe Premiere Pro: red sports car in both monitors, round webcam inset of the presenter (held still for 29 frames) | third-party tutorial; Premiere Pro UI; Toyota badge on the car; presenter face | UI text, clock/menu bar |
| `shots2/55_nike_ad.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Desaturated, darkened: woman's face emerging from black, light swoosh-shaped mark on her top | from a Nike ad; athlete/actor face | none |
| `shots2/56_apple_ad_test.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Desaturated: two men in uniform shirts, smoke plume behind | from a brand film (file name: Apple); actors | none |
| `shots2/57_mrbeast_short.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Desaturated: creator at a desk with a laptop | third-party creator (file name: MrBeast); identifiable real person | none |
| `shots2/58_coca_cola_ad.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Desaturated: two CG retriever puppies at a window with Christmas lights | from the Coca-Cola Christmas ad | none |
| `shots2/59_jordan_ad.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Desaturated: person in a cap and jacket seen from behind in a hall | from a Jordan (Nike) ad | none |
| `shots2/60_figma_launch.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Stylised 3D room of coloured tiles with a floating design-tool toolbar window | brand launch film (file name: Figma) | UI icons |
| `shots2/60b_figma_launch.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Same shot as 60, alternate render (the version the EDL uses) | as 60 | UI icons |
| `shots2/61_premiere_reel.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | B&W BMX rider on a concrete structure | third-party editing reel | burned-in label "Before" |
| `shots2/62_editing_reel2.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | B&W woman on a phone between brush-stroke title panels | third-party editing reel; face visible | burned-in titles "CHARACTER INTRODUCTION" |
| `shots2/62b_editing_reel2.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Same shot as 62, darker regrade (the version the EDL uses) | as 62 | as 62 |
| `shots2/99_power_endcard_v2.mp4` | 5.67 s (136 f) | 1920x1080 | 24 | no | Black card: "POWER" in crimson letter-spaced caps, then "NOT VISUAL HOOKS. PSYCHOLOGICAL ONES." fades in beneath | client's own brand end card | all text |

### `shots/` (first cut, 38 fragments, all 1920x1080 24 fps H.264, no audio)

| Path (under /dev/shm/cf/) | Duration | Res | fps | Audio | What is in it | Brand / logo / product / real person | Burned-in text or watermark |
|---|---|---|---|---|---|---|---|
| `shots/01_e_cursor_edit.mp4` | 0.92 s (22 f) | 1920x1080 | 24 | no | Over-the-shoulder macro of a monitor running an editing app with a food clip; macOS dock visible | stock-style clip matching a licensed/ file name; no brand; app UI and dock icons visible | UI text |
| `shots/08_l_devices.mp4` | 1.00 s (24 f) | 1920x1080 | 24 | no | Isometric neon animation of phones, chips and chart panels on a dark grid | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/10_a_honey.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Macro of a honey dipper turning in honey | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/11_c_podcast_women.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Woman speaking into a podcast mic in a wood-panelled studio, coffee cup | stock-style clip matching a licensed/ file name; no brand; model face | none |
| `shots/13_a_red_car_close.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Macro pan over a red car body: fuel cap and tail light | stock-style clip matching a licensed/ file name; no brand; no badge visible | none |
| `shots/14_e_color_correct.mp4` | 0.50 s (12 f) | 1920x1080 | 24 | no | Defocused macro of colour-correction sliders on a monitor | stock-style clip matching a licensed/ file name; no brand; generic UI | UI text |
| `shots/15_f_cube_tunnel.mp4` | 0.38 s (9 f) | 1920x1080 | 24 | no | CG flight through a tunnel of dark cubes with orange and white lights | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/16_a_juice.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Orange juice pouring into a glass beside cut oranges on white | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/17_c_podcast_talk.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Long-haired man talking with his hands under a studio mic | stock-style clip matching a licensed/ file name; no brand; model face | none |
| `shots/19_l_smarthome.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Person in a white shirt holding a phone showing a smart-home "ON" control | stock-style clip matching a licensed/ file name; no brand; generic app UI | UI text |
| `shots/20_a_woman_car.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Woman in sunglasses in a car at night, blue and pink light | stock-style clip matching a licensed/ file name; no brand; model face | none |
| `shots/21_f_fireball.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | CG fireball on black | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/22_e_screen_edit.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Monitor showing editing software with a food clip and a colour wheel | stock-style clip matching a licensed/ file name; no brand; app UI | UI text |
| `shots/23_a_dress.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Model in a patterned dress standing in a boutique between clothes rails | stock-style clip matching a licensed/ file name; no brand; model face | none |
| `shots/24_f_screens_anim.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Wall of tiny retro screens and test patterns on black | stock-style clip matching a licensed/ file name; no brand | tiny numerals |
| `shots/25_l_circuit.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | CG macro of a circuit board, blue with amber components | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/26_a_mascara.mp4` | 0.38 s (9 f) | 1920x1080 | 24 | no | Macro of an eye with turquoise eyeshadow and blue mascara | stock-style clip matching a licensed/ file name; no brand; model eye only | none |
| `shots/27_f_purple_neon3d.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Magenta neon dot tunnel | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/28_c_mic.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Macro of a studio microphone, warm bokeh | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/29_f_fractal.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | CG cosmic vortex with a bright core | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/30_a_skincare.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Woman at a vanity with a ring light and rows of skincare bottles | stock-style clip matching a licensed/ file name; no brand; model face; product labels too small to read | none |
| `shots/31_l_code.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | JavaScript on a dark editor with an autocomplete pop-up | stock-style clip matching a licensed/ file name; no brand | code text |
| `shots/32_f_abstract_seq.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Orange kaleidoscope pattern | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/33_e_timelapse_edit.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Hands at a keyboard in front of two monitors running editing software | stock-style clip matching a licensed/ file name; no brand; app UI | UI text |
| `shots/34_f_particles.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Fire and ember particles on black | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/35_a_red_car_road.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Red sports car on a winding road at dusk, from behind | stock-style clip matching a licensed/ file name; no brand; make not legible | none |
| `shots/36_l_worldmap.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Digital particle world map over a grid floor | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/37_f_hacker_glitch.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Hooded figure with a red glitch where the face would be | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/38_e_big_screen.mp4` | 0.25 s (6 f) | 1920x1080 | 24 | no | Silhouette of a person in front of a large editing monitor | stock-style clip matching a licensed/ file name; no brand; app UI | UI text |
| `shots/41_dark_grey_eye_closeup.mp4` | 1.00 s (24 f) | 1920x1080 | 24 | no | Macro of a grey-brown eye (the bin6_quiet eye close-up) | stock-style eye macro from bin6_quiet; no brand | burned-in small "TENSION" over the pupil |
| `shots/44_e_cursor_edit.mp4` | 1.17 s (28 f) | 1920x1080 | 24 | no | Same set-up as 01_e_cursor_edit, later section | stock-style clip matching a licensed/ file name; no brand; app UI and dock icons | UI text |
| `shots/45_e_timelapse_edit.mp4` | 1.25 s (30 f) | 1920x1080 | 24 | no | Same set-up as 33_e_timelapse_edit, longer | stock-style clip matching a licensed/ file name; no brand; app UI | UI text |
| `shots/46_e_screen_edit.mp4` | 1.21 s (29 f) | 1920x1080 | 24 | no | Same set-up as 22_e_screen_edit, longer | stock-style clip matching a licensed/ file name; no brand; app UI | UI text |
| `shots/50_f_neon_tunnel.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Desaturated neon square tunnel | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/51_a_white_car.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Desaturated: white muscle car cornering at sunset, front three-quarter | stock-style clip matching a licensed/ file name; no brand; the grille/shape reads as a Ford Mustang | none |
| `shots/52_c_podcast_studio.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Desaturated: man and woman in headphones at a podcast desk, brick wall | stock-style clip matching a licensed/ file name; no brand; model faces | none |
| `shots/54_a_honey.mp4` | 0.17 s (4 f) | 1920x1080 | 24 | no | Desaturated honey macro | stock-style clip matching a licensed/ file name; no brand | none |
| `shots/99_power_endcard.mp4` | 5.33 s (128 f) | 1920x1080 | 24 | no | Near-black card with very small centred text (first end-card version) | client's own | tiny "POWER / Not visual hooks. Psychological ones." |

### Bins, licensed, overlays (files with a picture stream)

| Path (under /dev/shm/cf/) | Duration | Res | fps | Audio | What is in it | Brand / logo / product / real person | Burned-in text or watermark |
|---|---|---|---|---|---|---|---|
| `bin2_ads/sony_ad.mp4` | 20.84 s (1249 f) | 1280x720 | 60 | yes (opus) | PS5 console ad: dark light-streak open, two consoles and controllers, end card on blue. The only bin file with picture and sound together | Sony PlayStation: PS5 logos and product | "SAME IMMERSIVE POWER. NEW SLIMMER SIZE.", "PLAY HAS NO LIMITS." |
| `bin2_ads/sony_ad.f398.mp4` | 20.82 s (- f) | 1280x720 | 60 | no | Same picture as sony_ad.mp4, video-only stream | as sony_ad.mp4 | as sony_ad.mp4 |
| `bin4_creator/creator_vlog.f398.mp4` | 58.77 s (- f) | 1280x534 | 23.976 | no | Dark, moody phone-alarm morning sequence: phone on a bedside, person sitting up, lock screen "09:02", title card "morning". Video-only stream, 2.40:1 | third-party creator vlog (yt-dlp format file) | lock-screen text, burned-in title "morning" |
| `bin4_creator/podcast_reels_comp.f397.mp4` | 12.50 s (- f) | 854x480 | 30 | no | 3D microphone motion graphic shattering and reassembling on teal/purple. Video-only stream, 480p | third-party motion template | "PODCAST", "PODCAST CONTENT", "BEST STORIES" |
| `licensed/q_light_leak.mp4` | 8.24 s (247 f) | 1280x720 | 29.97 | no | Dim blue-white bokeh light leak drifting on black. FILE IS TRUNCATED: only 82 of 247 frames (about 2.7 s) decode | no brand, no people | none |
| `overlays/text_TENSION.mov` | 1.00 s (24 f) | 1920x1080 | 24 | no | Small white "TENSION" centred on transparent (ProRes 4444 with alpha), 24 frames | client-made overlay | all text |
| `overlays/word_TENSION.mov` | 1.00 s (24 f) | 1920x1080 | 24 | no | Letter-spaced "TENSION" low-centre fading in and out on black (ProRes 422, meant for screen/add blend), 24 frames | client-made overlay | all text |
| `overlays/dip_in_4f.mov` | 0.17 s (4 f) | 1920x1080 | 24 | no | Full-frame grey ramp used as a dip-to/from-black matte (blend-mode transition) | client-made utility | none |
| `overlays/dip_in_6f.mov` | 0.25 s (6 f) | 1920x1080 | 24 | no | Full-frame grey ramp used as a dip-to/from-black matte (blend-mode transition) | client-made utility | none |
| `overlays/dip_out_10f.mov` | 0.42 s (10 f) | 1920x1080 | 24 | no | Full-frame grey ramp used as a dip-to/from-black matte (blend-mode transition) | client-made utility | none |

### Bin files with no picture (audio-only Opus, the sound of third-party videos)

| Path | Duration |
|---|---|
| `bin1_flashy/ae_showreel.f251.webm` | 59.4 s |
| `bin1_flashy/color_grading_reel.f251.webm` | 53.2 s |
| `bin1_flashy/editing_reel2.f251.webm` | 39.7 s |
| `bin1_flashy/motion_design.f251.webm` | 38.8 s |
| `bin1_flashy/smooth_transitions.f251.webm` | 42.5 s |
| `bin2_ads/apple_ad_test.f251-7.webm` | 68.2 s |
| `bin2_ads/apple_watch_ad.f251.webm` | 60.1 s |
| `bin2_ads/bmw_ad.f251.webm` | 45.0 s |
| `bin2_ads/car_commercial.f251.webm` | 40.8 s |
| `bin2_ads/coca_cola_ad.f251.webm` | 60.0 s |
| `bin2_ads/ig_product_ads.f251.webm` | 30.0 s |
| `bin2_ads/jordan_ad.f251.webm` | 60.2 s |
| `bin2_ads/lifestyle_ad.f251.webm` | 60.1 s |
| `bin2_ads/nike_ad.f251.webm` | 60.1 s |
| `bin2_ads/perfume_ad.f251.webm` | 45.0 s |
| `bin2_ads/samsung_ad.f251.webm` | 35.0 s |
| `bin2_ads/sony_ad.f251.webm` | 20.8 s |
| `bin2_ads/tiktok_viral_ads_comp.f251.webm` | 30.1 s |
| `bin3_launch/app_demo_tiktok.f251-12.webm` | 19.1 s |
| `bin3_launch/product_animation.f251.webm` | 19.0 s |
| `bin3_launch/product_launch.f251.webm` | 19.8 s |
| `bin3_launch/startup_pitch_video.f251-12.webm` | 19.1 s |
| `bin4_creator/creator_vlog.f251.webm` | 58.8 s |
| `bin4_creator/fashion_reel.f251.webm` | 23.7 s |
| `bin4_creator/fitness_creator.f251.webm.part` | 45.0 s |
| `bin4_creator/podcast_reels_comp.f251.webm` | 12.5 s |

### Stills and graphics

- `text_cards/power_endcard.png`, `power_mark_only.png`: 1920x1080 black, very small centred "POWER" in red (and "Not visual hooks. Psychological ones." in white). First-version cards; the type is far too small to read at normal size.
- `text_cards/curiosity.png`, `tension.png`, `fear_of_missing.png`, `relief.png`: same style, tiny centred white word on black.
- `overlays/CURIOSITY.png`, `TENSION.png`, `FEAR_OF_MISSING.png`, `RELIEF.png`: white text on transparent. `*_b.png`: the word in white, wide letter-spaced caps, low-centre on black (the style the final cut used).
- `overlays/vignette.png`: soft elliptical vignette matte (white centre, grey corners).
- `build/freeze.png`: 1280x720 frame of a monitor running editing software with a food clip (from the stock-style `e_screen_edit`). `build/freeze51.png`: 1280x720 frame of a third-party Premiere Pro tutorial with the presenter's webcam inset and a red Toyota sports car.

## 7. What's usable

**Client's own material (clean):**
- `shots2/99_power_endcard_v2.mp4` and `shots/99_power_endcard.mp4`, all of `text_cards/`, all of `overlays/` (words, vignette, dip/fade mattes). These are simple enough that rebuilding them at full quality is easier than reusing them.
- The script (both versions), the shot list, the EDL and timings.
- The voice-over takes, subject to the client confirming how the voice was produced and that they hold the rights to it. `build/v3/takeA.mp3` or `takeB.mp3` are the cleanest complete reads of script A; `take4.mp3` of script B.
- `sound_design/sub_hit.wav`, `build/room1-3.wav`, `build/intro.wav` (origin not documented; all trivially replaceable).

**Stock-style, brand-free, but licence NOT evidenced (usable only once the client shows the licence):**
- All of `shots/` except the two called out below: honey, juice, mascara eye, red car, skincare, dress, podcast studio/mic shots, editing-screen shots, CG tunnels/fireball/particles/fractal, circuit, code, world map, devices, smart home. Caveat: they exist only as 4-30 frame fragments upscaled from 720p; the full-length sources are not on the Drive.
- `licensed/q_light_leak.mp4` (truncated to about 2.7 s).
- Watch within this group: the editing-screen shots (`01/44_e_cursor_edit`, `14_e_color_correct`, `22/46_e_screen_edit`, `33/45_e_timelapse_edit`, `38_e_big_screen`) show third-party software UI; `51_a_white_car` shows a recognisable production car; several show model faces, which is normal for stock but depends on the licence including a model release.

**Third-party brand advertising (not the client's, not licensed here; do not use):**
- `shots2/`: 16_ig_product_ads (Dior), 18 and 58_coca_cola_ad, 20_porsche_ad, 22_perfume_ad (Dior), 24_samsung_ad, 26_apple_watch_ad, 28_sony_ad (PlayStation), 30_tiktok_viral_ads_comp (cola polar bear), 32_car_commercial (Ford), 34_product_animation (Rolex), 36_lifestyle_ad, 38_product_launch ("go good"), 55_nike_ad, 56_apple_ad_test, 59_jordan_ad.
- Brand launch films and product promos: 11, 60, 60b_figma_launch, 15_stripe_launch (named Stripe founders on stage), 23_app_demo_tiktok (Infinity), 27_motion_design (taxfix), 40_ai_product_launch.
- `bin2_ads/sony_ad.mp4`, `sony_ad.f398.mp4`, and every `bin2_ads/*.f251.webm` (the ads' soundtracks, including their music).
- The previous cut's "relief" shot (the laughing man) was lifted from the Apple Watch ad; it is in the EDL but not in `shots2/`.

**Third-party creators' content (not the client's; real, identifiable people; do not use):**
- `shots2/`: 01_editing_showreel, 02_smooth_transitions, 06_ae_showreel, 09 and 57_mrbeast_short, 13_food_creator, 17 and 49_talking_head_tiktok, 19_podcast (a TEDx talk), 21, 62, 62b_editing_reel2, 25_ali_abdaal_short, 29_fashion_reel, 31_drone_edit, 33_gym_motivation_comp, 35_travel_tiktok_comp, 37_podcast_reels_comp, 39_music_video_edit, 41_tiktok_edits_comp, 42_color_grading_reel, 43_ig_reels_compilation, 50_tech_review_short, 51_speed_ramp_tiktok, 61_premiere_reel.
- `bin4_creator/creator_vlog.f398.mp4`, `podcast_reels_comp.f397.mp4`, all `bin1_flashy`, `bin3_launch`, `bin4_creator` `*.f251.webm` audio, and `build/freeze51.png`.

**Neutral (no brand, no identifiable person, no text), by picture content:**
- From `shots/`: 10 and 54_a_honey, 16_a_juice, 13_a_red_car_close, 15_f_cube_tunnel, 21_f_fireball, 24_f_screens_anim, 25_l_circuit, 26_a_mascara (eye only), 27_f_purple_neon3d, 28_c_mic, 29_f_fractal, 32_f_abstract_seq, 34_f_particles, 36_l_worldmap, 37_f_hacker_glitch, 50_f_neon_tunnel, 08_l_devices, 31_l_code. Neutral in content only; the licence question above still applies.
- From `shots2/`: only 31_drone_edit (dunes) is free of brands, people and text, and it is still a third-party creator's footage.

**Bottom line for the new film:** nothing on the Drive can carry a 60 s film at delivery quality. The reusable assets are the script, the structure, the VO (after assembly or a re-record) and the POWER end-card design. Picture has to come from newly licensed or newly made material, or from the original full-length stock files if the client can supply them together with the licence.
