# SFX placement + skip report (client pack engine, seed 11)

Accepted 3 / 3 events; overlaps detected: 0.

| frame | event | category | asset | start ms | gain dB | evidence |
|---:|---|---|---|---:|---:|---|
| 503 | e01_f0503 | popup | popup_01 | 16747 | -9 | beat 5: the strip stops; the calibration ticks and the CUT label snap on at the hairline |
| 595 | e02_f0595 | caption | caption_01 | 19813 | -13.34 | beat 6: the caption word "word." snaps on in the clip and on the caption track |
| 766 | e03_f0766 | popup | popup_02 | 25513 | -9 | beat 8: the CHECKED / POWER seal presses in |

## Skipped by the engine (logged, not hidden)

| event | reason | evidence |
|---|---|---|

The soft ticks on the six strike-throughs and the one-per-second clock pulse are part of the synthesised score stem (src/music.py), not SFX-pack cues: the pack reserves `click` for a visible cursor press.
