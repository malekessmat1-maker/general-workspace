# TAKAI launch film v4 "THE OWNER'S MIND": build notes

v4 responds to the client's feedback on v3: "push even further and give me a chance to read, the words disappear too quickly". It runs 88.3 s at 1920x1080, 30 fps, 16:9 full frame.

## Readability (the main change)
- **Timeline from reading time.** `film4.py` now builds the timeline from reading time instead of fixed cut points. Each caption holds fully on screen for `max(2.4 s, 0.9 s + 0.12 s × characters)`, plus a 0.25 s animate-in and a 0.25 s animate-out. The shot is cut around the caption.
- **Scan labels.** Each label ("THE DOOR — 34 CM AWAY") gets its own reading time after its ring locks. The scan only ends when every label has been held for that time.
- **One caption at a time.** The scan labels are labels, not captions.
- **Bigger type.** English lines use InterDisplay SemiBold at 108 px (v3 used Light at 64 px) and wrap to two lines above 1680 px. Hero lines are 150 px Medium. Claims are 84 px. The Japanese line above is gold Shippori Mincho at 34 px.
- **Legibility on bright plates.** Every caption has a soft drop shadow and a bottom (or centre) scrim.
- **The silence beat.** "We know." holds 3.0 s and "We think about it too." holds 4.0 s, with 1.1 s of black between them.

## Pushed further
- **Multi-ring scans.** Several rings lock in sequence, each with a label and a readout:
  - THE DOOR, 34 CM AWAY
  - THE TRUCK, 18 M AHEAD, plus THE GRAVEL, 112 KM/H
  - THE BRUSH, 1,200 RPM, plus THE GRIT, 0.1 MM

  These are the owner's imagined numbers, not product claims. The world outside the rings drains to grey.
- **Heartbeat pulse.** The heartbeat schedule is shared by picture and sound: 64 bpm in act 1, accelerating from 84 to 150 bpm through act 2, and 60 bpm in the turn. Each beat squeezes the vignette.
- **"Again."** An obsessive rewind: the door, truck, brush and eye shots each play backwards at 2x in 0.85 s loops, with a held frame every 5 frames as a stutter. Under it is a real camera-shutter burst played backwards.
- **The turn.** After the silence, one last ring locks on THE MARK (0.2 MM) on the red paint. The ring then breaks into 12 arcs that fly apart, colour floods back warm, and the film cuts to the heal.
- **Weak shots replaced:**
  - The garage shot now uses the lit part of Mixkit 66 (from 8.6 s).
  - The brush scan now uses a sharp Pixabay 30421 shot.
  - No ≥1080p landscape hand-wash or door-ding clip exists on Mixkit or Pixabay, and Coverr search is not reachable, so the v3 door clip stays.
- **Sound:**
  - Every lock gets a real mechanical shutter click plus a low thump.
  - The music swells into the cut. A car-door slam peaks exactly on the cut frame and is chopped after 60 ms, followed by digital silence.
  - The warm track's first downbeat (src 17.50 s) lands on the "Breathe." cut at 56.60.
  - The tinnitus effect (7048, licence unclear) is gone.

## Pipeline (`src-v4/`)
- `film4.py`:
  - `python3 film4.py timeline OUT.json` writes the computed timeline (captions, locks, heartbeats, flashes, marks).
  - `python3 film4.py OUT.mp4 T0 T1` renders a range. The film was rendered in 4 parallel ranges and concatenated.
- `mix4.py TIMELINE.json OUT.wav` builds the mix from the same timeline: −14 LUFS, true peak ≤ −2 dBTP before AAC.
- `qc4.py VIDEO OUTDIR` produces the contact sheet, flash count, loudness, true peak and the near-static detector.

## QC (final)
- Master `exports/TAKAI_launch_v4_16x9.mp4`: 1920x1080, 30 fps, 2648 frames, 88.27 s, ~44 Mbps (487 MB). Loudness −14.03 LUFS, true peak −2.79 dBTP. Most flashes in any 1 s window: 2.0.
- Share `exports/TAKAI_launch_v4_16x9_share.mp4`: 94 MB. Loudness −14.07 LUFS, true peak −2.51 dBTP. Most flashes in any 1 s window: 2.0.
- Near-static stretches: the deliberate black silence beats ("We know.", "We think about it too.") and the end card hold.
- Checked by eye: a 1 fps contact sheet and full-res stills of every caption, scan label and claim card. All are legible, and none sits on a face.
