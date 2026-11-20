#!/usr/bin/env python3
"""v2 footage prep -> /dev/shm/five-sunday2/frames/<shot>/NNNN.jpg (30 fps, graded into the film's warm and cold looks).
Green-screen clips are composited first: the screen quad is tracked per frame (largest green contour), our own UI (ui.py) is warped into it, and the key keeps fingers on top.
usage: prep.py [shot ...]"""
import subprocess, os, sys, shutil, numpy as np, cv2
from PIL import Image
from config import *; import ui
def src_path(s): return s if s.startswith('/') else f'{STOCK}/{s}.mp4'
def order(q):                                     # corners -> TL, TR, BR, BL
    q = q[np.argsort(q[:, 1])]; top = q[:2][np.argsort(q[:2, 0])]; bot = q[2:][np.argsort(q[2:, 0])]; return np.array([top[0], top[1], bot[1], bot[0]], np.float32)
def comp(name, c):
    o = f'{SHM}/comp/{name}'; shutil.rmtree(o, ignore_errors=True); os.makedirs(o)
    cap = cv2.VideoCapture(src_path(c['src'])); fps = cap.get(cv2.CAP_PROP_FPS); cap.set(cv2.CAP_PROP_POS_MSEC, c['ss'] * 1000); n = int(c['dur'] * fps); prev = None
    for i in range(n):
        ok, fr = cap.read()
        if not ok: break
        hsv = cv2.cvtColor(fr, cv2.COLOR_BGR2HSV); g = cv2.inRange(hsv, (38, 70, 70), (88, 255, 255)); gc = cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((c.get('close', 19),) * 2, np.uint8))     # closing swallows the tracking crosses
        cs, _ = cv2.findContours(gc, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); cnt = max(cs, key=cv2.contourArea); hull = cv2.convexHull(cnt); q = None
        for eps in (.02, .03, .04, .06):
            ap = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
            if len(ap) == 4: q = order(ap.reshape(4, 2).astype(np.float32)); break
        if q is None: q = order(cv2.boxPoints(cv2.minAreaRect(cnt)).astype(np.float32))
        if name == 'phone':                       # portrait phone, tilted: order along its long axis instead
            b = cv2.boxPoints(cv2.minAreaRect(cnt)).astype(np.float32); b = b[np.argsort(b[:, 1])]; t2 = b[:2][np.argsort(b[:2, 0])]; b2 = b[2:][np.argsort(b[2:, 0])]; q = np.array([t2[0], t2[1], b2[1], b2[0]], np.float32) if q is None else q
        q = q if prev is None else prev * .5 + q * .5; prev = q
        im = cv2.cvtColor(np.array(getattr(ui, c['ui'])(i / max(1, n - 1))), cv2.COLOR_RGB2BGR); h, w = im.shape[:2]
        M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), q); wp = cv2.warpPerspective(im, M, (fr.shape[1], fr.shape[0]), flags=cv2.INTER_AREA)
        poly = np.zeros(fr.shape[:2], np.uint8); cv2.fillConvexPoly(poly, q.astype(np.int32), 255); m = poly if c.get('poly') else cv2.bitwise_and(gc, poly); m = cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3), np.uint8)), (5, 5), 0).astype(np.float32)[..., None] / 255
        fr2 = fr.astype(np.float32); near = cv2.dilate(poly, np.ones((61, 61), np.uint8)) > 0; spill = (hsv[..., 0] > 32) & (hsv[..., 0] < 92) & ((hsv[..., 1] > 60) | (near & (hsv[..., 1] > 25))); fr2[spill, 1] = np.minimum(fr2[spill, 1], (fr2[spill, 0] + fr2[spill, 2]) / 2 + 8)      # despill the rim
        glow = cv2.GaussianBlur(wp.astype(np.float32) * m, (0, 0), 14) * .18
        out = np.clip(fr2 * (1 - m) + wp.astype(np.float32) * m * .96 + glow * (1 - m), 0, 255).astype(np.uint8); cv2.imwrite(f'{o}/{i:04d}.jpg', out, [cv2.IMWRITE_JPEG_QUALITY, 96])
    return o, fps
def lidfix(d):                                   # the laptop lid carries a maker's mark: soften the whole bright lid so no mark is left
    for f in sorted(os.listdir(d)):
        im = cv2.imread(f'{d}/{f}'); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); H, W = im.shape[:2]; m = ((hsv[..., 2] > 205) & (hsv[..., 1] < 45)).astype(np.uint8) * 255; m[:, :int(W * .3)] = 0; m[:, int(W * .78):] = 0; m[:int(H * .25)] = 0
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); mm = np.zeros_like(m)
        for c in cs:
            if cv2.contourArea(c) > 2500: cv2.drawContours(mm, [cv2.convexHull(c)], -1, 255, -1)
        mm = cv2.GaussianBlur(cv2.erode(mm, np.ones((9, 9), np.uint8)), (15, 15), 0).astype(np.float32)[..., None] / 255; bl = cv2.GaussianBlur(im, (0, 0), 30)
        cv2.imwrite(f'{d}/{f}', (im * (1 - mm) + bl * mm).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
def one(s):
    o = f'{SHM}/frames/{s["name"]}'; shutil.rmtree(o, ignore_errors=True); os.makedirs(o); W, H = s.get('size', '1920:1080').split(':'); sp = s.get('speed', 1)
    if s['src'].startswith('comp:'):
        d, fps = comp(s['src'][5:], COMPS[s['src'][5:]]); inp = ['-framerate', str(fps), '-i', d + '/%04d.jpg']; pre = f'trim={s["ss"]}:{s["ss"] + s["dur"] * sp + .2},setpts=PTS-STARTPTS'
    elif s.get('rev'): inp = ['-ss', str(s['ss']), '-t', str(s['rev']), '-i', src_path(s['src'])]; pre = 'reverse,setpts=PTS-STARTPTS'
    else: inp = ['-ss', str(s['ss']), '-t', str(s['dur'] * sp + .3), '-i', src_path(s['src'])]; pre = 'setpts=PTS-STARTPTS'
    vf = f'{pre},setpts=PTS/{sp},fps=30,{s.get("crop", "null")},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},{s["grade"]},setsar=1,format=yuvj444p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inp + ['-an', '-vf', vf, '-frames:v', str(int(round(s['dur'] * 30))), '-q:v', '2', '-start_number', '0', f'{o}/%04d.jpg'], check=True)
    if s.get('lidfix'): lidfix(o)
    print(s['name'], len(os.listdir(o)), flush=True)
if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    want = sys.argv[1:]
    with ThreadPoolExecutor(2) as ex: list(ex.map(one, [s for s in SHOTS if not want or s['name'] in want]))
