#!/usr/bin/env python3
"""v3 footage prep (cv2) into the RAM disk /dev/shm/five-explain/site3:
- shots/<k>/NNN.jpg: each stock shot at 1920x1080 (cropped where noted, cover-fitted, speed applied), 30 fps, a few frames of margin;
- green-screen shots: shots/<k>/NNN.png with the screen keyed transparent (green spill removed, tracking markers keyed too) and quads.json with
  the screen's corners per frame (TL, TR, BR, BL; the screen's top edge is its short edge for a phone / long edge for a monitor that sits higher in frame);
- clips/<name>/NNN.jpg: POWER's own portfolio. level-complex: the top 64 px (burned-in name) are cropped off; iman-luxury: only its front shot (no backdrop sign)."""
import cv2, json, math, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); C = json.load(open(R + '/production/v3_shots.json')); FPS = 30
FT = R + '/assets/footage/'; P = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/'; O = '/dev/shm/five-explain/site3/'
def frames(path, t0, n, step):
    cap = cv2.VideoCapture(path); fps = cap.get(5); last = -1; f = None
    for k in range(n):
        i = int(round((t0 + k * step) * fps))
        if i != last:
            if i != last + 1: cap.set(1, i)
            ok, g = cap.read(); last = i
            if ok: f = g
        yield k, f
def cover(f, W=1920, H=1080, fy=.5):
    h, w = f.shape[:2]; s = max(W / w, H / h); f = cv2.resize(f, (int(math.ceil(w * s)), int(math.ceil(h * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR)
    h, w = f.shape[:2]; x0 = (w - W) // 2; y0 = int((h - H) * fy); return f[y0:y0 + H, x0:x0 + W]
def order(q, portrait):
    c = q.mean(0); q = q[np.argsort(np.arctan2(q[:, 1] - c[1], q[:, 0] - c[0]))]          # clockwise on screen (y down)
    L = [np.linalg.norm(q[(i + 1) % 4] - q[i]) for i in range(4)]; pair = (0, 2) if ((L[0] + L[2] < L[1] + L[3]) == portrait) else (1, 3)
    top = min(pair, key=lambda i: (q[i][1] + q[(i + 1) % 4][1]) / 2); return np.float32([q[(top + j) % 4] for j in range(4)])
def key(f, prev, portrait):
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); green = cv2.inRange(hsv, (35, 70, 60), (88, 255, 255))
    cnt, _ = cv2.findContours(green, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); hull = cv2.convexHull(max(cnt, key=cv2.contourArea)); q = None
    for eps in np.arange(.01, .15, .004):
        ap = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
        if len(ap) <= 4: break
    if len(ap) == 4:
        q = order(ap.reshape(-1, 2).astype(np.float32), portrait)
        if prev is not None: q = prev * .5 + q * .5
    q = q if q is not None else prev
    hm = np.zeros(f.shape[:2], np.uint8); cv2.fillConvexPoly(hm, hull, 255); green = cv2.bitwise_and(green, cv2.dilate(hm, np.ones((7, 7), np.uint8)))
    screen = green.copy(); cn, hi = cv2.findContours(cv2.morphologyEx(green, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    for ci in range(len(cn)):
        if hi[0][ci][3] >= 0 and cv2.contourArea(cn[ci]) < 9000: cv2.drawContours(screen, cn, ci, 255, -1)
    screen = cv2.morphologyEx(screen, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); a = 255 - cv2.GaussianBlur(cv2.dilate(screen, np.ones((3, 3), np.uint8)), (0, 0), 1.4)
    g2 = f.copy(); spill = (g2[..., 1].astype(np.int16) - np.maximum(g2[..., 0], g2[..., 2]).astype(np.int16)).clip(0, 255); g2[..., 1] = (g2[..., 1] - spill * .9).clip(0, 255).astype(np.uint8)
    return np.dstack([g2, a]), q
quads = {}
for k, (t0, t1, clip, src, sp, kind, ex) in enumerate(C['shots']):
    if kind not in ('v', 'g'): continue
    d = O + f'shots/{k}'; os.makedirs(d, exist_ok=True); n = int(math.ceil((t1 - t0) * FPS)) + 4
    if kind == 'v' and len(os.listdir(d)) >= n: continue
    prev = None; ql = []
    for j, f in frames(FT + clip + '.mp4', src, n, sp / FPS):
        if 'crop' in ex: x, y, w, h = ex['crop']; f = f[y:y + h, x:x + w]
        f = cover(f, fy=ex.get('fy', .5))
        if kind == 'v': cv2.imwrite(f'{d}/{j:03d}.jpg', f, [cv2.IMWRITE_JPEG_QUALITY, 90])
        else:
            img, prev = key(f, prev, ex.get('ui') != 'clip' or clip != 'mixkit-51602'); ql.append([[round(float(a), 1) for a in p] for p in prev])
            cv2.imwrite(f'{d}/{j:03d}.png', img, [cv2.IMWRITE_PNG_COMPRESSION, 2])
    if kind == 'g': quads[k] = ql
    print('shot', k, clip, n, flush=True)
    # (graphic scenes with a footage background are handled below)
for k, (t0, t1, clip, src, sp, kind, ex) in enumerate(C['shots']):
    if kind != 'x' or 'bg' not in ex: continue
    d = O + f'shots/{k}'; os.makedirs(d, exist_ok=True); n = int(math.ceil((t1 - t0) * FPS)) + 4
    if len(os.listdir(d)) >= n: continue
    for j, f in frames(FT + ex['bg'] + '.mp4', ex['bgsrc'], n, .6 / FPS):          # the end card's background: slowed, softly blurred
        cv2.imwrite(f'{d}/{j:03d}.jpg', cv2.GaussianBlur(cover(f), (0, 0), 12), [cv2.IMWRITE_JPEG_QUALITY, 85])
    print('bg', k, n, flush=True)
if quads:
    old = json.load(open(O + 'quads.json')) if os.path.exists(O + 'quads.json') else {}; old.update({str(k): v for k, v in quads.items()}); json.dump(old, open(O + 'quads.json', 'w'))
# POWER's portfolio
PF = dict(rr=('robert-raw', 1.0, 40, None, (1280, 720)), re=('robert-edit', 1.0, 40, None, (1280, 720)), il=('iman-luxury', 1.1, 42, None, (1280, 720)),
          lc=('level-complex', 0.6, 24, (57, 64, 1166, 656), (1280, 720)), le=('luke-edit', 0.2, 96, None, (720, 1280)))
for name, (src, t0, n, crop, size) in PF.items():
    d = O + f'clips/{name}'; os.makedirs(d, exist_ok=True)
    for j, f in frames(P + src + '.mp4', t0, n, 1 / FPS):
        if crop: x, y, w, h = crop; f = f[y:y + h, x:x + w]
        cv2.imwrite(f'{d}/{j:03d}.jpg', cv2.resize(f, size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 90])
    print('clip', name, n, flush=True)
