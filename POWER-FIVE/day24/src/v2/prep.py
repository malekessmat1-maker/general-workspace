#!/usr/bin/env python3
"""v2 footage prep -> /dev/shm/five-day24b/frames/<shot>/NNNN.jpg (30 fps): POWER's own clips (cropped clear of the sign and the name), the time-lapses, the client's day, the suite.
The suite shot's green monitor is tracked per frame (corners written to production/track-v2.json) so film.js can put the stage on it. usage: prep.py [shot ...]"""
import subprocess, os, sys, shutil, json, numpy as np, cv2
from config import *
def src_path(s): return s if s.startswith('/') else f'{STOCK}/{s}.mp4'
def order(q): q = q[np.argsort(q[:, 1])]; top = q[:2][np.argsort(q[:2, 0])]; bot = q[2:][np.argsort(q[2:, 0])]; return np.array([top[0], top[1], bot[1], bot[0]], np.float32)
def lidfix(d):                                   # the laptop lid carries a maker's mark: soften the whole bright lid so no mark is left
    for f in sorted(os.listdir(d)):
        im = cv2.imread(f'{d}/{f}'); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); H, W = im.shape[:2]; m = ((hsv[..., 2] > 205) & (hsv[..., 1] < 45)).astype(np.uint8) * 255; m[:, :int(W * .3)] = 0; m[:, int(W * .78):] = 0; m[:int(H * .25)] = 0
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); mm = np.zeros_like(m)
        for c in cs:
            if cv2.contourArea(c) > 2500: cv2.drawContours(mm, [cv2.convexHull(c)], -1, 255, -1)
        mm = cv2.GaussianBlur(cv2.erode(mm, np.ones((9, 9), np.uint8)), (15, 15), 0).astype(np.float32)[..., None] / 255; bl = cv2.GaussianBlur(im, (0, 0), 22)
        cv2.imwrite(f'{d}/{f}', (im * (1 - mm) + bl * mm).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
def track(d):                                    # green monitor -> its four corners per frame, normalised to the prepared frame
    out = []; prev = None
    for f in sorted(os.listdir(d)):
        im = cv2.imread(f'{d}/{f}'); H, W = im.shape[:2]; hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); g = cv2.inRange(hsv, (38, 80, 60), (90, 255, 255)); g = cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        cs, _ = cv2.findContours(g, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); c = max(cs, key=cv2.contourArea); hull = cv2.convexHull(c); q = None
        for eps in (.02, .03, .05, .08):
            ap = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
            if len(ap) == 4: q = order(ap.reshape(4, 2).astype(np.float32)); break
        if q is None: q = order(cv2.boxPoints(cv2.minAreaRect(c)).astype(np.float32))
        q = q if prev is None else prev * .6 + q * .4; prev = q; out.append([round(float(v), 5) for p in q for v in (p[0] / W, p[1] / H)])
    return out
def one(s):
    o = f'{SHM}/frames/{s["name"]}'; shutil.rmtree(o, ignore_errors=True); os.makedirs(o); W, H = s.get('size', '1920:1080').split(':'); sp = s.get('speed', 1); fx = s.get('fx', .5)
    if s.get('rev'): inp = ['-ss', str(s['ss']), '-t', str(s['rev']), '-i', src_path(s['src'])]; pre = 'reverse,setpts=PTS-STARTPTS'
    else: inp = ['-ss', str(s['ss']), '-t', str(s.get('src_t', s['dur'] * sp + .3)), '-i', src_path(s['src'])]; pre = 'setpts=PTS-STARTPTS'
    track_pre = s.get('track')
    vf = f'{pre},{s.get("pre", "null")},setpts=PTS/{sp},fps=30,{s.get("crop", "null")},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}:(iw-{W})*{fx}:(ih-{H})/2,{"null" if track_pre else s["grade"]},setsar=1,format=yuvj444p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inp + ['-an', '-vf', vf, '-frames:v', str(int(round(s['dur'] * 30))), '-q:v', '2', '-start_number', '0', f'{o}/%04d.jpg'], check=True)
    if s.get('lidfix'): lidfix(o)
    if track_pre:                                # track on the ungraded frames, then grade them
        json.dump(track(o), open(R + '/production/track-v2.json', 'w')); t = o + '_g'; shutil.rmtree(t, ignore_errors=True); os.makedirs(t)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', f'{o}/%04d.jpg', '-vf', s['grade'] + ',format=yuvj444p', '-q:v', '2', '-start_number', '0', f'{t}/%04d.jpg'], check=True); shutil.rmtree(o); os.rename(t, o)
    print(s['name'], len(os.listdir(o)), flush=True)
if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    want = sys.argv[1:]
    with ThreadPoolExecutor(2) as ex: list(ex.map(one, [s for s in SHOTS if not want or s['name'] in want]))
