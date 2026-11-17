#!/usr/bin/env python3
"""Rebuild the RAM-disk media cache (/dev/shm/mk/media is wiped on container restart):
portfolio clips -> trimmed/slow-motion panel clips, the clean held frame for stage 8, watercolour underpaintings."""
import os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import PORT, SHM
M = SHM + '/media'; os.makedirs(M, exist_ok=True)
def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
def frame(clip, t, size=None):
    p = f'{M}/_f.png'; ff('-ss', f'{t:.3f}', '-i', f'{PORT}/{clip}.mp4', '-frames:v', '1', p); im = Image.open(p).convert('RGB'); im.load(); os.remove(p); return im
ENC = ['-an', '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-g', '15', '-r', '30']
# one grade for all of POWER's footage: soft halation on the highlights, filmic contrast, a little warmth in the mids
GRADE = "split[ga][gb];[gb]gblur=sigma=14,curves=all='0/0 0.55/0 1/1'[gg];[ga][gg]blend=all_mode=screen:all_opacity=0.32,eq=contrast=1.06:saturation=1.1,colorbalance=rm=0.035:bm=-0.03:rh=0.03:bh=-0.03,scale=trunc(iw/2)*2:trunc(ih/2)*2"
# rebuild (container reset): portfolio clips no longer on POWER-LAUNCH-FILM/assets/portfolio are replaced, per output, by the closest clip the website still serves
SUB = {'p1': ('btb-ep2', 0.3, 3.2, None), 'p2': ('luke-raw', 0.3, 4.0, 'crop=720:1180:0:0'), 'p3': ('iman-luxury', 1.0, 4.0, None), 'p5': ('robert-edit', 5.05, 4.0, None),
       'm1': ('iman-luxury', 7.4, 1.0, None), 'm3': ('stream-bg', 0.5, 1.0, 'crop=540:304:0:200,scale=1280:720'), 'v0': ('stream-bg', 0.5, 1.0, None), 'v1': ('luke-edit', 2.2, 1.0, None),
       'v2': ('btb-ep2', 0.55, 1.0, 'crop=405:720:420:0'),
       # the held shot: chess-3d -> the clean, caption-free close-up of the watch in hand (iman-luxury-full, 60 fps), 4 s slowed to 6.4 s, cropped clear of its lower-third label
       'feel': ('iman-luxury-full', 30.0, 4.0, 'crop=960:540:320:0,scale=1280:720:flags=lanczos,setpts=1.6*PTS')}
def cut(clip, ss, dur, out, vf=None):
    if os.path.exists(f'{M}/{out}.mp4'): return
    if not os.path.exists(f'{PORT}/{clip}.mp4') and out in SUB:
        c2, ss, d2, v2 = SUB[out]; print(f'  substitute {out}: {clip} -> {c2}', flush=True); clip = c2
        if out == 'feel': vf = v2 + ',' + vf.split(',', 0)[0] if vf else v2; dur = d2
        else: vf = v2; dur = d2
    vf = (vf + ',' if vf else '') + GRADE
    ff('-ss', f'{ss}', '-t', f'{dur}', '-i', f'{PORT}/{clip}.mp4', '-vf', vf, *ENC, f'{M}/{out}.mp4')
# panel clips (film order). 16:9 panels; vertical sources are cropped to a 16:9 band that avoids their captions.
cut('iman-edit', 4.25, 5.2, 'p0')                                                         # the creator (hero panel -> full bleed)
cut('eric-edmonds', 2.20, 3.2, 'p1', 'crop=720:405:0:330')                             # the camera's subject (vertical source, 16:9 band clear of its captions)
cut('luke-podcast', 0.30, 4.0, 'p2', 'crop=720:1180:0:0')                                 # vertical: plays inside the sketched phone
cut('mg-thumbnail-design', 7.55, 4.0, 'p3')                                               # the play button
cut('luke-edit', 10.38, 0.74, 'p4', 'crop=720:405:0:250,minterpolate=fps=60:mi_mode=blend,setpts=2*PTS')   # the crowd, half speed only
cut('robert-doc', 5.05, 4.0, 'p5')
# montage: one clip per beat after the hero breaks out of the page
cut('level-complex', 8.72, 0.76, 'm0'); cut('mg-thumbnail-design', 12.2, 1.0, 'm1'); cut('level-medium', 9.85, 1.0, 'm2'); cut('podcast-neon', 2.95, 1.0, 'm3', 'crop=720:405:0:0')
cut('podcast-neon', 2.95, 1.0, 'v0'); cut('luke-type3', 2.2, 1.0, 'v1'); cut('eric-edmonds', 0.55, 1.0, 'v2'); cut('luke-edit', 10.40, 0.72, 'v3')
# the held shot: real moving footage with no burned-in caption (chess-3d), graded warm so it lands as colour, not monochrome
cut('chess-3d', 7.6, 6.4, 'feel', 'eq=contrast=1.06:brightness=0.015,colorbalance=rs=0.22:gs=0.05:bs=-0.26:rm=0.20:gm=0.04:bm=-0.20:rh=0.12:gh=0.04:bh=-0.10,eq=saturation=1.15')
if not os.path.exists(f'{M}/loop.mp4'): import shutil; shutil.copy(f'{M}/p0.mp4', f'{M}/loop.mp4')     # replaced by a pass-1 excerpt of the film itself (render.sh)
# the held shot: the sunset wing in level-medium only exists under a burned-in caption, except two frames.
# 3.367 s is clean but for the first caption stroke; patch that spot from 3.333 s (which only has a fading flare elsewhere).
a = np.asarray(frame('level-medium', 3.367)).astype(float)
from scipy.ndimage import gaussian_filter, binary_dilation
h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
# the sky there is horizontal bands, so rebuild that spot row by row from the clean sky left and right of it
x0, x1, y0, y1 = 350, 570, 290, 492
fill = a.copy(); t = np.linspace(0, 1, x1 - x0)[None, :, None]
L = gaussian_filter(a[y0:y1, x0 - 22:x0].mean(1), (3, 0))[:, None, :]; Rr = gaussian_filter(a[y0:y1, x1:x1 + 22].mean(1), (3, 0))[:, None, :]
fill[y0:y1, x0:x1] = L * (1 - t) + Rr * t
m = np.clip(2.2 - np.hypot((xx - 458) / 100, (yy - 392) / 96) * 2.2, 0, 1)[..., None]
wing = Image.fromarray(np.clip(a * (1 - m) + fill * m, 0, 255).astype(np.uint8)).resize((2560, 1440), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
wing = ImageEnhance.Color(wing).enhance(1.12); wing.save(f'{M}/wing.jpg', quality=93)
# watercolour underpaintings: each panel's footage as a loose wash on the paper (blurred, simplified, multiplied into the sheet)
paper = np.asarray(Image.open(f'{M}/paper.jpg').convert('RGB').resize((640, 360))).astype(float) / 255
rng = np.random.default_rng(5)
from scipy.ndimage import gaussian_filter
def wash(im, i):
    im = im.resize((640, 360), Image.LANCZOS)
    soft = im.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(9)); mid = im.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(2.5))
    im = Image.blend(soft, mid, 0.38)                                                       # wet-in-wet pools with a few firmer shapes
    im = ImageEnhance.Color(im).enhance(1.7); x = np.asarray(im).astype(float) / 255
    x = 1 - (1 - x ** 0.62) * 0.86                                                          # thin and luminous: the paper shows through
    pool = gaussian_filter(rng.standard_normal((360, 640)), 26); pool = pool / np.abs(pool).max()
    gran = gaussian_filter(rng.standard_normal((360, 640)), 0.9) * 0.045
    x = np.clip(x * (1 + pool[..., None] * 0.10 + gran[..., None]) + np.clip(pool, 0, 1)[..., None] * 0.05, 0, 1)
    out = paper * x * 1.02
    Image.fromarray(np.clip(out * 255, 0, 255).astype(np.uint8)).save(f'{M}/wc{i}.jpg', quality=90)
def first(name, t=0.9):
    p = f'{M}/_f.png'; ff('-ss', f'{t}', '-i', f'{M}/{name}.mp4', '-frames:v', '1', p); im = Image.open(p).convert('RGB'); im.load(); os.remove(p); return im
for i in (0, 1, 3, 4, 5): wash(first(f'p{i}', 1.6 if i == 0 else 1.0), i)
ph = Image.new('RGB', (560, 315)); g = np.zeros((315, 560, 3)); g[..., 0] = np.linspace(70, 30, 560)[None]; g[..., 1] = np.linspace(48, 22, 560)[None]; g[..., 2] = np.linspace(150, 80, 560)[None]
ph = Image.fromarray(g.astype(np.uint8)); scr = first('p2').resize((98, 240), Image.LANCZOS, box=(60, 0, 542, 1180)); ph.paste(scr, (157, 38)); wash(ph, 2)
print('prep ok:', len(os.listdir(M)), 'files')
