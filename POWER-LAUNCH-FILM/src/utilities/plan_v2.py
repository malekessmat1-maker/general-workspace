#!/usr/bin/env python3
"""v2 master plan: VO placements (from the selected Chatterbox takes), the flashback bursts (every flash: time, frames, crop, sound),
Act 6 unfinished-things beats, and the power-on events. Writes src/v2/plan.json - read by build.py, make_score_v2.py, fx2 (CFG) and docs.
All times in seconds at 24 fps; flash lengths in frames."""
import json, os, subprocess
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F = 1 / 24
lines = dict(json.load(open(f"{R}/src/audio/vo_lines_v2.json")))
def dur(lid):
    p = f"{R}/production/voiceover/chatterbox/processed/vo_{lid}.flac"
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout)
# ---- VO: pack each act's lines from a start time with natural gaps
ACTS = [("a1", 2.4, 0.75, 19.0), ("a2", 21.4, 1.0, 41.0), ("a3", 43.2, 1.1, 64.5), ("a4", 66.8, 1.1, 84.8), ("a5", 86.8, 1.1, 97.8), ("a6", 98.6, 0.55, 121.3), ("a8", 135.2, 0.9, 151.0)]
vo = {}
for act, start, gap, limit in ACTS:
    t = start
    for lid in [k for k in lines if k.startswith(act + "_")]:
        d = dur(lid)
        if act == "a8" and lid == "a8_4": t = max(t, 146.6)              # "This is POWER." lands on the resolved logo
        vo[lid] = [round(t, 3), round(d, 3)]; t += d + gap
    if t - gap > limit: print("WARN act", act, "ends", round(t - gap, 2), "> limit", limit)
vo["a7_1"] = [124.0, dur("a7_1")]; vo["a7_2"] = [126.6, dur("a7_2")]; vo["a7_3"] = [129.4, dur("a7_3")]
# ---- flashback bursts. Each flash: [image, focal x %, focal y %, scale, frames, sound]  (sound: "shutter" | "heart" | "thwack" | None)
# twins are always framed between the two children, or tight on the trophy with NO face in frame (identity unconfirmed - neither child singled out)
B1 = [  # Act 2 childhood
  [("twins", 42, 38, 1.00, 10, "heart")],
  [("twins", 74, 54, 3.6, 3, "shutter"), ("medal", 55, 62, 1.5, 3, "shutter"), ("twins", 42, 34, 1.35, 4, "shutter")],
  [("academy", 67, 52, 1.6, 3, "shutter"), ("academy", 60, 45, 1.0, 9, "heart")],
  [("twins", 42, 36, 1.55, 2, "shutter"), ("academy", 77, 37, 1.9, 2, "shutter"), ("medal", 55, 60, 2.0, 2, "shutter"), ("twins", 42, 42, 1.0, 3, "shutter")],
  [("medal", 50, 30, 1.15, 3, "shutter"), ("twins", 42, 40, 1.15, 3, "shutter"), ("medal", 45, 40, 1.0, 10, "heart")],
]
B2 = [  # Act 3 tennis
  [("night", 44, 46, 1.0, 9, "heart")],
  [("night", 42, 64, 1.7, 3, "shutter"), ("clay", 50, 50, 1.0, 4, "shutter"), ("clay", 33, 40, 1.5, 3, "shutter")],
  [("forehand", 17.4, 42.6, 3.4, 2, "shutter"), ("forehand", 60, 45, 1.0, 12, "thwack")],     # the forehand lands ON the thwack
  [("academy", 50, 25, 1.4, 3, "shutter"), ("forehand", 60, 38, 1.8, 3, "shutter"), ("night", 46, 44, 1.2, 4, "shutter")],
  [("clay", 50, 75, 1.4, 2, "shutter"), ("night", 40, 36, 1.8, 2, "shutter"), ("clay", 31, 32, 2.2, 2, "shutter"), ("forehand", 17.4, 42.6, 2.4, 2, "shutter"), ("night", 46, 44, 1.0, 3, "shutter")],
]
B3 = [  # Act 4 the work nobody sees - rhythmic groups like footsteps, accelerating
  [("typing1", 50, 50, 1.0, 4, "shutter"), ("typing2", 55, 60, 1.3, 4, "shutter")],
  [("gym", 50, 22, 2.0, 3, "heart"), ("gym", 50, 40, 1.0, 10, "heart")],
  [("portrait", 50, 30, 1.0, 4, "shutter"), ("hoodie", 40, 40, 1.0, 3, "shutter"), ("selfie", 55, 40, 1.0, 3, "shutter")],
  [("graduation", 50, 40, 1.0, 9, "heart")],
  [("typing2", 50, 55, 1.6, 2, "shutter"), ("gym", 50, 24, 1.6, 2, "shutter"), ("elevator", 40, 40, 1.0, 2, "shutter"), ("portrait", 50, 25, 1.4, 2, "shutter"), ("hoodie", 40, 30, 1.4, 2, "shutter")],
]
def place(groups, t0, t1, accel=1.0):
    n = len(groups); out = []; span = t1 - t0
    starts = [t0 + span * (k / n) ** accel for k in range(n)]
    for g, s in zip(groups, starts):
        t = s
        for img, fx, fy, sc, fr, snd in g:
            out.append(dict(t=round(round(t * 24) / 24, 4), img=img, fx=fx, fy=fy, s=sc, frames=fr, snd=snd)); t += (fr + 2) * F
    return out
flashes = place(B1, 23.2, 39.4) + place(B2, 44.6, 59.6) + place(B3, 67.2, 83.2, accel=0.8)
thwack = [f["t"] for f in flashes if f["snd"] == "thwack"][0]
# Act 5: the only held memory
award = dict(t_in=86.4, t_hold_end=90.8, t_out=91.8)
# Act 6: unfinished things flash, then dissolve into the mist (the concept card dissolves into particles in the WebGL layer)
unfinished = [dict(kind="doc", t=98.8, out=102.0), dict(kind="nle", t=102.2, out=105.4), dict(kind="files", t=105.6, out=108.6),
              dict(kind="sketch", t=108.8, out=111.4), dict(kind="card", t=111.6, out=115.6)]
power = dict(switch=131.3, banks=[132.0, 132.85, 133.6, 134.25], logo=141.6, words=[143.6, 144.4, 145.2], endcard=149.4, sonic=151.6, fade=154.3, end=155.0)
plan = dict(fps=24, duration=155.0, vo=vo, flashes=flashes, thwack=thwack, ball=[61.2, 65.0], award=award, unfinished=unfinished,
            pool_off=[111.0, 121.2], silences=[[19.3, 20.8], [121.4, 123.0]], power=power,
            acts=[[1, 0, 20], [2, 20, 42], [3, 42, 65], [4, 65, 85], [5, 85, 98], [6, 98, 123], [7, 123, 132], [8, 132, 155]])
os.makedirs(f"{R}/src/v2", exist_ok=True); json.dump(plan, open(f"{R}/src/v2/plan.json", "w"), indent=1)
print("flashes", len(flashes), "thwack", thwack); [print(k, v) for k, v in vo.items()]
