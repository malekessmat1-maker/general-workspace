#!/usr/bin/env python3
"""BLUEPRINT screen content on the RAM disk: POWER's finished edits for the aperture of the drawn machine.
level-complex is cropped 1156x650 from (62,70) and only its front-angle shot is used: the burned-in speaker name and the backdrop sign are outside the frame.
iman-luxury uses only its front-angle shot (1.0 to 2.9 s): no backdrop sign. luke-edit is vertical: laid over a blurred fill of itself."""
import subprocess, os
from config import *
Pf = PORTF + '/'; F = SHM + '/frames'
def seq(name, src, ss, d, vf):
    os.makedirs(f'{F}/{name}', exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(d), '-i', Pf + src + '.mp4', '-filter_complex', f'{vf},fps=30,scale=960:540,setsar=1,format=yuvj420p', '-q:v', '3', f'{F}/{name}/%04d.jpg'], check=True); print(name, len(os.listdir(f'{F}/{name}')))
seq('lk', 'luke-edit', 2.5, 1.4, 'split[a][b];[a]scale=1280:720,gblur=sigma=30,eq=brightness=-0.25[bg];[b]scale=405:720[fg];[bg][fg]overlay=(W-w)/2:0')
seq('re', 'robert-edit', 0.6, 2.0, 'null'); seq('lc', 'level-complex', 0.3, 2.0, 'crop=1156:650:62:70'); seq('il', 'iman-luxury', 1.0, 1.9, 'null')
