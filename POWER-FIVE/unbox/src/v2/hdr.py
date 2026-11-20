#!/usr/bin/env python3
"""Poly Haven studio HDRI (Radiance .hdr, CC0) -> raw float32 RGB equirect 1024x512 for film.js (rows bottom-up).
The real lamps and room are kept; the white cyclorama is flagged down (as a gaffer would with black cloth) so the set stays dark: anything that is not a lamp is dimmed, the lower hemisphere more."""
import sys, numpy as np
src, dst = sys.argv[1], sys.argv[2]
f = open(src, 'rb'); assert f.readline().startswith(b'#?')
while f.readline().strip(): pass
p = f.readline().split(); H, W = int(p[1]), int(p[3]); raw = np.frombuffer(f.read(), np.uint8); img = np.zeros((H, W, 4), np.uint8); i = 0
for y in range(H):
    assert raw[i] == 2 and raw[i + 1] == 2; i += 4
    for c in range(4):
        x = 0
        while x < W:
            n = int(raw[i]); i += 1
            if n > 128: n -= 128; img[y, x:x + n, c] = raw[i]; i += 1
            else: img[y, x:x + n, c] = raw[i:i + n]; i += n
            x += n
e = img[..., 3].astype(np.float32); rgb = img[..., :3].astype(np.float32) * np.where(e > 0, np.exp2(e - 136), 0)[..., None]
rgb = rgb.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)) if W >= 2048 else rgb; H, W = rgb.shape[:2]
lum = rgb @ np.array([.2126, .7152, .0722], np.float32); lamp = np.clip((lum - 1.5) / 3.0, 0, 1)[..., None]
v = (np.arange(H) + .5) / H; low = np.clip((v - .47) / .1, 0, 1)[:, None, None]          # 0 above the horizon, 1 below
rgb = rgb * (lamp + (1 - lamp) * (.30 * (1 - low) + .05 * low))
# re-aim the studio so its big octabox hangs over the table as the key (direction of the shadow-casting light in film.js); three.js equirect: u = atan2(z, x) / 2pi + .5, v = asin(y) / pi + .5 (v up)
lum = rgb @ np.array([.2126, .7152, .0722], np.float32); m = lum > 20; cols = (lum * m).sum(0); c0 = int(np.argmax(np.convolve(np.r_[cols, cols], np.ones(40), 'same')[:W])); sel = np.zeros_like(m); idx = (np.arange(c0 - 45, c0 + 45)) % W; sel[:, idx] = m[:, idx]
ys, xs = np.nonzero(sel); wgt = lum[ys, xs]
def dirs(xpix, ypix): u = (xpix + .5) / W; vv = 1 - (ypix + .5) / H; ph = (u - .5) * 2 * np.pi; th = (vv - .5) * np.pi; return np.stack([np.cos(th) * np.cos(ph), np.sin(th), np.cos(th) * np.sin(ph)], -1)
d0 = (dirs(xs, ys) * wgt[:, None]).sum(0); d0 /= np.linalg.norm(d0); dt = np.array([-.15, 1.0, .29]); dt /= np.linalg.norm(dt)
ax = np.cross(d0, dt); s_ = np.linalg.norm(ax); c_ = float(d0 @ dt); ax /= s_; K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); Rm = np.eye(3) + s_ * K + (1 - c_) * K @ K
gx, gy = np.meshgrid(np.arange(W), np.arange(H)); src_d = dirs(gx, gy) @ Rm            # R^T applied to each output direction
u = np.arctan2(src_d[..., 2], src_d[..., 0]) / (2 * np.pi) + .5; vv = np.arcsin(np.clip(src_d[..., 1], -1, 1)) / np.pi + .5
rgb = rgb[np.clip(((1 - vv) * H).astype(int), 0, H - 1), (u * W).astype(int) % W]
v2 = (np.arange(H) + .5) / H; rgb = rgb * (1 - .9 * np.clip((v2 - .5) / .08, 0, 1))[:, None, None]      # nothing bright from below table level
rgb[::-1].astype('<f4').tofile(dst); print(W, H, 'lamp dir', d0.round(2), '->', dt.round(2), 'max', float(rgb.max()), 'mean', float(rgb.mean()))
