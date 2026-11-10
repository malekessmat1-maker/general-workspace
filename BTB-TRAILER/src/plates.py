#!/usr/bin/env python3
"""Clean plates for the guest camera. The episode burns kinetic captions and cards onto the wall beside the guest exactly on
the strong lines. The camera is locked off, so for each clip we take the per-pixel temporal median of the same shot over
+-25 s (graphics are on screen a minority of the time) as a clean plate of the wall + mic, find where the clip differs from it
(= the burned graphic), and prep.py lays the plate back over that box with a feathered edge.
Writes production/plates.json {clip: {box:[x,y,w,h]} | null} and /dev/shm/btb/plates/<clip>.png. usage: plates.py [clip ...]"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import CLIPS, EP, R, SHM
W, H = 1920, 1080
X0, Y1 = 690, int(.62 * H)          # wall right of the guest's face, above her hands
def frames(a, b, fps):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', EP, '-vf', f'fps={fps}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
os.makedirs(SHM + '/plates', exist_ok=True)
P = os.path.join(R, 'production/plates.json'); res = json.load(open(P)) if os.path.exists(P) else {}
for name, c in CLIPS.items():
    if c['src'] != 'ep' or c.get('cam') != 'guest' or (sys.argv[1:] and name not in sys.argv[1:]): continue
    a, b = c['in'], c['out']; F = frames(a - 0.1, b + 0.1, 10); ref = F[len(F) // 2].astype(np.int16)
    S = frames(a - 40, b + 40, 2)
    st = lambda f: f[int(.72 * H):int(.88 * H), int(.74 * W):].astype(np.int16)
    keep = [f for f in S if np.abs(st(f) - st(ref)).mean() < 5 and np.abs(f[:120, :400].astype(np.int16) - ref[:120, :400]).mean() < 6]
    med = np.median(np.stack([f[:Y1, X0:] for f in keep]), 0).astype(np.int16)
    D = np.abs(F[:, :Y1, X0:].astype(np.int16) - med).max(-1) > 30
    cnt = D.reshape(len(D), -1).sum(1); u = D.mean(0) > 0.05          # present in >8% of the clip's frames
    if cnt.max() < 500 or u.sum() < 300: res[name] = None; print(name, 'clean: max diff px', int(cnt.max()), 'same-shot samples', len(keep)); continue
    rows = np.where(u.sum(1) > 3)[0]; cols = np.where(u.sum(0) > 3)[0]; pad = 40
    x, y = max(X0, X0 + cols.min() - pad), max(0, rows.min() - pad); x2, y2 = min(W, X0 + cols.max() + pad), min(Y1, rows.max() + pad)
    plate = F[len(F) // 2].copy(); plate[:Y1, X0:] = med.astype(np.uint8); Image.fromarray(plate).save(f'{SHM}/plates/{name}.png')
    res[name] = {'box': [int(x), int(y), int(x2 - x), int(y2 - y)]}
    print(name, 'graphic px max', int(cnt.max()), 'box', res[name]['box'], 'same-shot samples', len(keep))
json.dump(res, open(P, 'w'), indent=1)
