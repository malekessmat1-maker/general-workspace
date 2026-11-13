#!/usr/bin/env python3
"""Extract every clip the film uses to JPG frame sequences in /dev/shm/pm/frames/<key>/NNN.jpg and write the clip index
(/dev/shm/pm/clips.json). Client Drive fragments (shots/, shots2/) are read from /dev/shm/cf; POWER portfolio from POWER-LAUNCH-FILM."""
import json, os, subprocess, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import SHM, CF, PORT, LF
F = SHM + '/frames'; os.makedirs(F, exist_ok=True)
def ex(key, src, vf, ss=0, dur=None, q=3):
    d = f'{F}/{key}'
    if not os.path.isdir(d) or not os.listdir(d):
        os.makedirs(d, exist_ok=True)
        cmd = ['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-i', src] + (['-t', str(dur)] if dur else []) + ['-vf', vf, '-q:v', str(q), '-start_number', '0', f'{d}/%03d.jpg']
        subprocess.run(cmd, check=True)
    return len(os.listdir(d))
# World A, full-frame decoy flashes (order = cut order). Brand fragments (shots2) are <= 0.33 s each.
DECOY = ['shots/29_f_fractal', 'shots/13_a_red_car_close', 'shots2/26_apple_watch_ad', 'shots/16_a_juice', 'shots/50_f_neon_tunnel', 'shots2/20_porsche_ad',
         'shots/27_f_purple_neon3d', 'shots2/18_coca_cola_ad', 'shots/21_f_fireball', 'shots/35_a_red_car_road', 'shots2/24_samsung_ad', 'shots/15_f_cube_tunnel']
SKIP = {'99_power_endcard', '99_power_endcard_v2', '11_figma_launch'}
clips = {'decoy': [], 'wall': [], 'port': {}}
for k in DECOY:
    key = 'D_' + os.path.basename(k); n = ex(key, f'{CF}/{k}.mp4', 'scale=1920:1080', q=3); clips['decoy'].append(dict(key=key, n=n, src=k))
for d in ('shots2', 'shots'):
    for f in sorted(glob.glob(f'{CF}/{d}/*.mp4')):
        b = os.path.basename(f)[:-4]
        if b in SKIP: continue
        key = 'W_' + d + '_' + b; n = ex(key, f, 'scale=480:270', q=4); clips['wall'].append(dict(key=key, n=n, src=f'{d}/{b}'))
# POWER's own portfolio (30 fps): key -> (source offset s, seconds)
P = {'iman-raw': (0.0, 9.6), 'chess-3d': (4.0, 6.5), 'robert-doc': (2.0, 1.5), 'luke-raw': (2.0, 1.4), 'mg-thumbnail-design': (6.0, 1.8),
     'level-complex': (3.0, 1.6), 'luke-type3': (2.0, 1.5), 'podcast-neon': (3.0, 1.5), 'luke-edit': (2.0, 2.2), 'eric-edmonds': (2.0, 1.5), 'luke-podcast': (5.0, 1.5)}
for k, (ss, du) in P.items():
    n = ex('P_' + k, f'{PORT}/{k}.mp4', 'fps=30', ss, du, q=3); clips['port'][k] = dict(key='P_' + k, n=n)
# generated human shots (optional): the held emotional shots of World B
G = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gen.json'))); clips['gen'] = {}
for k, g in G.items():
    f = f'{SHM}/gen/{k}.mp4'
    if k.startswith('_') or not os.path.isfile(f): continue
    n = ex('G_' + k, f, 'fps=30,scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900', q=3); clips['gen'][k] = dict(key='G_' + k, n=n, **g)
os.makedirs(SHM + '/site', exist_ok=True)
json.dump(clips, open(SHM + '/clips.json', 'w'))
print('clips', len(clips['decoy']), len(clips['wall']), len(clips['port']), 'gen:', sorted(clips['gen']))
