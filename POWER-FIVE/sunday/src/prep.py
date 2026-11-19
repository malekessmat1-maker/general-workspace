#!/usr/bin/env python3
"""Footage -> /dev/shm/five-sunday/frames/<shot>/NNNN.jpg (POWER's own clips, cropped clear of the sign and the name). usage: prep.py [shot ...]"""
import subprocess, os, sys
from config import *
for name, src, a, b, pre, crop, size in SHOTS:
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    o = f'{SHM}/frames/{name}'; os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{f}') for f in os.listdir(o)]
    vf = f'trim={a}:{b},setpts=PTS-STARTPTS,{pre},{crop},scale={size}:flags=lanczos,setsar=1,format=yuvj444p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{PORTF}/{src}.mp4', '-an', '-vf', vf, '-q:v', '2', '-start_number', '0', f'{o}/%04d.jpg'], check=True); print(name, len(os.listdir(o)))
