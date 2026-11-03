#!/usr/bin/env python3
"""Sort client photos into assets/personal/<act>/ (converted copies; originals untouched in unsorted/originals) and write
render-ready derivatives to assets/img/: gentle restoration only (exposure/contrast/denoise/upscale). Faces are never retouched."""
import os, shutil
from PIL import Image, ImageOps, ImageFilter, ImageEnhance
R = '/home/user/general-workspace/POWER-LAUNCH-FILM/'
C = R + 'assets/personal/unsorted/converted/'
OUT = R + 'assets/img/'; os.makedirs(OUT, exist_ok=True)
SORT = {  # converted file -> (sorted folder, render name, max long side, restoration)
 '411E0E2A-BA47-49A6-9896-C5FF7D6BE587.jpg': ('gym', 'p01-gym', 2600, 'none'),
 'DSC_6327.jpg': ('award', 'p03-award', 3840, 'none'),
 '1000006205.jpg': ('tennis', 'p04-night-tennis', 1800, 'night'),
 '20170806_183704_Original.jpg': ('childhood', 'p05-twins', 2600, 'none'),
 'IMG_4532.jpg': ('tennis', 'p07-forehand', 3840, 'none'),
 'IMG_0756_Original.jpg': ('tennis', 'x-clay-court-trophy', 3840, 'none'),
 '0a727a69-faa5-4fa8-a920-8965c3ccb9a2.jpg': ('tennis', 'x-academy-trophy', 2400, 'soft'),
 'E4975232-2C31-47D8-9EEC-CE3D5679E21A.jpg': ('tennis', 'x-medal-selfie', 2600, 'none'),
 'IMG_8109.jpg': ('treadmill', 'x-portrait-dark', 2000, 'soft'),
}
def up(im, long):
    s = long / max(im.size)
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS) if s < 1 else (im.resize((round(im.width * min(s, 2.2)), round(im.height * min(s, 2.2))), Image.LANCZOS) if s > 1.3 else im)
for f, (folder, name, long, rest) in SORT.items():
    os.makedirs(R + 'assets/personal/' + folder, exist_ok=True)
    shutil.copy2(C + f, R + 'assets/personal/' + folder + '/' + f)
    im = Image.open(C + f).convert('RGB')
    if rest == 'night':  # older low-res night photo: light denoise, lift shadows a touch, then 2x lanczos
        im = im.filter(ImageFilter.MedianFilter(3)); im = ImageEnhance.Brightness(im).enhance(1.06); im = ImageEnhance.Contrast(im).enhance(1.04)
    if rest == 'soft':
        im = im.filter(ImageFilter.SMOOTH)
    im = up(im, long)
    if rest in ('night', 'soft'): im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=45, threshold=3))
    im.save(OUT + name + '.jpg', quality=90, optimize=True)
    bg = im.copy(); bg.thumbnail((640, 640)); bg = bg.filter(ImageFilter.GaussianBlur(18)); bg = ImageEnhance.Brightness(bg).enhance(0.55)
    bg.save(OUT + name + '-bg.jpg', quality=80)
    print(name, im.size)
# archival plates (Commons + client-supplied founder images, private-use decision) -> assets/img/arch-*
A = {R + 'assets/historical/commons/altair-8800-byte-ad-1975-PD.jpg': 'arch-1975-altair',
     R + 'assets/historical/commons/apple-1-1976-chm-CCBYSA4.jpg': 'arch-1976-apple1',
     R + 'assets/historical/commons/jobs-macintosh-1984-gotfryd-PD.jpg': 'arch-1984-jobs',
     R + 'assets/historical/commons/zuckerberg-2005-CCBY25.jpg': 'arch-2005-zuckerberg',
     R + 'assets/historical/founder-placeholders-RIGHTS-NOT-CLEARED/House where Facebook was built is up for rent.jpeg': 'arch-facebook-house',
     R + 'assets/historical/founder-placeholders-RIGHTS-NOT-CLEARED/images (7).jpeg': 'arch-spacex-clipping',
     R + 'assets/historical/commons/falcon1-flight4-2008-CCBYSA3.jpg': 'arch-2008-falcon1'}
for src, name in A.items():
    im = Image.open(src).convert('L'); im = ImageOps.autocontrast(im, cutoff=0.5)
    s = 1600 / max(im.size)
    if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    elif s > 1.4: im = im.resize((round(im.width * min(s, 2)), round(im.height * min(s, 2))), Image.LANCZOS)
    im.save(OUT + name + '.jpg', quality=90); print(name, im.size)
