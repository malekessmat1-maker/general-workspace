#!/usr/bin/env python3
"""Timing for WE HAVE YOUR FOOTAGE: everything in beats of "Spy Glass" (110 BPM). Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BPM = 110.0; B = 60 / BPM; FPS = 30; END = 72
T = dict(lamp=1, we=2, your=3, footage=4, pol0=5.5, take=6.5, safe=7.5,
         demands=10.25, d1=12, d2=14, d3=16, d4=18, d4b=19,
         proof=22.5, s1a=24, s1b=25, s1tape=25.5, s1la=26, s1lb=26.5, cut=27, graded=28,
         s2a=30, s2b=31, s2la=31.5, s2lb=32, captioned=32.5,
         s3a=35.5, s3b=36.5, s3la=37, s3lb=37.25, scored=37.5, tag=38.5,
         want=42, ret=43, blank=44, next=48, cards=[49.5, 50, 50.5, 51, 51.5, 52], police=53, strike=54, friends=55, theyll=56,
         leave=59, url=60, hours=62, unlimited=64, card=65, stamp=66, ps=67)
# camera: [beat_from, beat_to, cx, cy, tilt_deg]
CAM = [[0, 0, 960, 540, -.5], [9.6, 10.25, 2980, 700, .6], [21.4, 22.1, 5000, 540, -.4], [29, 29.7, 6900, 540, .5], [34.6, 35.3, 8800, 540, -.5],
       [41.1, 41.8, 10960, 540, .4], [52.2, 52.9, 10960, 1130, -.3], [58.2, 58.9, 12960, 840, .35]]
C = dict(BPM=BPM, B=B, FPS=FPS, END=END, D=round(END * B * FPS) / FPS, T=T, CAM=CAM,
         clips=dict(imanlux=24, imanraw=25, lukeedit=48, lukeraw=48, robedit=43, robraw=43))
json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'])
