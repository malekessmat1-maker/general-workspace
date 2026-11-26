#!/usr/bin/env python3
"""v5 2D textures for the Blender scene (PIL) -> /dev/shm/five-explain5/tex/:
paper/NNNN.png  typed script sheet, one image per film frame 240-360 (ink RGBA; words are typed only once they are spoken, from production/v3_words.json);
day_<MON..SUN>.png, v<1..5>.png (revision cards over a frame of POWER's edit), chip_<k>.png (caption chips)."""
import json, os, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); W = json.load(open(R + '/production/v3_words.json'))
FD = R + '/assets/v5/fonts/'; O = '/dev/shm/five-explain5/tex/'; os.makedirs(O + 'paper', exist_ok=True)
F = lambda w, s: ImageFont.truetype(FD + f'Montserrat-{w}.ttf', s)
ws = lambda i: W[i]['s']
# ---- paper: heading + three typed lines; each line starts on its spoken word, ~32 ms per character, a blinking caret
LINES = [('NO FOOTAGE YET?', ws(27), 900, 94, (20, 20, 22)), ('01  THE IDEA', ws(33), 800, 104, (20, 20, 22)),
         ('02  THE HOOK', ws(35), 800, 104, (20, 20, 22)), ('03  THE SCRIPT', ws(38), 800, 104, (227, 23, 55))]
PW, PH = 1100, 1556
for fr in range(236, 372):
    t = fr / 30; im = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); d = ImageDraw.Draw(im); y = 150; caret = None
    for k, (txt, t0, wt, sz, col) in enumerate(LINES):
        n = int(max(0, (t - t0)) / .032) if t >= t0 else 0; s = txt[:n]
        if k == 0: f = F(wt, sz); d.text((90, y), s, font=f, fill=col + (255,)); y += 230
        else:
            f = F(wt, sz); d.text((90, y), s, font=f, fill=col + (255,))
            if t >= t0:   # grey script lines under each typed heading, as 'body copy'
                for j in range(2):
                    L = min(1, max(0, (t - t0 - .15 - j * .1) / .25)); d.rounded_rectangle((95, y + 140 + j * 44, 95 + int((820 - 180 * j) * L), y + 162 + j * 44), 8, fill=(60, 60, 66, 150))
            y += 330
        if 0 < n < len(txt) or (n >= len(txt) and k == len(LINES) - 1 and t >= t0) or (t < t0 and caret is None and k > 0 and t > LINES[k - 1][1] + .5):
            bb = d.textbbox((90, y - (230 if k == 0 else 330)), s, font=f); caret = (bb[2] + 10, y - (230 if k == 0 else 330) + 8, sz)
    if caret and int(t * 3) % 2 == 0: d.rectangle((caret[0], caret[1], caret[0] + 12, caret[1] + caret[2]), fill=(227, 23, 55, 255))
    im.save(O + f'paper/{fr:04d}.png')
# ---- day labels
for dname in ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']:
    im = Image.new('RGBA', (512, 200), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.text((256, 100), dname, font=F(900, 150), fill=(255, 255, 255, 255), anchor='mm'); im.save(O + f'day_{dname}.png')
# ---- revision cards: a frame of POWER's edit (iman-luxury, cropped clear of the backdrop sign) with a big V badge
cl = '/dev/shm/five-explain5/clips/'
srcs = ['il/0060.jpg', 'il/0150.jpg', 're/0040.jpg', 'il/0250.jpg', 'lc/0020.jpg']
for k in range(5):
    p = cl + srcs[k]; base = Image.open(p).convert('RGB').resize((960, 540)) if os.path.exists(p) else Image.new('RGB', (960, 540), (40, 40, 40))
    g = np.asarray(base).astype(np.float32) * (.55 + .1 * k); base = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(base)
    d.rounded_rectangle((40, 360, 300, 500), 26, fill=(255, 212, 0) if k == 4 else (11, 11, 13)); d.text((170, 430), f'V{k + 1}', font=F(900, 110), fill=(11, 11, 13) if k == 4 else (255, 255, 255), anchor='mm')
    base.save(O + f'v{k + 1}.png')
# ---- caption chips
for k, (txt, bg, fg) in enumerate([('CAPTIONS', (255, 212, 0), (11, 11, 13)), ('WE ADD THE', (11, 11, 13), (255, 255, 255)), ('WORD BY WORD', (227, 23, 55), (255, 255, 255))]):
    f = F(900, 120); tw = int(f.getlength(txt)); im = Image.new('RGBA', (tw + 140, 220), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, tw + 139, 219), 60, fill=bg + (255,)); d.text(((tw + 140) / 2, 112), txt, font=f, fill=fg + (255,), anchor='mm'); im.save(O + f'chip_{k}.png')
print('textures ok')
