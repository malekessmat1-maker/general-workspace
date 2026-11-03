#!/usr/bin/env python3
"""Write SRT captions for the VO (AI narrator now; same timings apply to the client's recording).
  python3 src/utilities/make_srt.py <out.srt> [offset_s] [start_s end_s]   -> lines inside [start,end] shifted by -offset"""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
lines = dict(json.load(open(f"{R}/src/audio/vo_lines.json")))
st = json.load(open(f"{R}/production/voiceover/ai-narrator/vo-placements.json"))
du = json.load(open(f"{R}/production/voiceover/ai-narrator/lines/durations.json"))
out = sys.argv[1]
if len(sys.argv) > 2 and sys.argv[2] == "v2":   # v2: Chatterbox VO, placements from src/v2/plan.json
    P = json.load(open(f"{R}/src/v2/plan.json")); lines = dict(json.load(open(f"{R}/src/audio/vo_lines_v2.json")))
    st = {k: v[0] for k, v in P["vo"].items()}; du = {k: v[1] for k, v in P["vo"].items()}; sys.argv = sys.argv[:2]
off = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
a0 = float(sys.argv[3]) if len(sys.argv) > 3 else -1e9; a1 = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
def ts(t): t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s % 1) * 1000)) % 1000:03d}"
rows = [(st[k] - off, st[k] + du[k] - off, lines[k]) for k in sorted(st, key=st.get) if st[k] >= a0 and st[k] + du[k] <= a1]
with open(out, "w") as f:
    for i, (a, b, t) in enumerate(rows, 1): f.write(f"{i}\n{ts(a)} --> {ts(b)}\n{t}\n\n")
print("wrote", out, len(rows), "cues")
