#!/usr/bin/env python3
"""Extracts the portfolio frames (30 fps) into the RAM disk. level-complex has a speaker name burned into its top-left corner and the iman side angle shows a backdrop sign:
both are cropped out of every frame (front shots: the top 64 px go; side shots: only the left 990 px are kept)."""
import os, subprocess
P = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/'; O = '/dev/shm/five-pick/site/clips/'
FRONT = 'crop=1166:656:57:64'; SIDE = 'crop=990:557:0:70'; F = 1 / 30
def x(name, src, segs, size):
    os.makedirs(O + name, exist_ok=True); n = 0
    for a, b, crop in segs:
        k = int(round((b - a) * 30)); vf = (crop + ',' if crop else '') + f'scale={size}:flags=lanczos'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{a + .001:.4f}', '-i', P + src + '.mp4', '-frames:v', str(k), '-vf', vf, '-q:v', '3', '-start_number', str(n), O + name + '/%03d.jpg'], check=True); n += k
    print(name, n)
x('r1e', 'level-complex', [(0, 70 * F, FRONT), (70 * F, 91 * F, SIDE), (91 * F, 144 * F, FRONT), (144 * F, 176 * F, SIDE)], '880:495')
x('r1r', 'iman-raw', [(0, 70 * F, None), (70 * F, 112 * F, SIDE)], '880:495')
x('r2e', 'robert-edit', [(.5, .5 + 160 * F, None)], '880:495'); x('r2r', 'robert-raw', [(.5, .5 + 112 * F, None)], '880:495')
x('r3e', 'luke-edit', [(.2, .2 + 160 * F, None)], '394:700'); x('r3r', 'luke-raw', [(.2, .2 + 112 * F, None)], '394:700')
