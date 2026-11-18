#!/usr/bin/env python3
"""POWER's footage for the slab's screen, on the RAM disk as JPG reels (see REELS in config.py). TC = luke-edit with its burned-in captions softened, for the caption macro."""
import subprocess, os
from config import *
for name, parts, size in REELS:
    o = f'{SHM}/frames/{name}'; os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{f}') for f in os.listdir(o)]; n = 0
    for src, ss, d, crop in parts:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(d), '-i', f'{PORTF}/{src}.mp4', '-vf', f'fps=30,crop={crop},scale={size}:flags=lanczos,setsar=1,format=yuvj420p', '-q:v', '3', '-start_number', str(n), f'{o}/%04d.jpg'], check=True); n = len(os.listdir(o))
    print(name, n)
o = f'{SHM}/frames/TC'; os.makedirs(o, exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '0', '-t', '3', '-i', f'{PORTF}/luke-edit.mp4', '-filter_complex', '[0:v]fps=30,split[a][b];[b]crop=640:200:40:860,boxblur=24:2[c];[a][c]overlay=40:860,scale=540:960:flags=lanczos,format=yuvj420p', '-q:v', '3', '-start_number', '0', f'{o}/%04d.jpg'], check=True); print('TC', len(os.listdir(o)))
