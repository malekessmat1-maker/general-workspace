#!/usr/bin/env python3
"""Timing for PICK ONE: everything in beats of "Slam Funk" (John Bartmann, 116 BPM). Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BPM = 116.0; B = 60 / BPM; FPS = 30; END = 74
ROUNDS = [dict(n=1, a=7, c=[8, 10, 12], zero=14, rev=15, raw=16, stamp=17, out=19, edit='B', e='r1e', r='r1r', tall=0),
          dict(n=2, a=19, c=[20, 22, 24], zero=26, rev=27, raw=27.5, stamp=28, out=30, edit='A', e='r2e', r='r2r', tall=0),
          dict(n=3, a=30, c=[31, 33, 35], zero=37, rev=38, raw=38.5, stamp=39, out=41, edit='B', e='r3e', r='r3r', tall=1)]
T = dict(title=0, sub=2, rules=4, pull=41, lines=[42, 45, 49, 52], offer=55, drop=56, back=57, promise=60, card=64, url=65, btn=66, press=69)
C = dict(BPM=BPM, B=B, FPS=FPS, END=END, D=round(END * B * FPS) / FPS, T=T, ROUNDS=ROUNDS,
         clips=dict(r1e=176, r1r=112, r2e=160, r2r=112, r3e=160, r3r=112))
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'])
