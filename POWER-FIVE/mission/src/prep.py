#!/usr/bin/env python3
"""MISSION screen content on the RAM disk (JPEG sequences, 30 fps).
raw  = iman-raw 0.1-1.9 s (its front-angle shot: the backdrop sign is only in the later side-angle shots), cropped to a vertical 405x720 column for the phone.
bb0  = level-complex cropped 1156x650 from (62,70): the burned-in speaker name is outside the frame; front-angle and b-roll shots only (no backdrop sign).
bb1  = robert-edit; bb2 = luke-edit (vertical) over a blurred fill of itself; bb3 = iman-luxury front-angle shot (1.0-2.9 s, no backdrop sign)."""
import subprocess, os
from config import *
Pf = PORTF + '/'; F = SHM + '/frames'
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def seq(name, src, ss, d, vf, size, start=1):
    os.makedirs(f'{F}/{name}', exist_ok=True); run(['-ss', str(ss), '-t', str(d), '-i', Pf + src + '.mp4', '-filter_complex', f'{vf},fps=30,scale={size},setsar=1,format=yuvj420p', '-q:v', '3', '-start_number', str(start), f'{F}/{name}/%04d.jpg'])
    n = len(os.listdir(f'{F}/{name}')); print(name, n); return n
seq('raw', 'iman-raw', 0.1, 1.8, 'crop=405:720:440:0', '270:480')
LC = 'crop=1156:650:62:70'; S = '384:216'
n = seq('bb0', 'level-complex', 0.3, 2.0, LC, S); n = seq('bb0', 'level-complex', 3.0, 1.9, LC, S, n + 1); n = seq('bb0', 'level-complex', 8.45, 0.95, LC, S, n + 1)
seq('bb1', 'robert-edit', 0.6, 2.0, 'null', S)
seq('bb2', 'luke-edit', 2.5, 2.0, 'split[a][b];[a]scale=1280:720,gblur=sigma=30,eq=brightness=-0.25[bg];[b]scale=405:720[fg];[bg][fg]overlay=(W-w)/2:0', S)
seq('bb3', 'iman-luxury', 1.0, 1.9, 'null', S)
