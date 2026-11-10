#!/usr/bin/env python3
"""Rebuild the RAM-disk media cache (/dev/shm/ps/media is wiped on container restart) from POWER's portfolio:
the hero frame, the three plates, the 12 consecutive frames around a real cut, the two colour-match shots with their
sampled swatches + a real vectorscope plot, and the beat-6 clip. Everything shown is real pixels; samples -> production/samples.json."""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import PORT, SHM, R
M = SHM + '/media'; os.makedirs(M, exist_ok=True)
def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
def frame(clip, n):
    """exact source frame n (30 fps) as RGB"""
    p = f'{M}/_f.png'; ff('-i', f'{PORT}/{clip}.mp4', '-vf', f'select=eq(n\\,{n})', '-frames:v', '1', '-update', '1', p)
    im = Image.open(p).convert('RGB'); im.load(); os.remove(p); return im
def crop(im, box, size, name, sharpen=60):
    o = im.crop(box).resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, sharpen, 2)); o.save(f'{M}/{name}.jpg', quality=93, subsampling=0)
META = {}
# beat 3: the hero frame: level-medium, frame 276 (00:00:09:06): a watch movement, clean of captions
h = frame('level-medium', 276); META['hero'] = dict(clip='level-medium', frame=276)
crop(h, (0, 0, 1280, 720), (1920, 1080), 'hero'); crop(h, (250, 0, 826, 720), (1152, 1440), 'hero_v')
# beat 4: three plates from three different edits (4:5 for 16:9, 5:4 for 9:16)
PL = [('iman-luxury', 165, (420, 0, 996, 720), (130, 0, 1030, 720)), ('podcast-neon', 9, (0, 40, 720, 940), (0, 70, 720, 646)), ('chess-3d', 315, (500, 0, 1076, 720), (330, 0, 1230, 720))]
for i, (c, n, b45, b54) in enumerate(PL, 1):
    f = frame(c, n); crop(f, b45, (800, 1000), f'plate{i}'); crop(f, b54, (1000, 800), f'plate{i}_v'); META[f'plate{i}'] = dict(clip=c, frame=n)
# beat 5: 12 consecutive frames of robert-doc around the real hard cut at frame 346
CUT0, CUTN = 340, 12
for k in range(CUTN): frame('robert-doc', CUT0 + k).resize((640, 360), Image.LANCZOS).save(f'{M}/cut{k:02d}.jpg', quality=92)
a = np.asarray(frame('robert-doc', 345).resize((64, 36)), float); b = np.asarray(frame('robert-doc', 346).resize((64, 36)), float); c = np.asarray(frame('robert-doc', 344).resize((64, 36)), float)
META['cut'] = dict(clip='robert-doc', first=CUT0, n=CUTN, cut_at=346, diff_at_cut=round(float(np.abs(a - b).mean()), 1), diff_before=round(float(np.abs(a - c).mean()), 1))
# beat 6: a real clip (luke-raw, no burned-in captions), 4:5 crop
if not os.path.exists(f'{M}/clip6.mp4'):
    ff('-ss', '2.0', '-t', '6.0', '-i', f'{PORT}/luke-raw.mp4', '-vf', 'crop=720:900:0:30,scale=800:1000:flags=lanczos,unsharp=5:5:0.5', '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-g', '1', '-r', '30', f'{M}/clip6.mp4')
META['clip6'] = dict(clip='luke-raw', start_s=2.0)
# beat 7: two shots from one edit + three samples each (mean of a small patch of the actual pixels) + vectorscope
SH = json.load(open(os.path.join(R, 'src/shots.json')))
A = frame(SH['clip'], SH['a']['frame']); B = frame(SH['clip'], SH['b']['frame'])
crop(A, (0, 0, 1280, 720), (1280, 720), 'shotA', 30); crop(B, tuple(SH['b_crop']), (1280, 720), 'shotB', 30)
def patch(im, x, y, r=7): return [int(round(v)) for v in np.asarray(im, float)[y - r:y + r + 1, x - r:x + r + 1].reshape(-1, 3).mean(0)]
S = dict(clip=SH['clip'], a=dict(frame=SH['a']['frame'], pts=SH['a']['pts'], rgb=[patch(A, *p) for p in SH['a']['pts']]), b=dict(frame=SH['b']['frame'], pts=SH['b']['pts'], rgb=[patch(B, *p) for p in SH['b']['pts']]))
SCOPE_GAIN = 4.0   # the scope is shown magnified x4 (the footage is deliberately low in saturation)
def scope(ims, name, n=520):
    """Cb/Cr scatter of the actual pixels (BT.709), as a soft bone-white plot on transparent"""
    acc = np.zeros((n, n))
    for im in ims:
        p = np.asarray(im.resize((320, 180)), float).reshape(-1, 3) / 255; y = p @ [0.2126, 0.7152, 0.0722]
        cb = (p[:, 2] - y) / 1.8556; cr = (p[:, 0] - y) / 1.5748
        x = np.clip((0.5 + cb * SCOPE_GAIN) * n, 0, n - 1).astype(int); yy = np.clip((0.5 - cr * SCOPE_GAIN) * n, 0, n - 1).astype(int); np.add.at(acc, (yy, x), 1)
    from scipy.ndimage import gaussian_filter
    acc = gaussian_filter(acc, 2.2); al = np.clip(acc / np.percentile(acc[acc > 0], 99.2), 0, 1) ** 0.55
    out = np.zeros((n, n, 4), np.uint8); out[..., :3] = (245, 242, 236); out[..., 3] = (al * 235).astype(np.uint8); Image.fromarray(out).save(f'{M}/{name}.png')
scope([A], 'scopeA'); scope([B], 'scopeB')
json.dump(dict(meta=META, samples=S), open(os.path.join(R, 'production/samples.json'), 'w'), indent=1)
print(json.dumps(S), META['cut'])
