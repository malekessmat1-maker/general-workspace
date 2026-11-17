#!/usr/bin/env python3
"""Screen content as JPG sequences on the RAM disk.
dead wing: POWER's RAW clips drained of colour, shown in slow motion (10 fps playback of 30 fps frames).
POWER wing: the finished edits in full colour at 30 fps. level-complex: speaker-name corner and cushion logo blurred on every frame; iman-luxury: cushion logo blurred;
btb-ep2: only its first 6.5 s (before the guest name card)."""
import subprocess, os
from config import *
P = PORTF + '/'; F = SHM + '/frames'
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def seq(name, src, ss, d, vf):
    os.makedirs(f'{F}/{name}', exist_ok=True); run(['-ss', str(ss), '-t', str(d), '-i', P + src + '.mp4', '-filter_complex', vf + ',format=yuvj420p', '-q:v', '4', f'{F}/{name}/%04d.jpg']); print(name, len(os.listdir(f'{F}/{name}')))
dead = 'hue=s=0.10,eq=contrast=0.78:brightness=-0.05:gamma=0.95,gblur=sigma=0.6'
def blur(q, i='0'):
    ch = f'[{i}]fps=30[m0]'
    for k in range(len(q) // 4):
        x, y, w, h = q[4 * k:4 * k + 4]; ch += f';[m{k}]split[p{k}][q{k}];[q{k}]crop={w}:{h}:{x}:{y},gblur=sigma=18[r{k}];[p{k}][r{k}]overlay={x}:{y}[m{k + 1}]'
    return ch + f';[m{len(q) // 4}]'
seq('d1', 'iman-raw', 4.0, 1.7, f'[0]crop=1000:562:20:60,scale=640:360,{dead}')
seq('d2', 'robert-raw', 3.0, 1.7, f'[0]scale=640:360,{dead}')
seq('d4', 'luke-raw', 2.0, 1.7, f'[0]scale=360:640,{dead}')
seq('d6', 'iman-raw', 0.2, 1.7, f'[0]crop=1000:562:20:60,scale=640:360,{dead}')
seq('lc', 'level-complex', 0, 12, blur([30, 22, 210, 44, 1050, 500, 230, 130]) + 'scale=800:450')
seq('re', 'robert-edit', 0, 12, '[0]fps=30,scale=800:450')
seq('il', 'iman-luxury', 0, 12, blur([1050, 500, 230, 130]) + 'scale=640:360')
seq('bt', 'btb-ep2', 0, 6.5, '[0]fps=30,scale=800:450')
seq('lk', 'luke-edit', 0, 12, '[0]fps=30,scale=360:640')
seq('sb', 'stream-bg', 0, 7.3, '[0]fps=30,scale=360:640')
