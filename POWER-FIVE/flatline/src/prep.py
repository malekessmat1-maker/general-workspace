#!/usr/bin/env python3
"""Inset video ("NOW WATCHING") as two JPG sequences on the RAM disk.
seqA 3.0-9.75 s: POWER's RAW clips, flattened further (iman-raw, a deliberately cheesy zoom transition, robert-raw).
seqB 15.0-27.4 s: POWER's finished edits of the same footage, hard cuts on the beat: level-complex (speaker name corner and cushion logo blurred on every frame), robert-edit, luke-edit (vertical, on a blurred fill), iman-luxury.
Crops keep the third-party logo on the cushion (frame right) and the burned-in speaker name (level-complex, top-left) out of every frame."""
import subprocess, os, json
from config import *
W, H = 744, 418
def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
P = PORTF + '/'
os.makedirs(SHM + '/frames/a', exist_ok=True); os.makedirs(SHM + '/frames/b', exist_ok=True)
flat = 'eq=saturation=0.72:contrast=0.86:brightness=0.02'
run(['-t', '4.2', '-i', P + 'iman-raw.mp4', '-ss', '2', '-t', '3.0', '-i', P + 'robert-raw.mp4', '-filter_complex',
     f'[0]crop=1000:562:20:60,scale={W}:{H},fps=30,{flat}[a];[1]scale={W}:{H},fps=30,{flat}[b];[a][b]xfade=transition=zoomin:duration=0.45:offset=3.75,format=yuvj420p[v]',
     '-map', '[v]', '-q:v', '3', SHM + '/frames/a/%04d.jpg'])
segs = [('level-complex', 0.0, 3.5, 'BL:30:22:210:44:1050:500:230:130'), ('robert-edit', 0.0, 3.5, None), ('luke-edit', 2.0, 2.5, 'V'), ('iman-luxury', 0.3, 3.0, 'BL:1050:500:230:130')]
ins = []; fc = []
for i, (n, ss, d, f) in enumerate(segs):
    ins += ['-ss', str(ss), '-t', str(d), '-i', P + n + '.mp4']
    if f == 'V': fc.append(f'[{i}]fps=30,split[x{i}][y{i}];[x{i}]crop=720:405:0:300,scale={W}:{H},gblur=sigma=14,eq=brightness=-0.15[bg{i}];[y{i}]crop=720:1140:0:70,scale=-2:{H}[fg{i}];[bg{i}][fg{i}]overlay=(W-w)/2:0[s{i}]')
    elif f and f.startswith('BL'):                       # blur patches (x:y:w:h ...) instead of cropping, so the edit's own captions stay whole
        q = [int(x) for x in f.split(':')[1:]]; ch = f'[{i}]fps=30[m{i}0]'
        for j in range(0, len(q), 4):
            x, y, w, h = q[j:j + 4]; k = j // 4
            ch += f';[m{i}{k}]split[p{i}{k}][q{i}{k}];[q{i}{k}]crop={w}:{h}:{x}:{y},gblur=sigma=18[r{i}{k}];[p{i}{k}][r{i}{k}]overlay={x}:{y}[m{i}{k + 1}]'
        fc.append(ch + f';[m{i}{len(q) // 4}]scale={W}:{H},setsar=1[s{i}]')
    else: fc.append(f'[{i}]fps=30,{f + "," if f else ""}scale={W}:{H},setsar=1[s{i}]')
fc.append(''.join(f'[s{i}]' for i in range(len(segs))) + f'concat=n={len(segs)},format=yuvj420p[v]')
run(ins + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-q:v', '3', SHM + '/frames/b/%04d.jpg'])
print('seqA', len(os.listdir(SHM + '/frames/a')), 'seqB', len(os.listdir(SHM + '/frames/b')))
