#!/usr/bin/env python3
"""Footage on the RAM disk, already cropped to 2.39:1 and clear of third-party marks (see SHOTS in config.py)."""
import subprocess, os
from config import *
for name, src, ss, d, crop in SHOTS:
    o = f'{SHM}/frames/{name}'; os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{f}') for f in os.listdir(o)]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(d), '-i', f'{PORTF}/{src}.mp4', '-vf', f'fps=30,crop={crop},scale=1920:804:flags=lanczos,setsar=1,format=yuvj420p', '-q:v', '3', '-start_number', '0', f'{o}/%04d.jpg'], check=True); print(name, len(os.listdir(o)))
