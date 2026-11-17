# Pacing: reference vs POWER (cuts per second)
Reference = ffmpeg scene detection (select=gt(scene,0.2)) on the KIMI reference, 158 cuts. A/B = plan cut times (production/plan_*.json).

| sec | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 |
|-----|---|---|---|---|---|---|---|---|---|---|----|----|----|----|----|----|----|----|----|----|----|----|
| REF | 0 | 0 | 11 | 16 | 11 | 8 | 3 | 7 | 13 | 10 | 6 | 0 | 22 | 13 | 14 | 9 | 6 | 5 | 3 | 0 | 0 | 1 |
| A   | 1 | 0 | 11 | 9 | 9 | 4 | 1 | 12 | 9 | 9 | 4 | 2 | 18 | 14 | 9 | 9 | 6 | 5 | 3 | 0 | 1 | 1 |
| B   | 1 | 0 | 4 | 4 | 9 | 8 | 10 | 18 | 17 | 17 | 18 | 16 | 1 (dead stop) | | | | | | | | | |

A: breaths at 6.35-7.27 s and 10.97-11.89 s (reference 6.5-7.5 and 10.9-12.0), moon lands 18.82 s (reference ~18.9), wordmark 21.0 s (reference 21).
B: inverts the curve on purpose, accelerating to one cut per 1-2 frames from 7.3 s to the dead stop at 11.89 s.
