#!/usr/bin/env python3
"""v3 "POWER ON" master plan -> src/v3/plan.json (VO placements, POWER LEVEL meter keys, the spark micro-flash, Act 8 beats).
VO durations come from production/voiceover/chatterbox-v3/processed/ (estimated at 0.42 s/word until the takes exist)."""
import json, os, subprocess
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F = 1 / 24
lines = dict(json.load(open(f"{R}/src/audio/vo_lines_v3.json")))
def dur(lid):
    p = f"{R}/production/voiceover/chatterbox-v3/processed/vo_{lid}.flac"
    if os.path.exists(p): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout)
    return 0.42 * len(lines[lid].split()) + 0.4
# act windows: [ids], start, gap, latest end
GROUPS = [(["v3_01", "v3_02", "v3_03"], 3.0, 0.9, 13.8), (["v3_04", "v3_05"], 14.4, 0.7, 19.8), (["v3_06"], 25.0, 0, 27.0),
          (["v3_07"], 29.6, 0, 32.0), (["v3_08"], 33.4, 0, 39.0), (["v3_09"], 45.2, 0, 47.4), (["v3_10"], 51.0, 0, 56.8),
          (["v3_11"], 59.4, 0, 61.6), (["v3_12"], 62.6, 0, 69.6), (["v3_13"], 71.95, 0, 74.2), (["v3_14"], 80.9, 0, 83.2), (["v3_15"], 83.6, 0, 86.4)]
vo = {}
for ids, start, gap, limit in GROUPS:
    t = start
    for lid in ids:
        d = dur(lid); vo[lid] = [round(t, 3), round(d, 3), lines[lid]]; t += d + gap
    if t - gap > limit + 0.05: print("WARN", ids, "ends", round(t - gap, 2), ">", limit)
# the spark: 10 photos, 2 frames each (3 for two of them), a 1-frame white flash after each -> <= 1.25 s, no photo > 3 frames
imgs = ["twins", "forehand", "medal", "gym", "award", "night", "graduation", "clay", "academy", "selfie"]
fr = [2, 2, 2, 3, 2, 2, 2, 3, 2, 2]; t = 70.6; spark = []
for im, f in zip(imgs, fr): spark.append(dict(t=round(round(t * 24) / 24, 4), img=im, frames=f)); t += (f + 1) * F
T8 = dict(dot=round(t + 0.2, 3), reignite=75.25, flood=77.7, mark=78.8, dotland=80.1, l1=80.8, l2=83.5, endcard=86.4, fade=89.4, end=90.0)
meter = dict(keys=[[0, 3], [23.0, 3], [23.25, 12], [28.4, 12], [30.2, 16], [31.6, 21], [33.0, 25], [35.4, 30], [36.6, 34], [39.0, 37], [43.6, 40],
                   [44.6, 46], [46.6, 52], [49.8, 58], [53.0, 64], [57.6, 70], [59.0, 76], [62.0, 83], [65.0, 89], [69.4, 95], [74.0, 95], [75.2, 100], [90.0, 100]],
             eases=[], big=[[1.0, 3.6], [73.9, 75.6]], corner=[[3.6, 70.0]], lowBlink=[1.0, 22.6], ticks=[28.4, 44.6, 58.4], end=90.0)
meter["eases"] = ["none"] * (len(meter["keys"]) - 1); meter["eases"][1] = "expo.out"; meter["eases"][20] = "power3.in"
plan = dict(fps=24, duration=90.0, vo=vo, spark=spark, T8=T8, meter=meter,
            acts=[[1, 0, 14], [2, 14, 22], [3, 22, 28], [4, 28, 44], [5, 44, 58], [6, 58, 70], [7, 70, 74], [8, 74, 90]],
            silences=[[20.2, 22.15]], knight=[49.8, 57.4], surge=23.0, cuts=[30.2, 31.6, 33.0, 33.9, 35.4, 36.1], colour=36.6, split=39.0)
os.makedirs(f"{R}/src/v3", exist_ok=True); json.dump(plan, open(f"{R}/src/v3/plan.json", "w"), indent=1)
print("spark", spark[0]["t"], "->", round(t, 3), "=", round(t - spark[0]["t"], 3), "s"); [print(k, v[:2]) for k, v in vo.items()]
