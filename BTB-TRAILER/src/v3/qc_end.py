#!/usr/bin/env python3
"""v3 ending QC. usage: qc_end.py <export.mp4> <16x9|9x16>
 - frame-by-frame over the last 12 s: longest run of identical consecutive frames (mean abs diff < 0.02 of 255 on the full-res luma),
   reported for the part before the final lockup and inside it; plus the mean frame-to-frame change inside the glass tile during the hold
 - 6 fps sheet of the ending, and a side-by-side still of the settled glass mark next to the client's PNG"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit3 import *
V, F = sys.argv[1], sys.argv[2]; C = json.load(open(os.path.join(PROD, 'cues.json'))); D = C['D']; W, H = (1920, 1080) if F == '16x9' else (1080, 1920)
t0 = D - 12.0; raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t0:.3f}', '-i', V, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
G = np.frombuffer(raw, np.uint8).reshape(-1, H, W); d = np.abs(np.diff(G.astype(np.int16), axis=0)).mean((1, 2)); ts = t0 + np.arange(1, len(G)) / 30
def longest(mask):
    best = cur = 0; at = None
    for i, m in enumerate(mask):
        cur = cur + 1 if m else 0
        if cur > best: best, at = cur, i
    return best, (round(float(ts[at - best + 1]), 2) if best else None)
same = d < 0.02; lk = ts >= C['lock']
a, at_a = longest(same & ~lk); b, at_b = longest(same & lk)
tx, ty, tsz = (1190, 286, 420) if F == '16x9' else (340, 870, 400)
hold = ts >= C['lock'] + C['glass']['sw1']; tile = np.abs(np.diff(G[:, ty:ty + tsz, tx:tx + tsz].astype(np.int16), axis=0)).mean((1, 2))
print(f'{F}: last 12 s = {len(G)} frames. Longest run of identical frames before the lockup: {a} frame(s)' + (f' at {at_a}s' if a else '') + f'; inside the lockup: {b} frame(s).')
print(f'   min / mean frame-to-frame change (0-255 luma): whole frame {d.min():.3f} / {d.mean():.3f}; glass tile during the hold {tile[hold].min():.3f} / {tile[hold].mean():.3f}')
O = os.path.join(R, 'production/v3/progress'); sz = '384:216' if F == '16x9' else '216:384'; til = '9x8' if F == '16x9' else '18x4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{D - 12:.3f}', '-i', V, '-vf', f"fps=6,scale={sz},drawtext=text='%{{pts\\:hms}}':x=4:y=4:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.6,tile={til}", '-frames:v', '1', f'{O}/{F}-6fps-ending.jpg'], check=True)
# settled glass (during the first light sweep, like the client's "highlight" PNG) vs the PNG
ts_ = C['lock'] + C['glass']['sw0'] + 0.55 * (C['glass']['sw1'] - C['glass']['sw0'])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{ts_:.3f}', '-i', V, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
fr = Image.fromarray(np.frombuffer(raw, np.uint8).reshape(H, W, 3)); pad = int(tsz * 0.02); mine = fr.crop((tx - pad, ty - pad, tx + tsz + pad, ty + tsz + pad)).resize((640, 640), Image.LANCZOS)
ref = Image.open(os.path.join(R, '../POWER-LAUNCH-FILM/exports/logos/POWER-logo-liquid-glass-highlight.png')).convert('RGB').resize((640, 640), Image.LANCZOS)
out = Image.new('RGB', (1300, 640), (250, 242, 231)); out.paste(ref, (0, 0)); out.paste(mine, (660, 0)); out.save(f'{O}/{F}-glass-vs-client-png.jpg', quality=90)
a_, b_ = np.asarray(ref.resize((200, 200))).astype(float), np.asarray(mine.crop((12, 12, 628, 628)).resize((200, 200))).astype(float)
print(f'   settled glass vs client PNG (left = client PNG, right = this render, t={ts_:.2f}s): mean abs difference {np.abs(a_ - b_).mean():.1f} / 255 -> {O}/{F}-glass-vs-client-png.jpg')
