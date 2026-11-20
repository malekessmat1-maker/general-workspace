#!/usr/bin/env python3
"""MISSION v2 footage on the RAM disk.
Stock (Mixkit 516xx series: one streamer, one room; Coverr crowd/viewers): frame sequences at the source frame numbers, graded into one look.
Green screens (monitor in 51602 / 51614, phone in 100085): per-frame foreground PNG with the green keyed out + the tracked screen quad (tracks.json), so that
our own gameplay / call UI is composited onto the real screen. POWER portfolio clips for the billboards as in v1 (cropped clear of name and sign, flash frames skipped)."""
import subprocess, os, json, sys, numpy as np, cv2
from config import *
F = SHM + '/frames'; os.makedirs(F, exist_ok=True)
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def seq(name, src, f0, f1, vf='null', size='1920:1080', q=4):
    d = f'{F}/{name}'; os.makedirs(d, exist_ok=True)
    run(['-i', src, '-vf', f"select='between(n,{f0},{f1})',{vf},scale={size}:flags=lanczos,setsar=1,format=yuvj420p", '-vsync', '0', '-q:v', str(q), '-start_number', str(f0), f'{d}/%04d.jpg']); print(name, len(os.listdir(d)), flush=True)
ROOM = 'eq=contrast=1.08:saturation=1.12:gamma=1.06'                       # the streamer's room: already teal and dark, lift a touch
DUSK = 'eq=contrast=1.12:saturation=1.15:brightness=-0.03,colorbalance=rs=.10:bs=.06:rm=.08:bm=.04:rh=.06:bh=-.04,vignette=PI/4.5'   # daylight stock -> warm magenta dusk
S = STOCK + '/'
def key(name, src, f0, f1, crop=None, grade=None):
    """green screen -> fg PNG (alpha 0 on the screen, despilled) + quad track"""
    d = f'{F}/{name}'; os.makedirs(d, exist_ok=True); cap = cv2.VideoCapture(src); cap.set(cv2.CAP_PROP_POS_FRAMES, f0); quads = []
    for n in range(f0, f1 + 1):
        ok, im = cap.read()
        if not ok: break
        if crop: x, y, w, h = crop; im = cv2.resize(im[y:y + h, x:x + w], (1920, 1080), interpolation=cv2.INTER_LANCZOS4)
        f = im.astype(np.float32); bl, g, r = f[..., 0], f[..., 1], f[..., 2]; dom = g - np.maximum(r, bl)
        m = (dom > 55).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); c0 = max(cs, key=cv2.contourArea); bx, by, bw, bh = cv2.boundingRect(c0); cs = [c for c in cs if cv2.contourArea(c) > 2500 and bx - 90 < c.reshape(-1, 2)[:, 0].mean() < bx + bw + 90 and by - 90 < c.reshape(-1, 2)[:, 1].mean() < by + bh + 90]; hull = cv2.convexHull(np.concatenate(cs))      # the mic can split the screen into several green patches
        q = None
        for e in np.linspace(.01, .08, 15):
            ap = cv2.approxPolyDP(hull, e * cv2.arcLength(hull, True), True)
            if len(ap) == 4: q = ap.reshape(4, 2).astype(np.float32); break
        if q is None: q = cv2.boxPoints(cv2.minAreaRect(hull))
        quads.append(q)
        big = np.zeros_like(m); cv2.drawContours(big, cs, -1, 1, -1); big = cv2.dilate(big, np.ones((9, 9), np.uint8))
        a = np.clip((dom - 18) / 40, 0, 1) * big; a = cv2.GaussianBlur(a, (0, 0), 1.2); alpha = 1 - a
        g2 = np.minimum(g, np.maximum(r, bl) + 6); f[..., 1] = np.where(big > 0, g2, np.minimum(g, np.maximum(r, bl) * 1.0 + 40))        # despill near the screen, tame the green cast elsewhere
        if grade is not None: f = grade(f)
        out = np.dstack([np.clip(f, 0, 255), alpha * 255]).astype(np.uint8); cv2.imwrite(f'{d}/{n:04d}.png', out, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    Q = np.array(quads)                                                      # order each quad TL,TR,BR,BL then smooth over time
    def order(q):
        c = q.mean(0); ang = np.arctan2(q[:, 1] - c[1], q[:, 0] - c[0]); q = q[np.argsort(ang)]; i = np.argmin(q[:, 0] + q[:, 1] * (1 if name != 'phone' else .2)); return np.roll(q, -i, 0)
    Q = np.array([order(q) for q in Q]); k = 7; pad = np.concatenate([Q[:1].repeat(k // 2, 0), Q, Q[-1:].repeat(k // 2, 0)]); Qs = np.stack([pad[i:i + len(Q)] for i in range(k)]).mean(0)
    print(name, len(Q), 'quad0', Qs[0].round().tolist(), flush=True); return {str(f0 + i): Qs[i].round(1).tolist() for i in range(len(Qs))}
def night(f):                                                                # daylight desk -> the same desk at 4 AM
    f = f * np.array([.34, .30, .22], np.float32) + np.array([14, 8, 4], np.float32); return f
what = sys.argv[1:] or ['key', 'stock', 'port']
if 'key' in what:
    T = {}
    T = json.load(open(SHM + '/tracks.json')) if os.path.exists(SHM + '/tracks.json') and 'only' in what else {}
    if 'only' not in what: T['open'] = key('open', S + '51602.mp4', 40, 170); T['phone'] = key('phone', S + '100085.mp4', 60, 170, crop=(420, 240, 1040, 585), grade=night)
    T['mon'] = key('mon', S + '51614.mp4', 0, 138)
    json.dump(T, open(SHM + '/tracks.json', 'w'))
if 'stock' in what:
    seq('cam13', S + '51613.mp4', 96, 403, ROOM); seq('cam12', S + '51612.mp4', 0, 256, ROOM); seq('cam05', S + '51605.mp4', 96, 407, ROOM)
    seq('hands', S + '51603.mp4', 20, 110, ROOM); seq('keys', S + '51609.mp4', 60, 150, ROOM)
    seq('cheer', S + 'cv-cheering-crowd-1136.mp4', 20, 120, DUSK); seq('friends', S + 'cv-group-of-friends-laughing-2882.mp4', 60, 150, DUSK); seq('couple', S + 'cv-a-couple-looking-at-something-on-a-smartphone-7757.mp4', 60, 150, DUSK)
    seq('rave', S + 'cv-people-at-a-rave-8099.mp4', 40, 130, DUSK + ',crop=1798:1012:61:0'); seq('late', S + 'cv-a-man-looking-at-his-phone-in-his-home-late-at-night-631.mp4', 60, 150, ROOM)
if 'port' in what:
    Pf = PORTF + '/'
    def pseq(name, src, ss, d, vf, size='384:216', start=1):
        os.makedirs(f'{F}/{name}', exist_ok=True); run(['-ss', str(ss), '-t', str(d), '-i', Pf + src + '.mp4', '-filter_complex', f'{vf},fps=30,scale={size},setsar=1,format=yuvj420p', '-q:v', '3', '-start_number', str(start), f'{F}/{name}/%04d.jpg']); n = len(os.listdir(f'{F}/{name}')); print(name, n); return n
    LC = 'crop=1156:650:62:70'; n = pseq('bb0', 'level-complex', 0.3, 2.0, LC); n = pseq('bb0', 'level-complex', 3.0, 1.9, LC, start=n + 1); n = pseq('bb0', 'level-complex', 8.45, 0.95, LC, start=n + 1)
    pseq('bb1', 'robert-edit', 0.6, 2.0, 'null'); pseq('bb2', 'luke-edit', 2.5, 2.0, 'split[a][b];[a]scale=1280:720,gblur=sigma=30,eq=brightness=-0.25[bg];[b]scale=405:720[fg];[bg][fg]overlay=(W-w)/2:0'); pseq('bb3', 'iman-luxury', 1.0, 1.9, 'null')
