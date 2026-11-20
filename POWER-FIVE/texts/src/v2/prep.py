#!/usr/bin/env python3
"""Cuts, reframes and grades the real footage into 1920x1080 30 fps frames in the RAM disk (one folder per shot), and blurs the third-party marks in it (a headphone emblem,
a sticker, a laptop lid logo), which are followed frame by frame with template matching. Also extracts the two POWER stills of the photo message. usage: prep.py [--debug]"""
import cv2, json, os, sys, subprocess, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); C = json.load(open(R + '/production/cues2.json')); FPS = C['FPS']
O = '/dev/shm/five-texts2/site/'; os.makedirs(O, exist_ok=True); DBG = '--debug' in sys.argv
def frames(clip):
    cap = cv2.VideoCapture(f"{R}/assets/footage/{C['F'][clip]}.mp4"); fps = cap.get(5); out = []
    while True:
        ok, f = cap.read()
        if not ok: break
        out.append(f)
    return out, fps
def track(fr, fps, seed_t, x, y, r):
    """follow a small patch forward and backward from its seed frame; returns {frame: (x, y)}"""
    g = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in fr]; s = int(round(seed_t * fps)); h = 30; pos = {s: (x, y)}
    for step in (1, -1):
        px, py = x, y; tpl = g[s][y - h:y + h, x - h:x + h].copy(); i = s + step
        while 0 <= i < len(g):
            m = 36; x0, y0 = int(px) - h - m, int(py) - h - m
            if x0 < 0 or y0 < 0 or x0 + 2 * (h + m) > g[i].shape[1] or y0 + 2 * (h + m) > g[i].shape[0]: break     # left the frame
            res = cv2.matchTemplate(g[i][y0:y0 + 2 * (h + m), x0:x0 + 2 * (h + m)], tpl, cv2.TM_CCOEFF_NORMED); _, sc, _, loc = cv2.minMaxLoc(res)
            if sc > .5: px, py = x0 + loc[0] + h, y0 + loc[1] + h
            if sc > .8: tpl = cv2.addWeighted(tpl, .7, g[i][int(py) - h:int(py) + h, int(px) - h:int(px) + h], .3, 0)
            pos[i] = (int(px), int(py)); i += step
    return pos
def grade(img, warm):
    x = img.astype(np.float32) / 255; lum = x.mean(2, keepdims=True)
    x = lum + (x - lum) * (.82 + .1 * warm)                                             # a little less saturation
    x = np.power(np.clip(x, 0, 1), 1.20 - .08 * warm) * (.92 + .06 * warm)                # night exposure
    cool = np.array([1.16, .97, .80], np.float32); wm = np.array([.98, 1.0, 1.05], np.float32)      # BGR gains: cool night, then warmer
    sh = 1 - np.clip(lum * 1.6, 0, 1)                                                    # tint mostly the shadows and mids; the lamp stays warm
    x = x * (1 + ((cool * (1 - warm) + wm * warm) - 1) * (.35 + .65 * sh))
    return np.clip(x * 255, 0, 255).astype(np.uint8)
def do_shot(s, fr, fps, trk):
    n = int(round((s['t'][1] - s['t'][0]) * FPS)); d = O + 'shots/' + s['id']; os.makedirs(d, exist_ok=True)
    for k in range(n):
        i = min(len(fr) - 1, int(round((s['src'] + k / FPS) * fps))); f = fr[i].copy()
        for p, r in trk:
            if i in p:
                x, y = p[i]; R2 = int(r * 1.5); x0, y0, x1, y1 = max(0, x - R2), max(0, y - R2), min(1920, x + R2), min(1080, y + R2); roi = f[y0:y1, x0:x1]
                bl = cv2.GaussianBlur(roi, (0, 0), r * .42); yy, xx = np.mgrid[y0:y1, x0:x1]; a = np.clip(1.5 - np.hypot(xx - x, yy - y) / r, 0, 1)[..., None]
                f[y0:y1, x0:x1] = (bl * a + roi * (1 - a)).astype(np.uint8)
        u = k / max(1, n - 1); x, y, w = [a + (b - a) * u for a, b in zip(s['c0'], s['c1'])]; h = w * 9 / 16
        M = np.float32([[1920 / w, 0, -x * 1920 / w], [0, 1080 / h, -y * 1080 / h]]); f = cv2.warpAffine(f, M, (1920, 1080), flags=cv2.INTER_CUBIC if w < 1900 else cv2.INTER_LINEAR)
        cv2.imwrite(f'{d}/{k:04d}.jpg', grade(f, s['warm']), [cv2.IMWRITE_JPEG_QUALITY, 93])
    print('shot', s['id'], n, flush=True)
for clip in sorted(set(s['clip'] for s in C['SHOTS'])):          # one clip in memory at a time
    fr, fps = frames(clip); trk = [(track(fr, fps, t, x, y, r), r) for c, t, x, y, r in C['PATCH'] if c == clip]
    print(clip, len(fr), 'frames at', round(fps, 3), '| patches', [len(p) for p, _ in trk], flush=True)
    if DBG:
        for k, (p, r) in enumerate(trk):
            ks = sorted(p)[::max(1, len(p) // 16)][:16]; tiles = [cv2.resize(fr[i][max(0, p[i][1] - 80):p[i][1] + 80, max(0, p[i][0] - 80):p[i][0] + 80], (160, 160)) for i in ks]
            cv2.imwrite(f'{R}/production/progress/track_{clip}_{k}.jpg', np.hstack(tiles))
    else:
        for s in C['SHOTS']:
            if s['clip'] == clip: do_shot(s, fr, fps, trk)
    del fr
if DBG: sys.exit()
P = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/'
for name, src in (('raw', 'iman-raw'), ('edit', 'level-complex')):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '2.10', '-i', P + src + '.mp4', '-frames:v', '1', '-vf', 'crop=1166:656:57:64,scale=800:450:flags=lanczos', '-q:v', '2', O + name + '.jpg'], check=True)
