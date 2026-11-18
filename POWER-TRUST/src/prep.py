#!/usr/bin/env python3
"""Footage -> /dev/shm/trust/frames/<shot>/NNNN.jpg: cropped 2.39:1 (clear of the burned-in name, timecode and footer of POWER's edit), graded into one warm low-key look, lanczos to 1920x804.
usage: prep.py [shot ...]"""
import subprocess, os, sys
from concurrent.futures import ThreadPoolExecutor
from config import *
def one(s):
    name, src, pre, crop, grade = s
    o = f'{SHM}/frames/{name}'; os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{f}') for f in os.listdir(o)]
    vf = f'{pre},crop={crop},{grade},scale=1920:804:flags=lanczos,setsar=1,format=yuvj444p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf', vf, '-q:v', '2', '-start_number', '0', f'{o}/%04d.jpg'], check=True); return name, len(os.listdir(o))
want = sys.argv[1:]
with ThreadPoolExecutor(3) as ex:
    for r in ex.map(one, [s for s in SHOTS if not want or s[0] in want]): print(*r)
