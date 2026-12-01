#!/usr/bin/env python3
"""Blender RGBA PNGs -> bloomed WebP sequences for the HTML film: WORK/r3d/<shot>/NNNNN.png -> WORK/frames/3d/<shot>/NNNNN.webp.
Bloom is computed on premultiplied colour (bright pass -> two Gaussian scales) and widens the alpha so the glow also lands on whatever the film
draws underneath. Incremental (existing WebPs are kept); the PNGs of a finished shot can then be deleted to save disk (--clean).
usage: post3d.py [shot ...] [--clean]"""
import os, sys, cv2, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from config import WORK
BLOOM = {'hook16x9': (.55, .62), 'hook9x16': (.55, .62), 'lockA': (.5, .6), 'lockB': (.5, .6), 'mark': (.45, .72)}   # strength, threshold
def one(job):
    src, dst, (k, thr) = job
    im = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255; a = im[..., 3:4]; pm = im[..., :3] * a
    lum = pm.max(2, keepdims=True); br = pm * np.clip((lum - thr) / (1 - thr), 0, 1)
    s = max(im.shape[:2]) / 1080; b1 = cv2.GaussianBlur(br, (0, 0), 9 * s); b2 = cv2.GaussianBlur(br, (0, 0), 38 * s)
    bl = (b1 * .6 + b2 * .9) * k; out = pm + bl; na = np.clip(a + bl.max(2, keepdims=True), 0, 1); col = np.clip(out / np.maximum(na, 1e-4), 0, 1)
    rgba = np.concatenate([col[..., ::-1], na], 2)   # BGR -> RGB
    tmp = dst + '.tmp.webp'; Image.fromarray((rgba * 255 + .5).astype(np.uint8), 'RGBA').save(tmp, 'WEBP', quality=90, method=4); os.replace(tmp, dst)
if __name__ == '__main__':
    shots = [a for a in sys.argv[1:] if not a.startswith('--')] or list(BLOOM)
    for sh in shots:
        si, so = f'{WORK}/r3d/{sh}', f'{WORK}/frames/3d/{sh}'
        if os.path.islink(so): os.remove(so)              # v4: a preview link to v3's frames is replaced by the real sequence
        os.makedirs(so, exist_ok=True)
        if not os.path.isdir(si): continue
        jobs = [(f'{si}/{f}', f'{so}/{f[:-4]}.webp', BLOOM[sh]) for f in sorted(os.listdir(si)) if f.endswith('.png') and not f.endswith('.tmp.png') and not os.path.exists(f'{so}/{f[:-4]}.webp')]
        with ProcessPoolExecutor(2) as ex: list(ex.map(one, jobs))
        print(sh, len(jobs), 'new,', len(os.listdir(so)), 'total')
        if '--clean' in sys.argv:
            for f in os.listdir(si):
                if f.endswith('.png') and os.path.exists(f'{so}/{f[:-4]}.webp'): os.remove(f'{si}/{f}')
