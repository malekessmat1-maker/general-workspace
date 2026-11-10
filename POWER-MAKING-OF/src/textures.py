#!/usr/bin/env python3
"""Procedural desk-world textures -> /dev/shm/pm/media (all original, numpy/PIL; nothing fetched).
paper, pencil tooth, oak desk, window-light gobo, props with baked depth of field, the pencil, film grain, anamorphic leaks."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
M = '/dev/shm/pm/media'; os.makedirs(M, exist_ok=True)
rng = np.random.default_rng(11)
def fbm(h, w, oct=5, base=4, seed=0, ax=1.0, ay=1.0):
    r = np.random.default_rng(seed); out = np.zeros((h, w)); amp = 1.0; tot = 0
    for o in range(oct):
        gh, gw = max(2, int(base * 2 ** o * ay)), max(2, int(base * 2 ** o * ax))
        g = r.random((gh + 2, gw + 2))
        yy, xx = np.meshgrid(np.linspace(0, gh, h, endpoint=False), np.linspace(0, gw, w, endpoint=False), indexing='ij')
        out += amp * map_coordinates(g, [yy, xx], order=3, mode='wrap'); tot += amp; amp *= 0.5
    return out / tot
def save(a, name, q=92):
    a = np.clip(a, 0, 255).astype(np.uint8)
    im = Image.fromarray(a, 'RGBA' if a.shape[-1] == 4 else 'RGB')
    im.save(os.path.join(M, name), quality=q) if name.endswith('.jpg') else im.save(os.path.join(M, name))
    return im

# ---------- paper (warm #F3EEE6 with fibres, mottling, a little tooth) ----------
def paper(n=1536, seed=1, base=(243, 238, 230)):
    r = np.random.default_rng(seed)
    mott = fbm(n, n, 5, 3, seed) - 0.5
    fine = gaussian_filter(r.standard_normal((n, n)), 0.7)
    fib = np.zeros((n, n))
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)
    for _ in range(2600):                       # paper fibres: short curved hairs
        x, y = r.random(2) * n; a = r.random() * np.pi; L = r.uniform(8, 46); c = r.uniform(-.6, .6)
        pts = [(x + np.cos(a + c * s) * L * s, y + np.sin(a + c * s) * L * s) for s in np.linspace(0, 1, 6)]
        d.line(pts, fill=int(r.uniform(60, 200)), width=1)
    fib = gaussian_filter(np.asarray(im, float) / 255, 0.6)
    lum = 1 + mott * 0.045 + fine * 0.016 - fib * 0.05 + gaussian_filter(r.standard_normal((n, n)), 3) * 0.03
    rgb = np.stack([lum * base[0], lum * base[1] * (1 - mott * 0.006), lum * base[2] * (1 - mott * 0.02)], -1)
    return rgb
TEX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/tex')
def real(name, size, tint, contrast=1.0, rot=False):
    """photographed CC0 texture (ambientCG), tiled seamlessly, re-tinted to the film's palette; None if the file is missing"""
    f = os.path.join(TEX, name)
    if not os.path.exists(f): return None
    im = Image.open(f).convert('RGB')
    if rot: im = im.rotate(90, expand=True)
    a = np.asarray(im).astype(float); reps = (size[1] // a.shape[0] + 1, size[0] // a.shape[1] + 1, 1)
    a = np.tile(a, reps)[:size[1], :size[0]]; m = a.mean((0, 1)); a = (a / m - 1) * contrast + 1
    return a * np.array(tint)
P = paper(); RP = real('Paper001.jpg', (1536, 1536), (243, 238, 230), 1.6)
if RP is not None: P = RP * (0.985 + (P / np.array((243, 238, 230)) - 1) * 0.45)          # real paper grain + a few procedural fibres and mottling
save(P, 'paper.jpg', 93)
G = paper(1024, 5, (236, 232, 222))             # the timeline strip: a slightly cooler layout paper
RG = real('Paper001.jpg', (1024, 1024), (233, 230, 221), 1.8)
if RG is not None: G = RG * (0.99 + (G / np.array((236, 232, 222)) - 1) * 0.4)
save(G, 'paper2.jpg', 92)
K = real('Paper005.jpg', (1024, 1024), (196, 160, 112), 1.5)
if K is not None: save(K * (1 + (fbm(1024, 1024, 4, 3, 8) - 0.5) * 0.08)[..., None], 'kraft.jpg', 90)

# ---------- pencil tooth: alpha-erase mask so graphite skips the valleys of the paper ----------
n = 512; r = np.random.default_rng(3)
t = gaussian_filter(r.standard_normal((n, n)), 0.9, mode='wrap') * 1.0 + gaussian_filter(r.standard_normal((n, n)), 2.2, mode='wrap') * 1.6
t = (t - t.min()) / (t.max() - t.min())
al = np.clip((t - 0.50) * 3.2, 0, 1) ** 1.3 * 0.85          # where the tooth removes graphite
tooth = np.zeros((n, n, 4)); tooth[..., 3] = al * 255; save(tooth, 'tooth.png')

# ---------- oak desk ----------
h, w = 1500, 2400
g1 = fbm(h, w, 5, 3, 21, ax=0.12, ay=6.0)       # long grain running left-right
g2 = fbm(h, w, 4, 2, 22, ax=0.3, ay=1.2)
rings = np.sin((g1 * 34 + g2 * 9) * np.pi) * 0.5 + 0.5
fine = gaussian_filter(np.random.default_rng(23).standard_normal((h, w)), (0.6, 7)) * 0.9
v = 0.62 + rings * 0.20 + fine * 0.10 + (g2 - 0.5) * 0.22
col = np.stack([v * 168 + 22, v * 122 + 14, v * 82 + 8], -1)
for y in (372, 1118):                            # plank seams
    col[y - 2:y + 2] *= 0.72; col[y + 2:y + 5] *= 1.05
RW = real('Wood049.jpg', (w, h), (150, 104, 68), 1.35)
if RW is not None:
    col = RW * (0.9 + (g2 - 0.5)[..., None] * 0.35)                 # real oak grain, with slow tonal drift so the tiling never reads
    for y in (372, 1118): col[y - 2:y + 2] *= 0.7; col[y + 2:y + 5] *= 1.06
save(col, 'desk.jpg', 88)

# ---------- window light: soft warm pool + blurred mullion / leaf shadows (black RGBA, alpha = shadow) ----------
h, w = 900, 1600
yy, xx = np.mgrid[0:h, 0:w]; u = xx / w; v_ = yy / h
pool = np.exp(-(((u - 0.34) / 0.62) ** 2 + ((v_ - 0.30) / 0.60) ** 2))        # key light from top-left
sh = 1 - pool
im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
for k in range(-2, 9):                           # slanted window bars
    x0 = k * 330 + 60; d.polygon([(x0, 0), (x0 + 46, 0), (x0 + 46 + 520, h), (x0 + 520, h)], fill=120)
d.polygon([(0, 300), (w, 40), (w, 78), (0, 338)], fill=110)
r = np.random.default_rng(31)
for _ in range(46):                              # leaves of a plant by the window (upper right)
    cx, cy = w * r.uniform(0.60, 1.05), h * r.uniform(-0.05, 0.62); a = r.uniform(0, np.pi); L = r.uniform(60, 150); B = L * r.uniform(.25, .4)
    pts = [(cx + np.cos(a) * L * np.cos(t) - np.sin(a) * B * np.sin(t), cy + np.sin(a) * L * np.cos(t) + np.cos(a) * B * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 20)]
    d.polygon(pts, fill=int(r.uniform(90, 170)))
bars = gaussian_filter(np.asarray(im, float) / 255, 26)
alpha = np.clip(sh * 0.50 + bars * 0.34 * (0.35 + pool), 0, 0.8)
gob = np.zeros((h, w, 4)); gob[..., 0] = 26; gob[..., 1] = 26; gob[..., 2] = 40; gob[..., 3] = alpha * 255; save(gob, 'gobo.png')
warm = np.zeros((h, w, 4)); warm[..., 0] = 255; warm[..., 1] = 236; warm[..., 2] = 200; warm[..., 3] = pool ** 1.6 * (1 - bars * 0.8) * 62; save(warm, 'light.png')

# ---------- props (super-sampled, then blurred = depth of field) ----------
def blur_rgba(im, rad):
    a = np.asarray(im, float); a[..., :3] *= a[..., 3:4] / 255
    a = np.stack([gaussian_filter(a[..., c], rad) for c in range(4)], -1)
    a[..., :3] = np.where(a[..., 3:4] > 0.5, a[..., :3] / np.maximum(a[..., 3:4], 1e-3) * 255, 0)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
# mug seen from above (foreground, heavily out of focus)
S = 900; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S // 2
d.ellipse([c - 330 + 70, c - 330 + 90, c + 330 + 70, c + 330 + 90], fill=(30, 18, 8, 150))        # cast shadow
d.rounded_rectangle([c + 250, c - 60, c + 430, c + 60], 50, fill=(232, 226, 214, 255))            # handle
d.ellipse([c - 300, c - 300, c + 300, c + 300], fill=(240, 235, 226, 255))
d.ellipse([c - 262, c - 262, c + 262, c + 262], fill=(205, 196, 182, 255))
d.ellipse([c - 250, c - 246, c + 250, c + 254], fill=(58, 34, 18, 255))                            # coffee
d.ellipse([c - 250, c - 246, c + 120, c + 60], fill=(78, 48, 26, 255))
d.ellipse([c - 170, c - 190, c - 40, c - 110], fill=(150, 116, 86, 255))                           # window reflection
blur_rgba(im, 20).resize((600, 600), Image.LANCZOS).save(M + '/cup.png')
# steel ruler (mid-ground, soft)
im = Image.new('RGBA', (1500, 190), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.rectangle([30, 62, 1470, 176], fill=(30, 18, 8, 110)); d.rectangle([20, 30, 1460, 140], fill=(176, 174, 168, 255))
d.rectangle([20, 30, 1460, 44], fill=(214, 212, 206, 255))
for i in range(0, 145):
    x = 30 + i * 10; d.line([(x, 140), (x, 140 - (34 if i % 10 == 0 else 22 if i % 5 == 0 else 13))], fill=(52, 50, 48, 255), width=2)
blur_rgba(im, 5).save(M + '/ruler.png')
# masking tape (in focus, on the sheet corners): translucent crepe with torn ends
im = Image.new('RGBA', (360, 110), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = np.random.default_rng(41)
top = [(10 + r.uniform(-7, 7), y) for y in np.linspace(12, 98, 14)]; bot = [(350 + r.uniform(-7, 7), y) for y in np.linspace(98, 12, 14)]
d.polygon(top + bot, fill=(226, 205, 150, 205))
a = np.asarray(im, float); cre = gaussian_filter(np.random.default_rng(42).standard_normal((110, 360)), (9, 0.8)) * 16
a[..., :3] += cre[..., None]; a[..., :3] += np.linspace(8, -10, 110)[:, None, None]
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(M + '/tape.png')
# eraser (white vinyl in a blue-grey sleeve), soft
im = Image.new('RGBA', (460, 260), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.rounded_rectangle([50, 70, 440, 240], 16, fill=(30, 18, 8, 120)); d.rounded_rectangle([30, 40, 410, 200], 14, fill=(238, 234, 226, 255))
d.rectangle([150, 40, 410, 200], fill=(58, 72, 96, 255)); d.rectangle([150, 40, 410, 62], fill=(84, 100, 128, 255))
d.ellipse([34, 150, 96, 198], fill=(196, 192, 186, 255))
blur_rgba(im, 4).save(M + '/eraser.png')
# coffee ring stain on the desk
S = 520; yy, xx = np.mgrid[0:S, 0:S]; rr = np.hypot(xx - S / 2, yy - S / 2); ang = np.arctan2(yy - S / 2, xx - S / 2)
ring = np.exp(-((rr - 205 - 5 * np.sin(ang * 3)) / 7.0) ** 2) * (0.55 + 0.45 * np.sin(ang * 2 + 1)) + np.exp(-((rr - 196) / 22) ** 2) * 0.16
st = np.zeros((S, S, 4)); st[..., 0] = 70; st[..., 1] = 40; st[..., 2] = 18; st[..., 3] = np.clip(ring, 0, 1) * 120
Image.fromarray(st.astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(2.2)).save(M + '/ring.png')

# ---------- the pencil: hexagonal graphite-grey barrel, red band, brass ferrule, eraser; tip at the left ----------
SS = 3; L, Hh = 1500 * SS, 120 * SS; im = Image.new('RGBA', (L, Hh), (0, 0, 0, 0)); a = np.zeros((Hh, L, 4))
cy = Hh / 2; R0 = 37 * SS
x = np.arange(L)[None, :] / SS; y = (np.arange(Hh)[:, None] - cy) / R0                # y in [-1,1] across the barrel
cone = 118.0                                                                          # sharpened length
rad = np.clip(x / cone, 0, 1)                                                         # radius factor along the cone
inside = np.abs(y) <= np.maximum(rad, 0.02)
yn = np.where(rad > 0, y / np.maximum(rad, 1e-3), 0)
# three visible facets of the hexagon: top (lit), middle, bottom (shade)
facet = np.where(yn < -0.36, 1.18, np.where(yn < 0.36, 0.92, 0.62))
spec = np.exp(-((yn + 0.62) / 0.07) ** 2) * 0.55 + np.exp(-((yn + 0.05) / 0.04) ** 2) * 0.12
body = np.stack([facet * 58 + spec * 255, facet * 60 + spec * 255, facet * 66 + spec * 255], -1)          # graphite-grey lacquer
wood = np.stack([(0.82 + 0.3 * (0.5 - np.abs(yn) * 0.5)) * c * (1 + 0.05 * np.sin(x * 1.3 + yn * 5)) for c in (222, 178, 128)], -1)
lead = np.stack([np.full_like(x + y, c) * (0.8 + 0.5 * (0.5 - yn * 0.5)) for c in (52, 52, 56)], -1)
scallop = cone - 16 * (np.cos(yn * np.pi * 3) * 0.5 + 0.5)                            # scalloped paint edge of a sharpened hex pencil
rgb = np.where((x < 34)[..., None], lead, np.where((x < scallop)[..., None], wood, body))
xe = L / SS
band = (x > xe - 250) & (x < xe - 205); fer = (x >= xe - 150) & (x < xe - 78); ers = x >= xe - 78
rgb = np.where(band[..., None], np.stack([facet * 190 + spec * 200, facet * 22 + spec * 200, facet * 46 + spec * 200], -1), rgb)   # the one red accent
fr = (0.75 + 0.35 * np.sin(x * 0.9) ** 2) * (1.15 - np.abs(yn + 0.25) * 0.6) + spec * 0.8
rgb = np.where(fer[..., None], np.stack([fr * 196, fr * 164, fr * 96], -1), rgb)
er = (1.08 - np.abs(yn + 0.2) * 0.42)
rgb = np.where(ers[..., None], np.stack([er * 222, er * 132, er * 122], -1), rgb)
endround = np.where(x > xe - 26, np.sqrt(np.clip(1 - ((x - (xe - 26)) / 26) ** 2, 0, 1)), 1.0)
inside &= np.abs(y) <= endround
a[..., :3] = rgb; a[..., 3] = inside * 255
pim = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').resize((1500, 120), Image.LANCZOS)
pim.save(M + '/pencil.png')
sh = np.zeros((120, 1500, 4)); sh[..., 0] = 34; sh[..., 1] = 22; sh[..., 2] = 12; sh[..., 3] = np.asarray(pim)[..., 3] * 0.8
# shadow: sharp near the tip, softer toward the far end (penumbra grows with height above the paper)
s1 = blur_rgba(Image.fromarray(sh.astype(np.uint8), 'RGBA'), 3); s2 = blur_rgba(Image.fromarray(sh.astype(np.uint8), 'RGBA'), 16)
mixw = np.clip(np.arange(1500) / 700, 0, 1)[None, :, None]
Image.fromarray((np.asarray(s1) * (1 - mixw) + np.asarray(s2) * mixw).astype(np.uint8), 'RGBA').save(M + '/pencil_shadow.png')

# ---------- watercolour brush (round sable, seen from above), tip at the left ----------
SS = 2; L, Hh = 1300 * SS, 110 * SS; yy, xx = np.mgrid[0:Hh, 0:L]; x = xx / SS; y = (yy - Hh / 2) / SS
hair = 150.0; prof = np.where(x < hair, 30 * np.sin(np.clip(x / hair, 0, 1) * np.pi * 0.62) ** 0.8, np.where(x < hair + 150, 22 - (x - hair) * 0.02, 17 + (x - hair - 150) * 0.004))
inside = np.abs(y) <= prof; yn = y / np.maximum(prof, 1e-3)
shade = 1.12 - 0.5 * (yn * 0.5 + 0.5) + np.exp(-((yn + 0.5) / 0.12) ** 2) * 0.35
hairc = np.stack([shade * c * (0.9 + 0.1 * np.sin(y * 3.1 + x * 0.05)) for c in (120, 78, 44)], -1)
wet = np.clip(1 - x / 95, 0, 1)[..., None]
hairc = hairc * (1 - wet) + np.stack([shade * 40, shade * 86, shade * 150], -1) * wet                     # loaded with a cool blue wash
ferr = np.stack([(shade + 0.25 * np.sin(x * 0.7) ** 8) * c for c in (190, 186, 178)], -1)
handle = np.stack([shade * c for c in (38, 36, 36)], -1)
rgb = np.where((x < hair)[..., None], hairc, np.where((x < hair + 150)[..., None], ferr, handle))
b = np.zeros((Hh, L, 4)); b[..., :3] = rgb; b[..., 3] = inside * 255
bim = Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), 'RGBA').resize((1300, 110), Image.LANCZOS); bim.save(M + '/brush.png')
sh = np.zeros((110, 1300, 4)); sh[..., 0] = 34; sh[..., 1] = 22; sh[..., 2] = 12; sh[..., 3] = np.asarray(bim)[..., 3] * 0.55
blur_rgba(Image.fromarray(sh.astype(np.uint8), 'RGBA'), 9).save(M + '/brush_shadow.png')

# ---------- sticky note (yellow, slight curl shading) + a soft dust mote ----------
n = 360; yy, xx = np.mgrid[0:n, 0:n] / n
st = np.zeros((n, n, 4)); sh_ = 1 - 0.10 * xx * yy - 0.05 * (1 - yy) + gaussian_filter(np.random.default_rng(81).standard_normal((n, n)), 1.2) * 0.012
st[..., 0] = 250 * sh_; st[..., 1] = 222 * sh_; st[..., 2] = 104 * sh_; st[..., 3] = 255; st[:14, :, :3] *= 0.94
save(st, 'sticky.png')
m = 64; yy, xx = np.mgrid[0:m, 0:m]; d = np.hypot(xx - m / 2, yy - m / 2) / (m / 2); mo = np.zeros((m, m, 4)); mo[..., :3] = (255, 240, 214); mo[..., 3] = np.clip(1 - d, 0, 1) ** 2 * 255; save(mo, 'mote.png')
# ---------- film grain tiles + anamorphic light leak / bokeh for the held shot ----------
for i in range(4):
    g = gaussian_filter(np.random.default_rng(60 + i).standard_normal((360, 640)), 0.75)
    g = np.clip(128 + g * 46, 0, 255); save(np.stack([g, g, g], -1), f'grain{i}.jpg', 82)
h, w = 540, 960; yy, xx = np.mgrid[0:h, 0:w].astype(float)
leak = np.zeros((h, w, 3)); r = np.random.default_rng(71)
def blob(cx, cy, sx, sy, col, amp):
    g = np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2)); leak[...] += g[..., None] * np.array(col) * amp
blob(-40, 150, 300, 420, (255, 120, 40), 0.85); blob(120, 60, 420, 120, (255, 190, 90), 0.35); blob(1010, 470, 260, 300, (255, 80, 60), 0.5)
save(leak, 'leak.jpg', 90)
bok = np.zeros((h, w, 3))
for _ in range(15):                              # oval (anamorphic) bokeh discs with a brighter rim
    cx, cy = r.uniform(0, w), r.uniform(0, h); ry = r.uniform(26, 64); rx = ry * 0.56
    dd = np.hypot((xx - cx) / rx, (yy - cy) / ry); disc = np.clip((1 - dd) * 9, 0, 1) * (0.55 + 0.45 * np.clip(dd, 0, 1) ** 3)
    bok += disc[..., None] * np.array(r.choice([(255, 170, 90), (255, 210, 150), (255, 130, 80), (200, 170, 255)])) * r.uniform(0.10, 0.34)
save(gaussian_filter(bok, (1.2, 1.2, 0)), 'bokeh.jpg', 90)
st = np.exp(-((yy - 262) / 5.0) ** 2) * np.exp(-((xx - 560) / 520) ** 2) + np.exp(-((yy - 262) / 26.0) ** 2) * np.exp(-((xx - 560) / 300) ** 2) * 0.35
save(st[..., None] * np.array((150, 190, 255)) * 1.0, 'streak.jpg', 90)
print('textures ok', sorted(os.listdir(M)))
