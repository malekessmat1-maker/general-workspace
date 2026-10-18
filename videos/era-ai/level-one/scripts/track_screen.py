#!/usr/bin/env python3
"""Track the green monitor screen in the 51602 cuts and build clean alpha mattes.
For each renders/stock/<name>-track.mp4 (cropped, ungraded, 30 fps):
  - greenness g = G - max(R, B); robust line fits of the screen's 4 edges -> 4 corners per frame (assets/stock/<name>-corners.json)
  - matte = soft greenness inside the tracked quad (so desk spill is never keyed) -> renders/stock/<name>-matte.mp4
Then assets/stock/<name>.webm is rebuilt = graded plate + matte (VP9 alpha)."""
import json, subprocess, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H = 1920, 1080
STOCKA = os.environ.get("STOCKA", "assets/stock"); STOCKR = os.environ.get("STOCKR", "renders/stock")
GRADE = open(os.path.join(os.path.dirname(__file__), os.environ.get("CUTSCRIPT", "cut_stock.sh"))).read().split('GRADE="', 1)[1].split('"\n', 1)[0]

def frames(path):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.int16)

def fit(xs, ys):
    # robust line fit y = a x + b (iteratively drop outliers)
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    keep = np.ones(len(xs), bool)
    for _ in range(4):
        a, b = np.polyfit(xs[keep], ys[keep], 1)
        r = np.abs(ys - (a * xs + b)); thr = max(2.0, np.median(r[keep]) * 3)
        keep = r < thr
    return np.polyfit(xs[keep], ys[keep], 1)

def inter(h, v):
    # h: y = a x + b ; v: x = c y + d
    a, b = h; c, d = v
    y = (a * d + b) / (1 - a * c); return [float(c * y + d), float(y)]

def track(name):
    src = f"{STOCKR}/{name}-track.mp4"
    corners, mattes = [], []
    for f in frames(src):
        g = f[:, :, 1] - np.maximum(f[:, :, 0], f[:, :, 2])
        m = g > 28
        ys, xs = np.nonzero(m[::4, ::4]); ys *= 4; xs *= 4
        x0, x1 = np.percentile(xs, 2), np.percentile(xs, 98); y0, y1 = np.percentile(ys, 2), np.percentile(ys, 98)
        cols = np.arange(int(x0 + (x1 - x0) * 0.25), int(x1 - (x1 - x0) * 0.08), 6)
        top = [np.argmax(m[:, c]) for c in cols]; bot = [H - 1 - np.argmax(m[::-1, c]) for c in cols]
        rows = np.arange(int(y0 + (y1 - y0) * 0.15), int(y1 - (y1 - y0) * 0.3), 6)
        lef = [np.argmax(m[r, :]) for r in rows]; rig = [W - 1 - np.argmax(m[r, ::-1]) for r in rows]
        ht, hb = fit(cols, top), fit(cols, bot); vl, vr = fit(rows, lef), fit(rows, rig)
        q = [inter(ht, vl), inter(ht, vr), inter(hb, vr), inter(hb, vl)]  # TL TR BR BL
        corners.append([[round(x, 1), round(y, 1)] for x, y in q])
        quad = Image.new("L", (W, H), 0); ImageDraw.Draw(quad).polygon([tuple(p) for p in q], fill=255)
        quad = np.asarray(quad.filter(ImageFilter.MaxFilter(9)), float) / 255
        soft = np.clip((g - 14) / 22.0, 0, 1)
        a = (1 - soft * quad)  # 1 = keep plate, 0 = show UI behind
        mattes.append((a * 255).astype(np.uint8))
    json.dump({"fps": 24, "corners": corners}, open(f"{STOCKA}/{name}-corners.json", "w"))
    mp = f"{STOCKR}/{name}-matte.mp4"
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{W}x{H}", "-r", "24", "-i", "-", "-c:v", "libx264", "-crf", "10", "-pix_fmt", "yuv420p", mp], stdin=subprocess.PIPE)
    for a in mattes: p.stdin.write(a.tobytes())
    p.stdin.close(); p.wait()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-i", mp, "-filter_complex",
        f"[0:v]{GRADE},format=gbrp[c];[1:v]format=gray[a];[c][a]alphamerge,format=yuva420p",
        "-c:v", "libvpx-vp9", "-b:v", "7M", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-an", f"{STOCKA}/{name}.webm"], check=True)
    print(name, len(corners), "frames; first", corners[0], "last", corners[-1])

for n in sys.argv[1:] or ["monA", "monB", "monC", "monD"]:
    track(n)
