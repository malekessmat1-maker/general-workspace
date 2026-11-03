#!/usr/bin/env python3
"""v7.1: extract more clean reference crops from src/v7/ref_pool71.json -> assets/v7/client/r71-<idx>.mp4 (960x540) and stills
assets/v7/stills/r71-<idx>.jpg. Same rule as v7: only frames inside a verified caption-free window (slowed <= 2.7x to fill a slot).
Client-supplied third-party footage: private reference film only (LICENSE-REGISTER.csv C71R*)."""
import json, subprocess, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U = "/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef/"
pool = json.load(open(os.path.join(ROOT, "src/v7/ref_pool71.json")))
NEED = {63: 1.35, 116: 0.5, 143: 0.5, 92: 0.5, 60: 1.7, 70: 1.7, 72: 1.7, 74: 1.7, 84: 1.65, 13: 1.6, 117: 2.0, 151: 1.8, 152: 1.8, 68: 1.8, 44: 1.8,
        56: 1.2, 90: 1.0, 52: 1.55, 139: 0.95, 113: 1.2, 10: 0.75}
STILLS = [30, 100, 136, 153]
for i, need in NEED.items():
    p = pool[i]; x, y, w, h = p["crop"]; slow = max(1.0, min(2.7, need / p["dur"]))
    out = os.path.join(ROOT, f"assets/v7/client/r71-{i:03d}.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(p["t0"]), "-t", str(p["dur"]), "-i", U + p["file"], "-an",
                    "-vf", f"crop={w}:{h}:{x}:{y},setpts={slow:.3f}*PTS,fps=24,scale=960:540:flags=lanczos,unsharp=5:5:0.5",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", out], check=True)
    print(i, p["vid"], p["t0"], p["crop"], f"x{slow:.2f}")
for i in STILLS:
    p = pool[i]; x, y, w, h = p["crop"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(p["t0"] + p["dur"] / 2), "-i", U + p["file"], "-frames:v", "1",
                    "-vf", f"crop={w}:{h}:{x}:{y},scale=480:-2", "-q:v", "4", os.path.join(ROOT, f"assets/v7/stills/r71-{i:03d}.jpg")], check=True)
