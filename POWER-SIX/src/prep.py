#!/usr/bin/env python3
"""Extract every clip window the film uses to 30 fps JPG sequences in /dev/shm/six/frames/<key>/NNN.jpg and write /dev/shm/six/clips.json."""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import SHM, PORT, GEN
F = SHM + '/frames'; os.makedirs(F, exist_ok=True)
# key: (file, source offset s, seconds, scale)
CL = {'screens': (GEN + '/screens.mp4', 0, 12.0, '1280:720'), 'writer': (GEN + '/writer.mp4', 0, 9.0, '1280:720'),
      'imanR': (PORT + '/iman-raw.mp4', 1.5, 5, '1280:720'), 'imanE': (PORT + '/iman-edit.mp4', 1.5, 5, '1280:720'),
      'robR': (PORT + '/robert-raw.mp4', 3, 5, '1280:720'), 'robE': (PORT + '/robert-edit.mp4', 3, 5, '1280:720'),
      'lukeR': (PORT + '/luke-raw.mp4', 1, 4, '720:1280'), 'lukeE': (PORT + '/luke-edit.mp4', 1, 6, '720:1280'),
      'lvlC': (PORT + '/level-complex.mp4', 0, 6, '1280:720'), 'lvlM': (PORT + '/level-medium.mp4', 0.5, 5, '960:540'),
      'lux': (PORT + '/iman-luxury.mp4', 4, 5, '960:540'), 'btb': (PORT + '/btb-ep2.mp4', 1, 6, '1280:720'), 'stream': (PORT + '/stream-bg.mp4', 0, 7.3, '540:960')}
out = {}
for k, (f, ss, du, sc) in CL.items():
    d = f'{F}/{k}'
    if not os.path.isdir(d) or len(os.listdir(d)) < 10:
        os.makedirs(d, exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-i', f, '-t', str(du), '-vf', f'fps=30,scale={sc}:flags=lanczos', '-q:v', '3', '-start_number', '0', f'{d}/%03d.jpg'], check=True)
    out[k] = dict(key=k, n=len(os.listdir(d)))
json.dump(out, open(SHM + '/clips.json', 'w'))
print('clips', {k: v['n'] for k, v in out.items()})
