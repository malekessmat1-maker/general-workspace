#!/usr/bin/env python3
"""Footage, slots and stills -> WORK/frames/<clip>/NNNN.jpg (30 fps) and WORK/frames/img/*.jpg. Skips clips already prepared
unless named. usage: prep.py [clip ...]   (re-run with a slot name after replacing that slot's file)"""
import subprocess, os, sys
from config import *
for name, src, a, b, sp, box in CLIPS:
    o = f'{WORK}/frames/{name}'
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    if not sys.argv[1:] and os.path.isdir(o) and os.listdir(o): continue
    os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{f}') for f in os.listdir(o)]
    w, h = box.split(':')
    vf = f'trim={a}:{b},setpts=(PTS-STARTPTS)/{sp},fps=30,scale={w}:{h}:force_original_aspect_ratio=decrease:flags=lanczos,setsar=1'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.realpath(src), '-an', '-vf', vf, '-q:v', '3', '-start_number', '0', f'{o}/%04d.jpg'], check=True); print(name, len(os.listdir(o)))
o = f'{WORK}/frames/img'; os.makedirs(o, exist_ok=True)
for name, src, vf in STILLS:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src] + (['-vf', vf] if vf else []) + ['-q:v', '2', f'{o}/{name}.jpg'], check=True)
print('stills done')
