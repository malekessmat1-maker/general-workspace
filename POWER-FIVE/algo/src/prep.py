#!/usr/bin/env python3
"""ALGO screen content on the RAM disk. Rejected videos: POWER's RAW clips, flattened and greyed. The video that breaks the machine: POWER's finished edits, full colour.
level-complex is cropped 1156x650 from (62,70): the burned-in speaker name is outside the frame, and only its front-angle and b-roll shots are used (no backdrop sign).
iman-luxury uses only its front-angle shot (1.0 to 2.9 s), which has no backdrop sign. luke-edit is vertical: it is laid over a blurred fill of itself."""
import subprocess, os
from config import *
Pf = PORTF + '/'; F = SHM + '/frames'
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def seq(name, src, ss, d, vf, size='640:360', start=1):
    os.makedirs(f'{F}/{name}', exist_ok=True); run(['-ss', str(ss), '-t', str(d), '-i', Pf + src + '.mp4', '-filter_complex', f'{vf},fps=30,scale={size},setsar=1,format=yuvj420p', '-q:v', '3', '-start_number', str(start), f'{F}/{name}/%04d.jpg'])
    n = len(os.listdir(f'{F}/{name}')); print(name, n); return n
G = 'hue=s=0.12,eq=contrast=0.72:brightness=-0.04:gamma=0.95'
seq('raw0', 'iman-raw', 0.2, 1.5, G); seq('raw1', 'robert-raw', 0.5, 1.5, G); seq('raw2', 'luke-raw', 1.0, 1.5, 'crop=720:405:0:240,' + G); seq('raw3', 'robert-raw', 5.2, 1.5, G)
LC = 'crop=1156:650:62:70'; big = '1280:720'
n = seq('hero', 'level-complex', 0.3, 2.0, LC, big); n = seq('hero', 'level-complex', 3.0, 1.9, LC, big, n + 1); n = seq('hero', 'level-complex', 8.45, 0.95, LC, big, n + 1)
seq('re', 'robert-edit', 0.6, 2.0, 'null', big)
seq('lk', 'luke-edit', 2.5, 2.0, 'split[a][b];[a]scale=1280:720,gblur=sigma=30,eq=brightness=-0.25[bg];[b]scale=405:720[fg];[bg][fg]overlay=(W-w)/2:0', big)
seq('il', 'iman-luxury', 1.0, 1.9, 'null', big)
