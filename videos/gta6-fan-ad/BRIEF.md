---
workflow: general-video
flow: automation
storyboard: no
message: "Five stars: Vice City escalates from golden calm to full chaos, then the title lands."
destination: youtube
aspect: 1920x1080
fps: 24
language: en
length: 15s
angle: escalation-montage
---

## Intent

An UNOFFICIAL 15-second fan-concept ad for GTA VI. The user's words: "realistic, creative,
professional, and cook". The user is unavailable, so every creative call is made here.

Concept "FIVE STARS": a wanted-level HUD of five original stars (top right) is the rhythm
device. Each star lights on a beat and the edit escalates with it: golden-hour calm, neon
night, pursuit, chaos, SLAM, true black and silence, then an original sunset-gradient
"VI / VICE CITY" title, the date and a disclaimer.

## Assets

- No user assets. Footage: Mixkit Free-licence stock only (logged in CREDITS.md).
- Music + SFX: synthesised from scratch with numpy (scripts/make_track.py).

## Customizations

- 2.39:1 letterbox through the montage, teal-magenta-sunset grade, film grain, halation on
  neon, generated light leaks and anamorphic flares, whip pans with motion blur, chromatic
  aberration hits and camera shake in the chaos beat.
- Audio: original ~140 BPM half-time synthwave/trap, star pings, whooshes, star-5 impact, true
  silence, title hit with reverb tail. Mix -14 LUFS, true peak <= -1 dBTP, AAC. Stock muted.

## Notes

- Legal guardrails: no Rockstar/GTA footage, screenshots, music, logo art or fonts; nothing
  scraped from Rockstar sites. Title treatment is our own typography (bold condensed sans,
  sunset gradient, neon), evoking the vibe without copying the official logo.
- End card carries "Unofficial fan concept. Not affiliated with Rockstar Games." and the date
  "11.19.26" (reported in press, not confirmed; flagged in the report).
- No celebrities or identifiable people as the focus; police lights blurred, no officers.
- Output: gta6-fan-ad.mp4, exactly 15.0 s, < 20 MB, render with <= 2 workers.
