#!/usr/bin/env python3
"""v4 footage prep (cv2 + rembg) into /dev/shm/five-explain/site4:
- shots/<k>/NNN.jpg: footage shots at 1920x1080, speed-ramped where the shot carries a key word (fast, slow-mo at the word, fast), cropped where noted
  (level-complex: top 64 px with the burned-in name; 99910 and 100085: cropped clear of marks);
- shots/<k>/mNNN.png: the speaker cut out (rembg u2net_human_seg) for the depth-layered slams (type behind the person);
- green-screen shots as in v3 (keyed PNG + quads.json); clips/<name>/NNN.jpg: POWER's portfolio sequences for the set pieces.
Run with PYTHONPATH=/dev/shm/py2 (rembg) and U2NET_HOME=/dev/shm/u2net."""
import cv2, json, math, os, sys, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); C = json.load(open(R + '/production/v4_shots.json')); FPS = 30
FT = R + '/assets/footage/'; P = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/'; O = '/dev/shm/five-explain/site4/'
path = lambda n: (FT if n.startswith(('mixkit-', 'coverr-')) else P) + n + '.mp4'
_sess = None
def matte(f):
    global _sess
    from rembg import remove, new_session
    from PIL import Image
    if _sess is None: _sess = new_session('u2net_human_seg')
    small = cv2.resize(f, (640, 360), interpolation=cv2.INTER_AREA); a = np.array(remove(Image.fromarray(small[..., ::-1]), session=_sess, only_mask=True))
    a = cv2.resize(a, (f.shape[1], f.shape[0]), interpolation=cv2.INTER_LINEAR); a = cv2.GaussianBlur(a, (0, 0), 1.2); return np.dstack([f, a])
def read_at(cap, fps, t, st):
    i = int(round(t * fps))
    if i != st['last']:
        if i != st['last'] + 1: cap.set(1, i)
        ok, g = cap.read(); st['last'] = i
        if ok: st['f'] = g
    return st['f']
def cover(f, W=1920, H=1080, fy=.5):
    h, w = f.shape[:2]; s = max(W / w, H / h); f = cv2.resize(f, (int(math.ceil(w * s)), int(math.ceil(h * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    h, w = f.shape[:2]; x0 = (w - W) // 2; y0 = int((h - H) * fy); return f[y0:y0 + H, x0:x0 + W]
def srctimes(t0, t1, src, ex):
    n = int(math.ceil((t1 - t0) * FPS)) + 4; dt = 1 / FPS
    if 'ramp' in ex:                                  # speed: 1.5 fast, easing to 0.3 around the key word (+-0.14 s), back to fast
        out, s = [], src; kt = ex['ramp'] - t0
        for j in range(n):
            out.append(s); lt = j * dt; d = abs(lt - kt); w = 1 if d < .14 else max(0, 1 - (d - .14) / .12); w = .5 - .5 * math.cos(math.pi * w); s += dt * (1.5 - 1.2 * w)
        return out
    sp = ex.get('speed', 1.0); return [src + j * dt * sp for j in range(n)]
def order(q, portrait):
    c = q.mean(0); q = q[np.argsort(np.arctan2(q[:, 1] - c[1], q[:, 0] - c[0]))]
    L = [np.linalg.norm(q[(i + 1) % 4] - q[i]) for i in range(4)]; pair = (0, 2) if ((L[0] + L[2] < L[1] + L[3]) == portrait) else (1, 3)
    top = min(pair, key=lambda i: (q[i][1] + q[(i + 1) % 4][1]) / 2); return np.float32([q[(top + j) % 4] for j in range(4)])
def key(f, prev):
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); green = cv2.inRange(hsv, (35, 70, 60), (88, 255, 255))
    cnt, _ = cv2.findContours(green, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); hull = cv2.convexHull(max(cnt, key=cv2.contourArea)); q = None
    for eps in np.arange(.01, .15, .004):
        ap = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
        if len(ap) <= 4: break
    if len(ap) == 4:
        q = order(ap.reshape(-1, 2).astype(np.float32), True)
        if prev is not None: q = prev * .5 + q * .5
    q = q if q is not None else prev
    hm = np.zeros(f.shape[:2], np.uint8); cv2.fillConvexPoly(hm, hull, 255); green = cv2.bitwise_and(green, cv2.dilate(hm, np.ones((7, 7), np.uint8)))
    screen = green.copy(); cn, hi = cv2.findContours(cv2.morphologyEx(green, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    for ci in range(len(cn)):
        if hi[0][ci][3] >= 0 and cv2.contourArea(cn[ci]) < 9000: cv2.drawContours(screen, cn, ci, 255, -1)
    screen = cv2.morphologyEx(screen, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); a = 255 - cv2.GaussianBlur(cv2.dilate(screen, np.ones((3, 3), np.uint8)), (0, 0), 1.4)
    g2 = f.copy(); spill = (g2[..., 1].astype(np.int16) - np.maximum(g2[..., 0], g2[..., 2]).astype(np.int16)).clip(0, 255); g2[..., 1] = (g2[..., 1] - spill * .9).clip(0, 255).astype(np.uint8)
    return np.dstack([g2, a]), q
only = set(int(x) for x in sys.argv[1].split(',')) if len(sys.argv) > 1 and sys.argv[1] != 'clips' else None
quads = json.load(open(O + 'quads.json')) if os.path.exists(O + 'quads.json') else {}
for k, (t0, t1, kind, srcn, src, ex) in enumerate(C['shots']):
    if only is not None and k not in only: continue
    d = O + f'shots/{k}'; os.makedirs(d, exist_ok=True)
    if kind in ('v', 'g'):
        ts = srctimes(t0, t1, src, ex); cap = cv2.VideoCapture(path(srcn)); fps = cap.get(5); st = dict(last=-1, f=None); prev = None; ql = []
        for j, t in enumerate(ts):
            f = read_at(cap, fps, t, st)
            if 'crop' in ex: x, y, w, h = ex['crop']; f = f[y:y + h, x:x + w]
            f = cover(f, fy=ex.get('fy', .5))
            if kind == 'v':
                cv2.imwrite(f'{d}/{j:03d}.jpg', f, [cv2.IMWRITE_JPEG_QUALITY, 90])
                if ex.get('matte'): cv2.imwrite(f'{d}/m{j:03d}.png', matte(f), [cv2.IMWRITE_PNG_COMPRESSION, 2])
            else:
                img, prev = key(f, prev); ql.append([[round(float(a), 1) for a in p] for p in prev]); cv2.imwrite(f'{d}/{j:03d}.png', img, [cv2.IMWRITE_PNG_COMPRESSION, 2])
        if kind == 'g': quads[str(k)] = ql
        print('shot', k, srcn, len(ts), 'ramp' if 'ramp' in ex else '', 'matte' if ex.get('matte') else '', flush=True)
    if kind == 'x' and 'bg' in ex and ex['bg'].startswith('mixkit'):
        n = int(math.ceil((t1 - t0) * FPS)) + 4; cap = cv2.VideoCapture(path(ex['bg'])); fps = cap.get(5); st = dict(last=-1, f=None)
        for j in range(n): cv2.imwrite(f'{d}/{j:03d}.jpg', cv2.GaussianBlur(cover(read_at(cap, fps, ex['bgsrc'] + j * .6 / FPS, st)), (0, 0), 12), [cv2.IMWRITE_JPEG_QUALITY, 85])
        print('bg', k, n, flush=True)
json.dump(quads, open(O + 'quads.json', 'w'))
if only is None or (len(sys.argv) > 1 and sys.argv[1] == 'clips'):
    snap = [s for s in C['shots'] if s[2] == 'snap'][0]; snap_j = int((snap[5]['snap'] - snap[0]) * FPS) - 2
    for name, (src, t0, n, crop, size) in C['clips'].items():
        d = O + f'clips/{name}'; os.makedirs(d, exist_ok=True); cap = cv2.VideoCapture(path(src)); fps = cap.get(5); st = dict(last=-1, f=None)
        for j in range(n):
            f = read_at(cap, fps, t0 + j / FPS, st)
            if crop: x, y, w, h = crop; f = f[y:y + h, x:x + w]
            f = cv2.resize(f, size, interpolation=cv2.INTER_AREA); cv2.imwrite(f'{d}/{j:03d}.jpg', f, [cv2.IMWRITE_JPEG_QUALITY, 90])
            if name == 're' and snap_j <= j <= snap_j + 34: cv2.imwrite(f'{d}/m{j:03d}.png', matte(cv2.resize(f, (1920, 1080), interpolation=cv2.INTER_CUBIC)), [cv2.IMWRITE_PNG_COMPRESSION, 2])
        print('clip', name, n, flush=True)
