#!/usr/bin/env python3
"""Synthesised warm light-leak plate (640x360, 7 s, 30 fps, raw RGB to stdout). Drifting orange/amber blobs on black,
seeded, used screen-blended over the montage and the climax (replaces a stock overlay)."""
import sys, numpy as np
W, H, FPS, D = 640, 360, 30, 7.0
rng = np.random.default_rng(1888)
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
blobs = [dict(cx=rng.uniform(-0.2, 1.2) * W, cy=rng.uniform(0, 1) * H, vx=rng.uniform(-60, 60), vy=rng.uniform(-25, 25),
              r=rng.uniform(90, 220), col=np.array(c), ph=rng.uniform(0, 6.28)) for c in
         [(1.0, 0.45, 0.15), (1.0, 0.62, 0.25), (0.95, 0.3, 0.1), (1.0, 0.8, 0.5), (0.9, 0.35, 0.2)]]
out = sys.stdout.buffer
for f in range(int(D * FPS)):
    t = f / FPS
    img = np.zeros((H, W, 3), np.float32)
    for b in blobs:
        cx = b["cx"] + b["vx"] * t; cy = b["cy"] + b["vy"] * t
        a = 0.55 + 0.45 * np.sin(t * 1.3 + b["ph"])
        g = np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * b["r"] ** 2)) * a
        img += g[..., None] * b["col"][None, None, :]
    # a soft vertical streak sweeping across, like film edge fog
    sx = (t / D) * W * 1.6 - W * 0.3
    img += (np.exp(-((x - sx) ** 2) / (2 * 40 ** 2)) * 0.35)[..., None] * np.array([1.0, 0.55, 0.25])[None, None, :]
    out.write((np.clip(img, 0, 1) * 255).astype(np.uint8).tobytes())
