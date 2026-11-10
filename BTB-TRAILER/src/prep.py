#!/usr/bin/env python3
"""Rebuild everything that lives in /dev/shm/btb (RAM disk, wiped on restart): picture clips per format, logo, textures.
  guest/host clips: clean plate over the episode's burned graphics (plates.py), crop away the burned subtitle strip (bottom 10%),
                    16:9 = 1728x972 -> 1920x1080, 9:16 = 547x972 on the speaker -> 1080x1920, gentle warm grade, all-intra 30 fps.
  intro clips:      1080 x 922 window above the intro's burned captions and below its top labels -> framed portrait card.
usage: python3 src/prep.py [clip ...]"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
C = json.load(open(os.path.join(R, 'production/cues.json'))); P = json.load(open(os.path.join(R, 'production/plates.json')))
M = SHM + '/media'; os.makedirs(M, exist_ok=True)
GRADE = 'colorbalance=rm=0.035:bm=-0.03:rh=0.02:bh=-0.02,eq=contrast=1.05:saturation=1.10:gamma=1.02'
ENC = ['-an', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-g', '1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
X16 = {'guest': 40, 'host': 150}; X9 = {'guest': 345, 'host': 600}      # crop x offsets (source px)
INTRO_Y = {'study': 384, 'ask': 384, 'student': 318}
def run(a): subprocess.run(a, check=True)
def patch(name):
    """RGBA full-frame patch: the clean plate inside the graphic's box, feathered."""
    if not P.get(name): return None
    x, y, w, h = P[name]['box']; pl = Image.open(f'{SHM}/plates/{name}.png').convert('RGB'); a = Image.new('L', pl.size, 0)
    f = 12; a.paste(255, (x + f // 2, y + (f if y > 0 else 0), x + w - (f if x + w < 1920 else 0), y + h - f)); a = a.filter(ImageFilter.GaussianBlur(f / 2)); pl.putalpha(a)
    out = f'{SHM}/plates/{name}-patch.png'; pl.save(out); return out
def studio(name, t_in, dur, cam, plate=None, avail=None):
    pp = patch(plate) if plate else None; hold = max(0.0, dur - avail) if avail else 0.0      # past the shot change: hold the last frame
    src_d = dur - hold; pad = f',tpad=stop_mode=clone:stop_duration={hold + 0.1:.3f}' if hold > 0 else ''
    for fmt, crop in (('16x9', f'crop=1728:972:{X16[cam]}:0,scale=1920:1080:flags=lanczos'), ('9x16', f'crop=547:972:{X9[cam]}:0,scale=1080:1920:flags=lanczos,unsharp=5:5:0.5')):
        out = f'{M}/{name}-{fmt}.mp4'
        if pp: run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t_in:.3f}', '-t', f'{src_d + (0 if hold else 0.2):.3f}', '-i', EP, '-loop', '1', '-i', pp, '-filter_complex', f'[0:v]fps=30{pad}[v];[v][1:v]overlay=shortest=1,{crop},{GRADE}', '-t', f'{dur:.3f}', *ENC, out])
        else: run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t_in:.3f}', '-t', f'{src_d + (0 if hold else 0.2):.3f}', '-i', EP, '-vf', f'fps=30{pad},{crop},{GRADE}', '-t', f'{dur:.3f}', *ENC, out])
def intro(name, t_in, dur):
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t_in:.3f}', '-t', f'{dur + 0.2:.3f}', '-i', INTRO, '-vf', f'fps=30,crop=1080:922:0:{INTRO_Y[name]}', '-t', f'{dur:.3f}', *ENC, f'{M}/{name}.mp4'])
todo = sys.argv[1:]
for n, c in C['clips'].items():
    if todo and n not in todo: continue
    if c['src'] == 'ep': studio(n, c['pic_in'], c['pic_d'], c['cam'], n, c['out'] - c['pic_in'] + P.get('_tail', {}).get(n, 0.9) - 0.07)
    elif n in INTRO_Y: intro(n, c['pic_in'], c['pic_d'])
    print('clip', n, flush=True)
for n, t, cam in BROLL:
    if todo and n not in todo: continue
    studio(n, t, 2.8, cam); print('b-roll', n, flush=True)
if not todo or 'assets' in todo:
    # wordmark cut from the intro's own end card (frame 51.3 s): burgundy ink -> alpha, 2x lanczos
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '51.3', '-i', INTRO, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(1920, 1080, 3).astype(float); box = (120, 760, 970, 1200)
    cr = f[box[1]:box[3], box[0]:box[2]]; cream = np.array([250., 242., 231.]); ink = np.array([83., 6., 8.])
    a = np.clip(((cream - cr) * (cream - ink)).sum(-1) / ((cream - ink) ** 2).sum(), 0, 1)
    yy, xx = np.mgrid[box[1]:box[3], box[0]:box[2]]; a = a * (np.hypot(xx - 536.5, yy - 953.5) < 452)
    rgba = np.dstack([np.full(a.shape, 83), np.full(a.shape, 6), np.full(a.shape, 8), a * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA'); im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS); im.save(f'{M}/wordmark.png')
    wa = np.array(im); wa[..., 0], wa[..., 1], wa[..., 2] = 250, 242, 231; Image.fromarray(wa, 'RGBA').save(f'{M}/wordmark-cream.png')
    rng = np.random.default_rng(7)
    def paper(w, h, base, amp, name):
        n = rng.normal(0, 1, (h // 2, w // 2)); n = np.array(Image.fromarray(((n - n.min()) / (n.max() - n.min()) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(0.7))).astype(float) / 255 - 0.5
        big = rng.normal(0, 1, (h // 60, w // 60)); big = np.array(Image.fromarray(((big - big.min()) / (big.max() - big.min()) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255 - 0.5
        img = np.clip(np.array(base, float)[None, None] + (n * amp + big * amp * 0.8)[..., None], 0, 255).astype(np.uint8); Image.fromarray(img).save(f'{M}/{name}', quality=92)
    paper(1920, 1920, (250, 242, 231), 9, 'paper.jpg'); paper(1920, 1920, (78, 8, 12), 10, 'oxblood.jpg')
    g = rng.normal(128, 38, (540, 540)).clip(0, 255).astype(np.uint8); Image.fromarray(np.dstack([g, g, g]), 'RGB').save(f'{M}/grain.png')
    print('assets ok')
