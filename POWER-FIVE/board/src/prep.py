#!/usr/bin/env python3
"""Footage for the flap video wall, on the RAM disk. Only front-angle shots: the iman-luxury segment (1.0-3.2 s) is before the side angle with the backdrop sign."""
import subprocess, os
from config import *
F = SHM + '/frames'
def seq(name, src, ss, d, size):
    os.makedirs(f'{F}/{name}', exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(d), '-i', f'{PORTF}/{src}.mp4', '-vf', f'fps=30,scale={size},setsar=1,eq=contrast=1.08:saturation=1.15:brightness=0.03,format=yuvj420p', '-q:v', '3', '-start_number', '0', f'{F}/{name}/%04d.jpg'], check=True)
    print(name, len(os.listdir(f'{F}/{name}')))
seq('lk', 'luke-edit', 7.1, 2.4, '360:640'); seq('re', 'robert-edit', 0.4, 2.4, '640:360'); seq('il', 'iman-luxury', 1.0, 2.2, '640:360')
