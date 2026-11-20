#!/usr/bin/env python3
"""PICK ONE v2 footage prep (cv2), into the RAM disk:
- the three raw/edit pairs: the SAME shot of the SAME speaker, frame-aligned (measured offsets: 0, 0, raw +1 frame), no cutaways inside the countdown. level-complex has a speaker name burned in
  top left (cropped off) and the iman side angle shows a backdrop sign (blurred out in both panels, the same way, because the edit's caption sits above it and a crop would cut the caption).
- the real hand with the green-screen phone: keyed to a PNG with a transparent screen plus the screen's corner positions per frame, so the film can put its own UI on the screen.
- three real viewers and a real commuter crowd, lightly graded."""
import cv2, json, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); C = json.load(open(R + '/production/cues2.json')); FPS = 30; B = C['B']
P = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/'; FT = R + '/assets/footage/'; O = '/dev/shm/five-pick2/site/'
def grab(path, t0, n, fn, step=1 / FPS):
    cap = cv2.VideoCapture(path); fps = cap.get(5); last = -1; f = None; out = 0
    for k in range(n):
        i = int(round((t0 + k * step) * fps))
        if i != last:
            if i != last + 1: cap.set(1, i)
            ok, g = cap.read(); last = i
            if ok: f = g
        fn(k, f)
def softblur(f, x0, y0, x1, y1, sig, dark=.8, feather=60):
    h, w = f.shape[:2]; bl = cv2.GaussianBlur(f, (0, 0), sig) * dark; yy, xx = np.mgrid[0:h, 0:w]
    a = np.clip((xx - x0) / feather, 0, 1) * np.clip((yy - y0) / feather, 0, 1); a = a[..., None].astype(np.float32); return (bl * a + f * (1 - a)).astype(np.uint8)
def pair(name, src, t0, n, kind):
    d = O + 'clips/' + name; os.makedirs(d, exist_ok=True)
    def fn(k, f):
        if kind == 'iman':                                   # sign: lower right. raw is locked off; the edit pushes in a little, so its patch starts further left/up
            f = softblur(f, 985 if name == 'r1e' else 990, 395 if name == 'r1e' else 360, 1280, 720, 26); f = cv2.resize(f[64:720, 57:1223], (880, 495), interpolation=cv2.INTER_AREA)
        elif kind == 'wide': f = cv2.resize(f, (880, 495), interpolation=cv2.INTER_AREA)
        else: f = cv2.resize(f[64:1088, 0:720], (560, 797), interpolation=cv2.INTER_AREA)
        cv2.imwrite(f'{d}/{k:03d}.jpg', f, [cv2.IMWRITE_JPEG_QUALITY, 92])
    grab(P + src + '.mp4', t0, n, fn); print(name, n, flush=True)
N1, N2, N3 = 107, 126, 123
pair('r1e', 'level-complex', 4.9, N1, 'iman'); pair('r1r', 'iman-raw', 4.9, N1, 'iman')
pair('r2e', 'robert-edit', 1.0, N2, 'wide'); pair('r2r', 'robert-raw', 1.0, N2, 'wide')
pair('r3e', 'luke-edit', 2.5, N3, 'tall'); pair('r3r', 'luke-raw', 2.5 + 1 / 30, N3, 'tall')
# ---- the hand and the phone ----
quads = {}
def thumb(seg, t0, n):
    d = O + 'thumb/' + seg; os.makedirs(d, exist_ok=True); quads[seg] = []; st = {'q': None}
    def fn(k, f):
        hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); green = cv2.inRange(hsv, (35, 80, 70), (88, 255, 255))
        cnt, _ = cv2.findContours(green, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); hull = cv2.convexHull(max(cnt, key=cv2.contourArea))
        for eps in np.arange(.01, .15, .004):
            ap = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
            if len(ap) <= 4: break
        q = ap.reshape(-1, 2).astype(np.float32)
        if len(q) == 4:
            s = q.sum(1); df = q[:, 0] - q[:, 1]; q = np.float32([q[s.argmin()], q[df.argmax()], q[s.argmax()], q[df.argmin()]])      # TL, TR, BR, BL
            st['q'] = q if st['q'] is None else st['q'] * .55 + q * .45                                                             # a little smoothing against thumb occlusion
        q = st['q']; quads[seg].append([[round(float(a), 1) for a in p] for p in q])
        hm = np.zeros(f.shape[:2], np.uint8); cv2.fillConvexPoly(hm, hull, 255); green = cv2.bitwise_and(green, cv2.dilate(hm, np.ones((7, 7), np.uint8)))     # only the screen: not green leaves behind it
        screen = green.copy(); cn, hi = cv2.findContours(cv2.morphologyEx(green, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        for ci in range(len(cn)):                                # holes in the green that the thumb does not reach are the tracking markers printed on the screen: key them too
            if hi[0][ci][3] >= 0 and cv2.contourArea(cn[ci]) < 9000: cv2.drawContours(screen, cn, ci, 255, -1)
        screen = cv2.morphologyEx(screen, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); a = 255 - cv2.GaussianBlur(cv2.dilate(screen, np.ones((3, 3), np.uint8)), (0, 0), 1.6)
        g2 = f.copy(); spill = (g2[..., 1].astype(np.int16) - np.maximum(g2[..., 0], g2[..., 2]).astype(np.int16)).clip(0, 255); g2[..., 1] = (g2[..., 1] - spill * .85).clip(0, 255).astype(np.uint8)   # green spill off the fingers
        cv2.imwrite(f'{d}/{k:04d}.png', np.dstack([g2, a]), [cv2.IMWRITE_PNG_COMPRESSION, 3])
    grab(FT + 'coverr-scrolling-on-green-screen-iphone-2240.mp4', t0, n, fn); print('thumb', seg, n, flush=True)
bf = lambda b: int(round(b * B * FPS))
thumb('o', 0.2, bf(7) + 2); thumb('h1', 11.7, bf(1) + 2); thumb('h2', 9.2, bf(1) + 2)
json.dump(quads, open(O + 'quads.json', 'w'))
# ---- real viewers, real crowd ----
def plain(name, clip, t0, n, crop=None, gain=1.0, tint=(1, 1, 1), sat=1.0, gamma=1.0):
    d = O + name; os.makedirs(d, exist_ok=True)
    def fn(k, f):
        if crop: x, y, w = crop; f = cv2.resize(f[y:y + int(w * 9 / 16), x:x + w], (1920, 1080), interpolation=cv2.INTER_CUBIC)
        x = f.astype(np.float32) / 255; lum = x.mean(2, keepdims=True); x = lum + (x - lum) * sat; x = np.power(np.clip(x, 0, 1), gamma) * gain * np.float32(tint)
        cv2.imwrite(f'{d}/{k:04d}.jpg', np.clip(x * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
    grab(FT + clip + '.mp4', t0, n, fn); print(name, n, flush=True)
plain('view/a', 'coverr-outdoor-messaging-break', 7.6, bf(2) + 2, crop=(240, 60, 1500), gamma=1.08)
plain('view/b', 'coverr-woman-looking-at-her-phone-8918', 9.3, bf(1) + 2, crop=(380, 100, 1500), gain=1.25, gamma=.92)
plain('view/c', 'coverr-a-man-looking-at-his-phone-in-his-home-late-at-night-631', 6.0, bf(1) + 2, crop=(300, 0, 1560), gain=1.15)
plain('crowd', 'coverr-subway-handle-2187', 1.0, bf(14) + 2, gain=.62, tint=(1.12, .96, .92), gamma=1.15)
