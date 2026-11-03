#!/usr/bin/env python3
"""v2 flashback stills: render-ready copies of every personal photo used in the bursts + an RGB-split twin of each
(R shifted right, B shifted left by 0.45% of the width) used on the first frame of a flash. Pixels only - no face edits."""
import os, subprocess
from PIL import Image, ImageOps, ImageFilter, ImageEnhance, ImageChops
R = '/home/user/general-workspace/POWER-LAUNCH-FILM/'
C = R + 'assets/personal/unsorted/converted/'; O = R + 'assets/img/flash/'; os.makedirs(O, exist_ok=True)
SRC = {  # name: (source, max long side)
 'twins': (R + 'assets/img/p05-twins.jpg', 2600), 'medal': (R + 'assets/img/x-medal-selfie.jpg', 2600), 'academy': (R + 'assets/img/x-academy-trophy.jpg', 2400),
 'night': (R + 'assets/img/p04-night-tennis.jpg', 1800), 'clay': (R + 'assets/img/x-clay-court-trophy.jpg', 3000), 'forehand': (R + 'assets/img/p07-forehand.jpg', 3840),
 'gym': (R + 'assets/img/p01-gym.jpg', 2600), 'portrait': (R + 'assets/img/x-portrait-dark.jpg', 1400), 'award': (R + 'assets/img/p03-award.jpg', 3840),
 'hoodie': (C + '7fa7f168-2ee7-43b3-944b-e117396d85ca.jpg', 1800), 'selfie': (C + 'IMG_5225.jpg', 2600), 'graduation': (C + 'IMG_6548.jpg', 2600),
 'friends-night': (C + 'IMG_7223.jpg', 2000), 'elevator': (C + 'IMG_8107.jpg', 1800),
}
for name, (src, long) in SRC.items():
    im = Image.open(src).convert('RGB'); s = long / max(im.size)
    if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    if name in ('friends-night', 'elevator', 'hoodie'): im = im.filter(ImageFilter.SMOOTH); im = im.filter(ImageFilter.UnsharpMask(1.4, 40, 3))
    im.save(O + name + '.jpg', quality=88)
    r, g, b = im.split(); d = max(2, round(im.width * 0.0045))
    r = ImageChops.offset(r, d, 0); b = ImageChops.offset(b, -d, 0)
    sp = Image.merge('RGB', (r, g, b)); sp = ImageEnhance.Brightness(sp).enhance(1.12); sp.save(O + name + '-rgb.jpg', quality=85)
    print(name, im.size)
# two stills from the licensed Mixkit typing clip (hands, generic)
for k, t in ((1, 1.5), (2, 7.2)):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', R + 'assets/footage/mixkit/mixkit-1781-typing-laptop.mp4', '-frames:v', '1', '-q:v', '3', O + f'typing{k}.jpg'], check=True)
    im = Image.open(O + f'typing{k}.jpg'); r, g, b = im.split(); d = 9
    Image.merge('RGB', (ImageChops.offset(r, d, 0), g, ImageChops.offset(b, -d, 0))).save(O + f'typing{k}-rgb.jpg', quality=85)
print('ok')
