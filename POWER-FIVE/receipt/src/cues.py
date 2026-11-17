#!/usr/bin/env python3
"""Single source of truth for the film's timing (beats of Funkorama, 101 BPM). Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BPM = 101.0; B = 60 / BPM; FPS = 30
GROOVE_AT = 8.892          # track time of the first groove downbeat (measured, beats.py); it lands on film beat 8
MUSIC_OFFSET = GROOVE_AT - 8 * B
S = [8, 12, 16, 20, 23, 26, 29, 31, 33]; SLOT = [4, 4, 4, 3, 3, 3, 2, 2, 2]; FL = [1, 1, 1, 1, 1, 1, .75, .75, .75]
NAMES = ['hook', 'deadair', 'colour', 'captions', 'sound', 'motion', 'strategy', 'posting', 'revisions']
flashes = [dict(name=n, a=s + sl - fl, b=s + sl) for n, s, sl, fl in zip(NAMES, S, SLOT, FL)]
C = dict(BPM=BPM, B=B, FPS=FPS, MUSIC_OFFSET=MUSIC_OFFSET, flashes=flashes,
         header=dict(start=0.5, logo=3.0, power=4.5, studio=5.5, order1=6.25, order2=7.0, rule=7.5),
         rule2=36, total=39.5, totalHold=40.5, small1=42, small2=43.5, endFeedA=44.5, endFeedB=46.5,
         tear=47, liftEnd=49, strikeA=49.5, strikeB=50, sendA=50.5, sendB=51.25, stamp=52, END=56)
C['D'] = round(C['END'] * B * FPS) / FPS
for f in flashes: f['fa'] = round(f['a'] * B * FPS); f['fb'] = round(f['b'] * B * FPS)
json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'], 'offset', MUSIC_OFFSET, [(f['name'], f['fa'], f['fb']) for f in flashes])
