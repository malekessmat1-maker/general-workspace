# v5 "DAY ONE": build notes

## Why a new concept
v4 put feelings into captions over strangers' cars, with sci-fi HUD graphics: no one car, no owner, no story. v5 shows one car's life and hits the one moment every owner has had, the first chip.

## The device
A big odometer-style DAY counter: white tabular digits (Inter Display Regular, drawn into fixed cells) with a gold "DAY" label.
- The digits roll the way a real odometer does: a higher place turns only while the lower places go from 9 to 0. A new leading digit rolls in from blank, and the layout widens smoothly. A comma appears at 1,000.
- Each digit column gets a vertical motion blur scaled to its speed, so at full race the units smear while the higher places stay legible.
- Step rolls land with a slight mechanical overshoot. The 1,825 landing ends in a damped bounce.
- Home position is top-left (digits about 180 px). On black the counter moves to the centre at full size (260 px).
- Every landing is a real mechanical click (Pixabay 615150), plus a quiet tick for each number change while it rolls.

## Story beats
- Cold open on black: two key-fob chirps, the engine cranks and catches, DAY 1 fades in at the centre, then the dial (Mixkit 64) wakes.
- Day 1: headlights wake (49), with only engine idle and no music: "You didn't even turn the radio on."
- Day 1 night drive (50989). The piano starts here.
- Day 2: garage (74) with "2:14 AM" under the counter.
- Day 6: the car alone in the big empty garage (66).
- Day 14: hand polish (Pixabay 41085).
- Day 30: paint macro (63).
- Day 112, in a cold grade:
  - The music cuts dead. Truck ahead (52450), then gravel (58111) with pebble pings getting closer.
  - The v2 stone-impact CG; the picture cuts to black on contact and the audio is truly silent.
  - DAY 112 returns large at the centre over faint rain on the roof, with three lines on black.
- The turn: "Unless it never comes." The counter snaps back to DAY 1. On the next downbeat the strings come back in.
- The montage is cut every two beats (117.45 bpm): rain, gravel, trucks, rain, then the v2 heal CG (13 beats) with "Self-healing. It forgets the scratch.", then car wash, Tokyo, night road.
  - Meanwhile the counter races from 1 to 1,825 and lands hard, with a click, on the cut to the hero car (50).
- "Still looks like Day 1." The strings fall away here.
- Two claims cards, then "Keep it Day 1." over the same headlight as the opening, then the v2 logo and end card.

## Readability
- Every line: hold = max(2.6 s, 1.0 s + 0.12 s per character), 0.25 s in and 0.25 s out, one line at a time.
- Lines on a picture: 108 px Inter Display SemiBold with a bottom scrim and drop shadow.
- Lines on black: 100 px.
- Claims: 76 px, tracked.
- The sign-off: 150 px.

## Pipeline
- `src-v5/film5.py timeline` writes `timeline.json` (shots, captions, counter clicks, rolls, marks). Then `film5.py OUT.mp4 T0 T1` renders four chunks in parallel, which are concatenated.
- `src-v5/mix5.py timeline.json mix.wav` builds the audio from the same timeline. It imports `film5.cval` so the odometer ticks follow the drawn digits exactly.
- Loudness is normalised to −14 LUFS, then limited to a −3 dBTP ceiling before AAC.
- QC: `src-v4/qc4.py` / `src/qc_flash.py` (flashes per second), pyloudnorm, plus a 1 fps contact sheet and full-res stills of every line.

## QC (final)
- Master `exports/TAKAI_launch_v5_16x9.mp4`: 1920x1080, 30 fps, 3314 frames, 110.47 s, about 37 Mbps (513 MB). Loudness −14.01 LUFS, true peak −3.36 dBTP. Most flashes in any 1 s window: 2.0.
- Share `exports/TAKAI_launch_v5_16x9_share.mp4`: 92.5 MB. Loudness −14.02 LUFS, true peak −3.34 dBTP. Most flashes in any 1 s window: 2.0.
- Checked by eye: a 1 fps contact sheet and full-res stills of all 14 lines.
- The two claims cards were re-rendered after the first pass: the first card ran edge to edge. They are now wrapped to a 1300 px measure, and the second card breaks at the "·". The fix was patched into the master with one CRF 14 re-encode.
- Length: 110.5 s, well over the 65–75 s target. The 14 scripted lines alone need about 77 s of hold plus fades under the reading rule, before the cold open, the Day 112 sequence, the montage and the logo.
