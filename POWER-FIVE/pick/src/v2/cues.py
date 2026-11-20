#!/usr/bin/env python3
"""Timing for PICK ONE v2 (real footage around the game): everything in beats of "Slam Funk" (John Bartmann, 116 BPM). Writes production/cues2.json for film.js, prep.py and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BPM = 116.0; B = 60 / BPM; FPS = 30; END = 74.5
# each round: a = panels in and the count starts; zero; rev; then a real viewer (react), then the real thumb (hover) before the next round
ROUNDS = [dict(n=1, a=7, c=[7, 9, 11], zero=13, rev=14, raw=14.5, stamp=15, out=17, react=[17, 19], hover=[19, 20], edit='A', e='r1e', r='r1r', tall=0, view='a'),
          dict(n=2, a=20, c=[20, 22, 24], zero=26, rev=27, raw=27.5, stamp=28, out=30, react=[30, 31], hover=[31, 32], edit='B', e='r2e', r='r2r', tall=0, view='b'),
          dict(n=3, a=32, c=[32, 34, 36], zero=38, rev=39, raw=39.5, stamp=40, out=42, react=[42, 43], hover=None, edit='A', e='r3e', r='r3r', tall=1, view='c')]
T = dict(title=0, sub=2, rules=4, pull=43, lines=[44, 47, 51, 54], offer=57, drop=58, back=59, promise=62, card=66, url=67, btn=67, press=69)
C = dict(BPM=BPM, B=B, FPS=FPS, END=END, D=round(END * B * FPS) / FPS, T=T, ROUNDS=ROUNDS, clips=dict(r1e=107, r1r=107, r2e=126, r2r=126, r3e=123, r3r=123))
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues2.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'])
