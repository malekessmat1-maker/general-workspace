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
P = {'iman-raw': ('iman-raw', 0.0, 9.6, None)}
# v2: sharp, caption-free windows / regions of POWER's own work for the claim montage: key -> (file, offset s, seconds, crop)
P.update({'iman-edit': ('iman-edit', 3.3, 2.8, None), 'chess': ('chess-3d', 6.2, 4.6, None), 'chess-b': ('chess-3d', 3.6, 2.4, None), 'thumbnail': ('mg-thumbnail-design', 6.6, 4.0, None),
          'luke-edit': ('luke-edit', 0.1, 2.6, 'crop=720:700:0:60'), 'eric': ('eric-edmonds', 1.95, 1.7, 'crop=720:640:0:150'), 'neon': ('podcast-neon', 0.2, 2.0, 'crop=720:560:0:60'),
          'luke-type3': ('luke-type3', 8.0, 1.4, 'crop=720:700:0:60'), 'robert': ('robert-doc', 5.7, 2.6, 'crop=620:720:60:0'), 'luke-raw': ('luke-raw', 2.0, 2.4, 'crop=720:760:0:40')})
# rebuild (container reset): the portfolio clips that are no longer on POWER-LAUNCH-FILM/assets/portfolio are replaced by the closest clip the website still serves
SUB = {'chess': ('level-complex', 7.0, 4.6, None), 'chess-b': ('level-medium', 7.6, 2.4, None), 'thumbnail': ('iman-luxury', 6.0, 4.0, None),
       'eric': ('btb-ep2', 1.0, 1.7, 'crop=500:720:350:0'), 'neon': ('stream-bg', 0.5, 2.0, None), 'luke-type3': ('luke-edit', 6.0, 1.4, 'crop=720:700:0:60'),
       'robert': ('robert-edit', 5.7, 2.6, 'crop=620:720:200:0')}
for k, v in SUB.items():
    if not os.path.isfile(f'{PORT}/{P[k][0]}.mp4'): print(f'  substitute {k}: {P[k][0]} -> {v[0]}'); P[k] = v
for k, (f, ss, du, cr) in P.items():
    n = ex('P_' + k, f'{PORT}/{f}.mp4', 'fps=30' + (',' + cr if cr else ''), ss, du, q=2); clips['port'][k] = dict(key='P_' + k, n=n)
# generated human shots (optional): the held emotional shots of World B
G = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gen.json'))); clips['gen'] = {}
for k, g in G.items():
    f = f'{SHM}/gen/{k}.mp4'
    if k.startswith('_') or not os.path.isfile(f): continue
    n = ex('G_' + k, f, 'fps=30,scale=1920:1080:flags=lanczos', q=3); clips['gen'][k] = dict(key='G_' + k, n=n, **g)
os.makedirs(SHM + '/site', exist_ok=True)
json.dump(clips, open(SHM + '/clips.json', 'w'))
print('clips', len(clips['decoy']), len(clips['wall']), len(clips['port']), 'gen:', sorted(clips['gen']))
