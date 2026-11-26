#!/usr/bin/env python3
"""v5 footage prep: POWER's own portfolio edits as JPG sequences (30 fps) for Blender video textures -> /dev/shm/five-explain5/clips/<name>/NNNN.jpg.
Crops (COMMON.md): iman clips cut left of the IAG MEDIA backdrop sign (x < 1040); level-complex cut below its burned-in name (y >= 64) and left of the sign;
robert-edit/raw avoid the 5.0-6.9 s wide shot (third-party mark on the wall) and the white flash at 0.0 s; luke-edit avoids its flash at 7.0-7.5 s;
stream-bg is not used (a recognisable commercial game on screen). Raw clips get a flat, slightly lifted 'ungraded' look."""
import cv2, os, sys, numpy as np
P = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/'; O = '/dev/shm/five-explain5/clips/'
#  name: (file, t0, t1, crop x,y,w,h or None, out size, raw?)
CL = dict(
    rr=('robert-raw', 0.0, 4.9, None, (960, 540), True),
    re=('robert-edit', 0.6, 4.9, None, (960, 540), False),
    il=('iman-luxury', 1.0, 13.9, (0, 0, 1040, 585), (960, 540), False),
    ir=('iman-raw', 0.0, 2.4, None, (960, 540), True),
    lc=('level-complex', 3.0, 4.5, (0, 64, 1040, 585), (960, 540), False),
    lw=('level-complex', 8.3, 9.45, (0, 64, 1040, 585), (960, 540), False),
    bt=('btb-ep2', 0.0, 1.9, None, (960, 540), False),
    le=('luke-edit', 0.0, 6.8, None, (540, 960), False),
    la=('luke-edit', 8.6, 10.4, None, (540, 960), False),
    iv=('iman-luxury', 1.0, 9.0, (438, 0, 405, 720), (540, 960), False),
    rv=('robert-edit', 0.6, 4.9, (230, 0, 405, 720), (540, 960), False),
)
for name, (src, t0, t1, crop, size, raw) in CL.items():
    d = O + name; os.makedirs(d, exist_ok=True); n = int(round((t1 - t0) * 30))
    if os.path.exists(f'{d}/{n:04d}.jpg'): continue
    cap = cv2.VideoCapture(P + src + '.mp4'); fps = cap.get(5); last = -1; f = None
    for j in range(n):
        i = int(round((t0 + j / 30) * fps))
        while last < i:
            ok, g = cap.read(); last += 1
            if ok: f = g
        g = f
        if crop: x, y, w, h = crop; g = g[y:y + h, x:x + w]
        g = cv2.resize(g, size, interpolation=cv2.INTER_AREA)
        if raw:   # flat log-ish: low contrast, lifted blacks, desaturated
            g = g.astype(np.float32); m = g.mean(2, keepdims=True); g = m + (g - m) * .55; g = 40 + g * .72; g = np.clip(g, 0, 255).astype(np.uint8)
        cv2.imwrite(f'{d}/{j + 1:04d}.jpg', g, [cv2.IMWRITE_JPEG_QUALITY, 92])
    print(name, n, flush=True)
