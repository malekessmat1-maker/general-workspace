#!/usr/bin/env python3
"""MUSEUM v2 screen content on the RAM disk.
Dead wing: stills / a slow loop from POWER's RAW clips. POWER wing: finished edits at 30 fps.
No blur patches: the third-party backdrop sign in the side-angle iman shots is avoided by using only front-angle / b-roll shots (or a 960x540 crop from x=40 for the raw still);
level-complex is cropped from y=70 so the burned-in speaker name and timecode are outside the frame; btb-ep2 uses only its first 6.5 s (before the guest name card)."""
import subprocess, os
from config import *
Pf = PORTF + '/'; F = SHM + '/frames'
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def seq(name, src, ss, d, vf, size='800:450', start=1):
    os.makedirs(f'{F}/{name}', exist_ok=True); run(['-ss', str(ss), '-t', str(d), '-i', Pf + src + '.mp4', '-vf', f'{vf},fps=30,scale={size},setsar=1,format=yuvj420p', '-q:v', '4', '-start_number', str(start), f'{F}/{name}/%04d.jpg'])
    n = len(os.listdir(f'{F}/{name}')); print(name, n); return n
seq('d0', 'iman-raw', 5.0, 0.04, 'crop=960:540:40:70,eq=saturation=0.5:contrast=0.9:brightness=-0.08,gblur=sigma=1.2', '640:360')
seq('d1', 'iman-raw', 0.5, 0.04, 'eq=saturation=0.75:contrast=0.92', '640:360')
seq('d3', 'luke-raw', 2.0, 1.7, 'hue=s=0.12,eq=contrast=0.8:brightness=-0.05', '360:640')
LC = 'crop=1156:650:62:70'
n = seq('lc', 'level-complex', 0.3, 2.0, LC); n += seq('lc', 'level-complex', 3.0, 1.9, LC, start=n + 1) - n; seq('lc', 'level-complex', 8.45, 0.95, LC, start=n + 1)
seq('re', 'robert-edit', 0, 12, 'null')
seq('il', 'iman-luxury', 1.0, 1.9, 'null')
seq('bt', 'btb-ep2', 0, 6.5, 'null')
seq('lk', 'luke-edit', 0, 12, 'null', '360:640')
seq('sb', 'stream-bg', 0, 7.3, 'null', '360:640')
