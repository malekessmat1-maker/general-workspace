#!/usr/bin/env python3
"""v2 timing (beats of Funkorama, 101 BPM). Writes production/cues_v2.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BPM = 101.0; B = 60 / BPM; FPS = 30
GROOVE_AT = 8.892; MUSIC_OFFSET = GROOVE_AT - 8 * B          # first groove downbeat lands on film beat 8
NAMES = ['hook', 'deadair', 'colour', 'captions', 'sound', 'motion']
flashes = [dict(name=n, a=8 + 3 * i + 1.5, b=8 + 3 * i + 3) for i, n in enumerate(NAMES)]          # six items: 1.5 beats of print, 1.5 beats (27 frames) of flash
flashes += [dict(name=n, a=28 + i, b=29 + i) for i, n in enumerate(['strategy', 'posting', 'revisions'])]   # the quick triple
C = dict(BPM=BPM, B=B, FPS=FPS, MUSIC_OFFSET=MUSIC_OFFSET, flashes=flashes,
         header=dict(start=2, logo=3.5, power=4.5, studio=5.25, rule0=5.5, cash1=6, cash2=6.5, order1=7, order2=7.5, rule=7.75),
         triple=[26.67, 27.33, 28], rule2=32, total1=34, total=36, saved=38, first=39, tip=40,
         gag1a=41, gag1=42.25, gag2a=42.5, gag2=43.5, endFeedA=45, endFeedB=46.75, clunk=46.75, tearA=47, tearB=48,
         slap=48, strikeA=50, strikeB=50.5, sendA=51, sendB=52, tick1=53, tick2=54, stamp=56, END=60)
C['D'] = round(C['END'] * B * FPS) / FPS
for f in flashes: f['fa'] = round(f['a'] * B * FPS); f['fb'] = round(f['b'] * B * FPS)
C['cutF'] = round(C['slap'] * B * FPS)
json.dump(C, open(R + '/production/cues_v2.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'], [(f['name'], f['fa'], f['fb']) for f in flashes], 'cut', C['cutF'])
