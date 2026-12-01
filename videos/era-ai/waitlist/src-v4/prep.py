#!/usr/bin/env python3
"""v4: links v3's footage sequences when present (same sources). Footage -> WORK/frames/<clip>/NNNN.jpg (30 fps). 24 fps sources (Kling) are conformed to 30 fps with ffmpeg minterpolate (motion-compensated),
everything else is resampled. Each clip dir records its source in SOURCE.txt; a clip is redone only if its source changed (or forced by name).
v1 stills (the 4-up grids, surfer) are linked from v1's frames/img. usage: prep.py [clip ...]"""
import subprocess, os, sys, json
from config import *
os.makedirs(WORK + '/frames', exist_ok=True)
if not os.path.exists(WORK + '/frames/img'): os.symlink(WORK1 + '/frames/img', WORK + '/frames/img')
for name, cands, box in CLIPS:
    if os.path.isdir(f'{WORK3}/frames/{name}') and not os.path.exists(f'{WORK}/frames/{name}'): os.symlink(f'{WORK3}/frames/{name}', f'{WORK}/frames/{name}')   # v4: reuse v3's sequences
    f, a, b, sp = next(c for c in cands if os.path.exists(c[0])); o = f'{WORK}/frames/{name}'; tag = json.dumps([f, a, b, sp, box])
    if os.path.exists(o + '/SOURCE.txt') and open(o + '/SOURCE.txt').read() == tag and name not in sys.argv[1:]: continue
    os.makedirs(o, exist_ok=True); [os.remove(f'{o}/{x}') for x in os.listdir(o)]
    fps = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.strip()
    w, h = box.split(':'); conform = 'minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1' if fps != '30/1' else 'fps=30'
    vf = f'trim={a}:{b},setpts=(PTS-STARTPTS)/{sp},scale={w}:{h}:force_original_aspect_ratio=decrease:flags=lanczos,setsar=1,{conform}'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-an', '-vf', vf, '-q:v', '2', '-start_number', '0', f'{o}/%04d.jpg'], check=True)
    open(o + '/SOURCE.txt', 'w').write(tag); print(name, os.path.basename(f), fps, len(os.listdir(o)) - 1, flush=True)
print('frames done')
