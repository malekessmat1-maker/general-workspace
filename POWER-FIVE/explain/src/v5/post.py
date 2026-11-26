#!/usr/bin/env python3
"""v5 post, per frame (numpy/cv2/PIL), from the Cycles renders (1600x900, /dev/shm/five-explain5/raw) to 1920x1080 (/dev/shm/five-explain5/post):
Lanczos upscale + light unsharp mask (a sharp filter), bloom (two Gaussian scales above a highlight threshold), a touch of radial chromatic aberration,
vignette, film grain (seeded per frame), a 2.23:1 letterbox (110 px bars). The 2D layer is drawn at 1080p after scaling so it stays razor sharp:
the subtitle line in the bottom bar (production/v5_captions.json, words appear on their safe times) and the end card ("powerstudios.online" at 128 px,
"Send us your footage." at 56 px). Usage: post.py [--workers N] [--frames a,b,c] [--out dir]"""
import json, math, os, sys, cv2, numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); SHM = '/dev/shm/five-explain5/'
a = sys.argv[1:]; arg = lambda k, d: a[a.index(k) + 1] if k in a else d
RAW = arg('--raw', SHM + 'raw/'); OUT = arg('--out', SHM + 'post/'); os.makedirs(OUT, exist_ok=True)
W, H, BAR, FPS, NF = 1920, 1080, 110, 30, 1296
CAP = json.load(open(R + '/production/v5_captions.json'))
FD = R + '/assets/v5/fonts/'; F = lambda w, s: ImageFont.truetype(FD + f'Montserrat-{w}.ttf', s)
YEL = (255, 212, 0); WHITE = (255, 255, 255)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); rr = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
VIG = (1 - 0.22 * np.clip(rr - 0.35, 0, None) ** 1.6)[..., None].astype(np.float32)
def ca(img, k):
    """radial chromatic aberration: red scaled out, blue in, by k at the frame edge"""
    out = img.copy()
    for ch, s in ((2, 1 + k), (0, 1 - k)):
        M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, s); out[..., ch] = cv2.warpAffine(img[..., ch], M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return out
def subtitle(d, t):
    for c in CAP:
        if c['where'] != 'bar' or not (c['t0'] <= t + 1e-6 < c['t1']): continue
        f = F(800, 54 if c['style'] == 'big' else 50); ws = [w for w in c['words'] if math.ceil(w['show'] * FPS - 1e-6) / FPS <= t + 1e-6]
        if not ws: return
        full = ' '.join(w['w'] for w in c['words']); x = (W - d.textlength(full, font=f)) / 2; y = H - BAR / 2
        for w in ws:
            d.text((x, y), w['w'], font=f, fill=YEL if w['yel'] else WHITE, anchor='lm'); x += d.textlength(w['w'] + ' ', font=f)
def card(img, t):
    url = [c for c in CAP if c['where'] == 'card'][0]; snd = [c for c in CAP if c['where'] == 'card'][1]
    t0 = math.ceil(url['words'][0]['show'] * FPS - 1e-6) / FPS
    if t < t0 - 1e-6: return img
    u = min(1, (t - t0) / 0.2 + 0.25); e = 1 - (1 - u) ** 3
    g = np.clip((yy[:, :1] - 600) / 260, 0, 1) * 0.62 * e                                               # darken the floor under the card for contrast
    img = Image.fromarray((np.asarray(img).astype(np.float32) * (1 - g[..., None])).astype(np.uint8))
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); f = F(800, 128); yc = 786 + 18 * (1 - e)
    txt = 'powerstudios.online'; tw = d.textlength(txt, font=f)
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ds = ImageDraw.Draw(sh); ds.text((W / 2, yc + 6), txt, font=f, fill=(0, 0, 0, int(200 * e)), anchor='mm')
    sh = Image.fromarray(cv2.GaussianBlur(np.asarray(sh), (0, 0), 10)); lay = Image.alpha_composite(lay, sh); d = ImageDraw.Draw(lay)
    d.text((W / 2, yc), txt, font=f, fill=WHITE + (int(255 * e),), anchor='mm')
    ul = min(1, max(0, (t - t0 - 0.35) / 0.45)); ul = 1 - (1 - ul) ** 3                                  # a yellow underline draws on under the URL
    if ul > 0: d.rounded_rectangle((W / 2 - tw / 2, yc + 70, W / 2 - tw / 2 + tw * ul, yc + 80), 5, fill=YEL + (255,))
    f2 = F(600, 56); full = ' '.join(w['w'] for w in snd['words']); x = (W - d.textlength(full, font=f2)) / 2
    for w in snd['words']:
        if math.ceil(w['show'] * FPS - 1e-6) / FPS <= t + 1e-6: d.text((x, 922), w['w'], font=f2, fill=(255, 255, 255, 235), anchor='lm')
        x += d.textlength(w['w'] + ' ', font=f2)
    return Image.alpha_composite(img.convert('RGBA'), lay).convert('RGB')
def one(fr):
    t = fr / FPS; src = cv2.imread(f'{RAW}{fr:05d}.jpg')
    img = cv2.resize(src, (W, H), interpolation=cv2.INTER_LANCZOS4).astype(np.float32) / 255
    img = img + 0.35 * (img - cv2.GaussianBlur(img, (0, 0), 1.1))                                       # unsharp
    lum = img.max(2, keepdims=True); hi = img * np.clip((lum - 0.72) / 0.28, 0, 1)
    img = img + 0.22 * cv2.GaussianBlur(hi, (0, 0), 9) + 0.18 * cv2.GaussianBlur(hi, (0, 0), 38)           # bloom
    img = ca(img, 0.0016) * VIG
    rng = np.random.default_rng(fr); g = rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)
    l = img.mean(2, keepdims=True); img = img + g[..., None] * (0.016 + 0.02 * np.clip(1 - l, 0, 1) * np.clip(l * 4, 0, 1))   # grain, strongest in the mid-shadows
    img = np.clip(img, 0, 1); img[:BAR] = 0; img[H - BAR:] = 0
    pil = Image.fromarray((img[..., ::-1] * 255 + 0.5).astype(np.uint8)); d = ImageDraw.Draw(pil); subtitle(d, t); pil = card(pil, t)
    pil.save(f'{OUT}{fr:05d}.jpg', quality=93); return fr
if __name__ == '__main__':
    frames = [int(x) for x in arg('--frames', '').split(',')] if '--frames' in a else list(range(NF))
    with Pool(int(arg('--workers', '3'))) as p:
        for k, _ in enumerate(p.imap(one, frames, chunksize=8)):
            if k % 200 == 0: print('post', k, flush=True)
    print('post done', len(frames))
