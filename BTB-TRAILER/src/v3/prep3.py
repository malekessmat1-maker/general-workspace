#!/usr/bin/env python3
"""v2 media in /dev/shm/btb/m2 (RAM disk; rebuilt by src/v2/prep2.sh).
  studio clips: clean plate over the episode's burned graphics (v1 plates), cinematic grade, all-intra 30 fps
        16:9 -> 2.39:1 window 1728x724 -> 1920x804 (also crops away the burned subtitle strip)
        9:16 -> 972x972 square on the speaker -> 1080x1080 (1.11x, sharp; replaces v1's soft 2x punch-in)
  intro clips: 1080x922 window between the intro's labels and burned captions (native resolution)
  'gave': per-frame removal of the green glow that reaches past the plate towards her face (see degreen)
  slots: any clip path set in edit2.SLOTS is cover-cropped and trimmed/looped to its window
usage: python3 src/v2/prep2.py [clip|flash|slots|assets ...]"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
C = json.load(open(os.path.join(PROD, 'cues.json'))); P = json.load(open(os.path.join(R, 'production/plates.json')))
os.makedirs(M2, exist_ok=True)
GRADE = 'eq=contrast=1.13:saturation=1.10:gamma=0.97,colorbalance=rs=-0.02:bs=0.035:rm=0.045:bm=-0.035:rh=0.03:bh=-0.03'
ENC = ['-an', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-g', '1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
X16 = {'guest': 40, 'host': 150}; Y16 = {'guest': 96, 'host': 70}; XSQ = {'guest': 96, 'host': 396}
INTRO_Y = {'study': 384, 'many': 384, 'why': 384, 'student': 318}
INTRO_HOLD = {}; SUF = {'student': '3'}      # after the tagline she smiles in the pause; hold that frame (the intro's own logo graphic comes in after it)
def run(a): subprocess.run(a, check=True)
def patch(name):
    if not P.get(name): return None
    x, y, w, h = P[name]['box']; pl = Image.open(f'{SHM}/plates/{name}.png').convert('RGB'); a = Image.new('L', pl.size, 0)
    f = 12; a.paste(255, (x + f // 2, y + (f if y > 0 else 0), x + w - (f if x + w < 1920 else 0), y + h - f)); a = a.filter(ImageFilter.GaussianBlur(f / 2)); pl.putalpha(a)
    out = f'{SHM}/plates/{name}-patch.png'; pl.save(out); return out
def degreen(name, t_in, dur):
    """'I never gave up': the burned caption's green glow spills ~40 px left of the plate, next to her nose. Per frame, any pixel in
    that strip that is greener than the teal wall (G-B > 7 and G-R > 9; skin and hair are never green) is blended to the wall colour
    of the same row taken from the clean plate. Returns a corrected full-res intermediate and the residual green pixel count."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t_in:.3f}', '-t', f'{dur + 0.2:.3f}', '-i', EP, '-vf', 'fps=30', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, 1080, 1920, 3).copy(); x0, x1, y0, y1 = 540, 760, 200, 720
    pl = np.asarray(Image.open(f'{SHM}/plates/{name}.png').convert('RGB')).astype(np.float32); bx = P[name]['box'][0]
    wall = pl[y0:y1, bx + 14:bx + 40].mean(1)[:, None, :]                          # clean wall colour per row
    before = after = 0
    for i in range(len(F)):
        s = F[i, y0:y1, x0:x1].astype(np.float32); m = ((s[..., 1] - s[..., 2] > 7) & (s[..., 1] - s[..., 0] > 9)); before += int(m.sum())
        if not m.any(): continue
        mm = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)[..., None] / 255
        s = s * (1 - mm) + (wall + (s - s.mean((0, 1), keepdims=True)) * 0.0) * mm; F[i, y0:y1, x0:x1] = s.clip(0, 255).astype(np.uint8)
        s2 = F[i, y0:y1, x0:x1].astype(np.float32); after += int(((s2[..., 1] - s2[..., 2] > 7) & (s2[..., 1] - s2[..., 0] > 9)).sum())
    out = f'{M2}/_{name}-fix.mkv'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '6', '-pix_fmt', 'yuv444p', out], input=F.tobytes(), check=True)
    print(f'degreen {name}: green-glow pixels beside the face over {len(F)} frames: {before} -> {after}', flush=True); return out
def studio(name, t_in, dur, cam, plate=None, avail=None, src=None):
    pp = patch(plate) if plate else None; hold = max(0.0, dur - avail) if avail else 0.0
    src_d = dur - hold; pad = f',tpad=stop_mode=clone:stop_duration={hold + 0.1:.3f}' if hold > 0 else ''
    inp = ['-ss', f'{t_in:.3f}', '-t', f'{src_d + (0 if hold else 0.2):.3f}', '-i', EP] if not src else ['-t', f'{src_d + (0 if hold else 0.2):.3f}', '-i', src]
    for fmt, crop in (('16x9', f'crop=1728:724:{X16[cam]}:{Y16[cam]},scale=1920:804:flags=lanczos'), ('9x16', f'crop=972:972:{XSQ[cam]}:0,scale=1080:1080:flags=lanczos')):
        out = f'{M2}/{name}-{fmt}.mp4'
        if pp: run(['ffmpeg', '-v', 'error', '-y', *inp, '-loop', '1', '-i', pp, '-filter_complex', f'[0:v]fps=30{pad}[v];[v][1:v]overlay=shortest=1,{crop},{GRADE}', '-t', f'{dur:.3f}', *ENC, out])
        else: run(['ffmpeg', '-v', 'error', '-y', *inp, '-vf', f'fps=30{pad},{crop},{GRADE}', '-t', f'{dur:.3f}', *ENC, out])
todo = sys.argv[1:]; want = lambda n: not todo or n in todo
for n, c in C['clips'].items():
    if not want(n) or 'pic_d' not in c: continue
    if c['src'] == 'ep':
        av = c['out'] - c['pic_in'] + P.get('_tail', {}).get(n, 0.9) - 0.07
        if n == 'gave': studio(n, 0, c['pic_d'], c['cam'], n, av, src=degreen(n, c['pic_in'], c['pic_d']))
        else: studio(n, c['pic_in'], c['pic_d'], c['cam'], n, av)
    elif n in INTRO_Y:
        live = min(c['pic_d'] + 0.2, INTRO_HOLD.get(n, 1e9) - c['pic_in']); pad = f",tpad=stop_mode=clone:stop_duration={c['pic_d'] - live + 0.3:.3f}" if live < c['pic_d'] else ''
        run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{c['pic_in']:.3f}", '-t', f"{live:.3f}", '-i', INTRO, '-vf', f'fps=30{pad},crop=1080:922:0:{INTRO_Y[n]},eq=contrast=1.04:saturation=1.05', '-t', f"{c['pic_d']:.3f}", *ENC, f'{M2}/{n}{SUF.get(n, "")}.mp4'])
    print('clip', n, flush=True)
if want('flash'):
    for n, t, cam in FLASH: studio(n, t, FLASH_LEN, cam); print('flash', n, flush=True)
SLOT_WIN = {'hall': 4.4, 'chalk': 1.2, 'laptop': 2.6, 'exam': round(C['exam_end'] - C['exam'], 2), 'street': 5.0}
SLOT_SIZE = {'16x9': {'hall': (1920, 1080), 'chalk': (1920, 1080), 'laptop': (720, 450), 'exam': (1920, 1080), 'street': (1920, 1080)},
             '9x16': {'hall': (1080, 1920), 'chalk': (1080, 1920), 'laptop': (720, 450), 'exam': (1080, 1920), 'street': (1080, 1920)}}
if want('slots'):
    for n, path in SLOTS.items():
        for fmt in ('16x9', '9x16'):
            out = f'{M2}/slot-{n}-{fmt}.mp4'
            if not path:
                if os.path.exists(out): os.remove(out)
                continue
            w, h = SLOT_SIZE[fmt][n]
            run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '-1', '-i', path, '-vf', f'fps=30,scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h}', '-t', str(SLOT_WIN[n]), *ENC, out])
        print('slot', n, 'clip' if path else 'designed fallback', flush=True)
if want('assets'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '51.3', '-i', INTRO, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(1920, 1080, 3).astype(float); box = (120, 760, 970, 1200)
    cr = f[box[1]:box[3], box[0]:box[2]]; cream = np.array([250., 242., 231.]); ink = np.array([83., 6., 8.])
    a = np.clip(((cream - cr) * (cream - ink)).sum(-1) / ((cream - ink) ** 2).sum(), 0, 1)
    yy, xx = np.mgrid[box[1]:box[3], box[0]:box[2]]; a = a * (np.hypot(xx - 536.5, yy - 953.5) < 438)
    for nm, col in (('wordmark.png', (83, 6, 8)), ('wordmark-cream.png', (250, 242, 231))):
        im = Image.fromarray(np.dstack([np.full(a.shape, col[0]), np.full(a.shape, col[1]), np.full(a.shape, col[2]), a * 255]).astype(np.uint8), 'RGBA'); im.resize((im.width * 2, im.height * 2), Image.LANCZOS).save(f'{M2}/{nm}')
    rng = np.random.default_rng(11)
    def fbm(w, h, octs):
        out = np.zeros((h, w))
        for s, amp in octs:
            n = rng.normal(0, 1, (max(2, h // s), max(2, w // s))); n = (n - n.min()) / (n.max() - n.min())
            out += (np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255 - 0.5) * amp
        return out
    def tex(name, base, octs, w=1920, h=1920, q=92):
        n = fbm(w, h, octs); img = np.clip(np.array(base, float)[None, None] + n[..., None], 0, 255).astype(np.uint8); Image.fromarray(img).save(f'{M2}/{name}', quality=q)
    tex('paper.jpg', (250, 242, 231), [(2, 9), (60, 8)]); tex('oxblood.jpg', (88, 8, 14), [(2, 9), (60, 10), (400, 18)]); tex('black.jpg', (14, 7, 8), [(2, 5), (300, 8)])
    # chalkboard: dark slate green with wiped chalk haze
    n = fbm(1920, 1920, [(2, 7), (24, 10), (180, 22), (600, 26)]); board = np.clip(np.array((26, 44, 40), float)[None, None] + n[..., None] * np.array([0.9, 1.0, 0.95]), 0, 255)
    streak = np.asarray(Image.fromarray((rng.random((60, 1920)) * 255).astype(np.uint8)).resize((1920, 1920), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3))).astype(float) / 255
    Image.fromarray(np.clip(board + (streak[..., None] - 0.5) * 16, 0, 255).astype(np.uint8)).save(f'{M2}/board.jpg', quality=92)
    # chalk erosion mask (alpha): mostly opaque, speckled like chalk on slate
    m = fbm(1024, 1024, [(1, 1.0), (3, 0.8), (40, 0.5)]); m = np.clip((m - np.percentile(m, 16)) * 6 + 0.15, 0.12, 1); Image.fromarray(np.dstack([np.full(m.shape, 255)] * 3 + [m * 255]).astype(np.uint8), 'RGBA').save(f'{M2}/chalk.png')
    # wooden desk (slot d fallback): warm brown with long grain
    g = np.asarray(Image.fromarray((rng.random((1920, 40)) * 255).astype(np.uint8)).resize((1920, 1920), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))).astype(float) / 255 - 0.5
    wood = np.clip(np.array((92, 58, 38), float)[None, None] + (g * 34 + fbm(1920, 1920, [(300, 30), (2, 6)]))[..., None] * np.array([1.0, 0.8, 0.6]), 0, 255); Image.fromarray(wood.astype(np.uint8)).save(f'{M2}/wood.jpg', quality=90)
    gr = rng.normal(128, 44, (540, 540)).clip(0, 255).astype(np.uint8); Image.fromarray(np.dstack([gr, gr, gr]), 'RGB').save(f'{M2}/grain.png')
    print('assets ok')
