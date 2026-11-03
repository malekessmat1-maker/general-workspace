#!/usr/bin/env python3
"""v7: extract the chosen clean reference crops (src/v7/ref_pool.json indices) to assets/v7/client/ref-<idx>.mp4 (960x540, 24 fps).
A window shorter than its slot is slowed (setpts, <= 2.6x) so no frame outside the verified caption-free window is ever used.
Client-supplied third-party footage: private reference film only (LICENSE-REGISTER.csv C7R*)."""
import json, subprocess, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U = "/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef/"
pool = json.load(open(os.path.join(ROOT, "src/v7/ref_pool.json")))
NEED = {29: 1.9, 96: 1.7, 125: 1.5, 43: 1.3, 56: 1.55, 58: 1.3, 68: 1.0, 70: 0.8, 103: 1.05, 141: 2.8, 142: 2.4, 64: 2.1, 128: 1.9,
        54: 1.7, 87: 1.7, 90: 2.1, 79: 2.1}
for i, need in NEED.items():
    p = pool[i]; x, y, w, h = p["crop"]; slow = max(1.0, min(2.6, need / p["dur"]))
    out = os.path.join(ROOT, f"assets/v7/client/ref-{i:03d}.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(p["t0"]), "-t", str(p["dur"]), "-i", U + p["file"], "-an",
                    "-vf", f"crop={w}:{h}:{x}:{y},setpts={slow:.3f}*PTS,fps=24,scale=960:540:flags=lanczos,unsharp=5:5:0.5",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p", out], check=True)
    print(i, p["vid"], p["t0"], "crop", p["crop"], f"slow x{slow:.2f}", "->", round(p["dur"] * slow, 2), "s")
