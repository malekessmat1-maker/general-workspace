#!/usr/bin/env python3
"""Footage and stills -> WORK/frames/<clip>/NNNN.jpg (30 fps) and WORK/frames/img/*.jpg. usage: prep.py [clip ...]"""
import subprocess, os, sys
from config import *
for name, src, a, b, sp, box in CLIPS:
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    o = f'{WORK}/frames/{name}'; os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{f}') for f in os.listdir(o)]
    w, h = box.split(':')
    vf = f'trim={a}:{b},setpts=(PTS-STARTPTS)/{sp},fps=30,scale={w}:{h}:force_original_aspect_ratio=decrease:flags=lanczos,setsar=1'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf', vf, '-q:v', '2', '-start_number', '0', f'{o}/%04d.jpg'], check=True); print(name, len(os.listdir(o)))
o = f'{WORK}/frames/img'; os.makedirs(o, exist_ok=True)
for i in range(4):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{GEN}/v_{i}.png', '-q:v', '2', f'{o}/v{i}.jpg'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{GEN}/h_{i}.png', '-vf', 'crop=1216:684:64:34', '-q:v', '2', f'{o}/h{i}.jpg'], check=True)   # clear of the baked-in letterbox bars
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{GEN}/surf.png', '-q:v', '2', f'{o}/surf.jpg'], check=True)
print('stills done')
