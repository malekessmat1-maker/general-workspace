#!/usr/bin/env python3
"""FLATLINE v2: phone / inset video as JPG sequences on the RAM disk (640x360, 30 fps).
raw : 0-10.3 s, POWER's RAW clips flattened (iman-raw front angle, robert-raw, a cheesy zoom transition at 6.1 s, iman-raw side angle).
ir, il, lcA, lcB, lcC, re: pieces of the finished edits for the recovery.
No blur patches anywhere: the third-party backdrop sign (frame right in the side-angle iman shots) is cropped out (960x540 window from x=40), front-angle shots have no sign;
level-complex is cropped from y=70 so the burned-in speaker name (top-left) and timecode are outside the frame, and only its front-angle / b-roll shots are used."""
import subprocess, os
from config import *
P = PORTF + '/'; F = SHM + '/frames'
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
def seq(name, src, ss, d, vf):
    os.makedirs(f'{F}/{name}', exist_ok=True); run(['-ss', str(ss), '-t', str(d), '-i', P + src + '.mp4', '-vf', vf + ',fps=30,scale=640:360,setsar=1,format=yuvj420p', '-q:v', '3', f'{F}/{name}/%04d.jpg']); print(name, len(os.listdir(f'{F}/{name}')))
flat = 'eq=saturation=0.7:contrast=0.84:brightness=0.02'
os.makedirs(F + '/raw', exist_ok=True)
run(['-t', '2.3', '-i', P + 'iman-raw.mp4', '-ss', '2', '-t', '4.2', '-i', P + 'robert-raw.mp4', '-ss', '3', '-t', '4.2', '-i', P + 'iman-raw.mp4', '-filter_complex',
     f'[0]fps=30,scale=640:360,setsar=1,{flat}[a];[1]fps=30,scale=640:360,setsar=1,{flat}[b];[2]fps=30,crop=960:540:40:70,scale=640:360,setsar=1,{flat}[c];[a][b]concat=n=2,fps=30,settb=1/30[ab];[c]settb=1/30[c2];[ab][c2]xfade=transition=zoomin:duration=0.4:offset=6.1,format=yuvj420p[v]',
     '-map', '[v]', '-q:v', '3', F + '/raw/%04d.jpg']); print('raw', len(os.listdir(F + '/raw')))
LC = 'crop=1156:650:62:70'
seq('ir', 'iman-raw', 0.0, 2.3, 'eq=saturation=1.25:contrast=1.15')
seq('il', 'iman-luxury', 1.0, 1.9, 'null')
seq('lcA', 'level-complex', 0.3, 2.0, LC)
seq('lcB', 'level-complex', 3.0, 1.9, LC)
seq('lcC', 'level-complex', 8.45, 0.95, LC)
seq('re', 'robert-edit', 0, 12, 'null')
