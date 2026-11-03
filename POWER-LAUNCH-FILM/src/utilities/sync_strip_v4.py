#!/usr/bin/env python3
"""v4 sync QC: a timeline-aligned strip — film frames (every 0.4 s = every 8th note) over the mix waveform, with the cue sheet drawn on it:
beat grid (bars bold), drops (red), VO lines (blue bars + id), SFX cues (ticks), scene boundaries (white).
  python3 src/utilities/sync_strip_v4.py <video.mp4> <out_dir>   -> sync-strip-<n>.png (one per ~11 s window) + waveform-full.png"""
import sys, os, json, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VID, OUT = sys.argv[1], sys.argv[2]; P = json.load(open(f"{R}/src/v41/plan.json" if (len(sys.argv) > 3 and sys.argv[3] == "v41") else f"{R}/src/v4/plan.json")); os.makedirs(OUT, exist_ok=True)
B = P["beat"]; DUR = P["dur"]; SR = 8000
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", VID, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
TMP = "/dev/shm/syncstrip"; os.makedirs(TMP, exist_ok=True)
STEP = B / 2; FW = 160; FH = 90; WIN = 28            # 28 frames x 0.4 s = 11.2 s per strip
font = ImageFont.load_default()
def strip(k, t0):
    ts = [t0 + i * STEP for i in range(WIN) if t0 + i * STEP < DUR]
    W = FW * len(ts); img = Image.new("RGB", (W, FH + 260), (12, 12, 14)); d = ImageDraw.Draw(img)
    for i, t in enumerate(ts):
        f = f"{TMP}/f.png"; subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", VID, "-frames:v", "1", "-vf", f"scale={FW}:{FH}", f], check=True)
        img.paste(Image.open(f), (i * FW, 0)); d.text((i * FW + 3, 2), f"{t:.2f}", fill=(255, 230, 0), font=font)
    t1 = t0 + len(ts) * STEP; px = lambda t: int((t - t0) / (t1 - t0) * W)
    # waveform
    seg = x[int(t0 * SR):int(t1 * SR)]; y0 = FH + 20; h = 110
    if len(seg):
        cols = np.array_split(np.abs(seg), W)
        for c, v in enumerate(cols):
            a = float(v.max()) if len(v) else 0; d.line([(c, y0 + h // 2 - a * h // 2), (c, y0 + h // 2 + a * h // 2)], fill=(227, 23, 55))
    # beat grid
    b = int(np.ceil(t0 / B))
    while b * B < t1:
        X = px(b * B); bar = b % 4 == 0; d.line([(X, FH), (X, FH + 260)], fill=(90, 90, 100) if not bar else (170, 170, 185), width=1 if not bar else 2)
        if bar: d.text((X + 2, FH + 2), f"bar {b // 4}", fill=(200, 200, 210), font=font)
        b += 1
    for s in P["scenes"]:
        if t0 <= s["start"] < t1: X = px(s["start"]); d.line([(X, 0), (X, FH + 260)], fill=(255, 255, 255), width=3); d.text((X + 3, FH + 140), s["id"], fill=(255, 255, 255), font=font)
    for t in P["drops"] + [P["stop"]]:
        if t0 <= t < t1: X = px(t); d.line([(X, 0), (X, FH + 260)], fill=(255, 40, 70), width=4); d.text((X + 4, FH + 155), "DROP" if t != P["stop"] else "STOP", fill=(255, 80, 100), font=font)
    for kid, (st, du, text, sec) in P["vo"].items():
        vm = P.get("vo_meta", {}).get(kid, {}); on = st + vm.get("onset", 0); en = on + vm.get("speech", du - 0.3)
        if on < t1 and en > t0: d.rectangle([px(max(on, t0)), FH + 175, px(min(en, t1)), FH + 190], fill=(60, 120, 255)); d.text((px(max(on, t0)) + 2, FH + 192), kid + " " + text[:28], fill=(150, 190, 255), font=font)
        if vm.get("keyAt") and t0 <= vm["keyAt"] < t1: X = px(vm["keyAt"]); d.line([(X, FH + 20), (X, FH + 200)], fill=(255, 210, 0), width=3); d.text((X + 3, FH + 22), vm["key"]["word"], fill=(255, 220, 60), font=font)
    for e in P["sfx"]:
        if t0 <= e["t"] < t1: X = px(e["t"]); d.line([(X, FH + 210), (X, FH + 240)], fill=(80, 230, 140), width=2); d.text((X + 2, FH + 242), e["kind"][:9], fill=(120, 230, 160), font=font)
    img.save(f"{OUT}/sync-strip-{k:02d}.png")
k = 0; t = 0.0
while t < DUR: strip(k, t); k += 1; t += WIN * STEP
print("strips:", k)
