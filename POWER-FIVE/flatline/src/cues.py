#!/usr/bin/env python3
"""Single source of truth for picture and sound: beat list of the attention trace, sweep passes, text events. -> production/cues.json"""
import json, os
from config import R, D
B = []                                                     # heartbeats of the ATTENTION trace: t = R peak, a = amplitude, k = shape, w = width scale
for t in (1.0, 1.8, 2.6): B.append(dict(t=t, a=1.0, k='n', w=1.0))
for t, a, w in ((3.4, .95, 1.0), (4.3, .80, 1.15), (5.4, .62, 1.3), (6.8, .45, 1.5), (8.5, .27, 1.8)): B.append(dict(t=t, a=a, k='n', w=w))
FLAT = 9.5; SHOCK = 15.0; BEAT = 0.5; CLOSE = 27.0
B.append(dict(t=15.0, a=2.5, k='shock', w=1.0))
B.append(dict(t=15.5, a=1.9, k='hook', w=.45)); B.append(dict(t=16.0, a=.75, k='n', w=.7)); B.append(dict(t=16.5, a=.9, k='n', w=.7))
for i in range(4):
    B.append(dict(t=17 + i * .5, a=1.0, k='n', w=.5)); B.append(dict(t=17.25 + i * .5, a=.4, k='tick', w=.4))      # CUTS: tight, on the grid, with off-beat ticks
for i in range(4): B.append(dict(t=19 + i * .5, a=1.2, k='cap', w=.6))                                             # CAPTIONS: steady strong
for i in range(4): B.append(dict(t=21 + i * .5, a=1.15 + .2 * i, k='n', w=.6))                                     # SOUND DESIGN: amplitude grows
for i in range(4): B.append(dict(t=23 + i * .5, a=1.6, k='double', w=.6))                                          # MOTION: double peaks
for t in (25.0, 25.5, 26.5): B.append(dict(t=t, a=2.0, k='story', w=.6))                                           # STORY: biggest, sustained (26.0-26.5 = the P)
PASS = [0.35, 5.15, 9.95, 14.75, 18.75, 22.75, 26.75]      # sweep pass start times (each pass crosses the trace window once)
TREAT = [('HOOK', 15.5), ('CUTS', 17.0), ('CAPTIONS', 19.0), ('SOUND DESIGN', 21.0), ('MOTION', 23.0), ('STORY', 25.0)]
TAGS = [('4K', 3.9), ('NICE COLORS', 5.5), ('COOL TRANSITION', 7.2)]
C = dict(D=D, B=B, PASS=PASS, FLAT=FLAT, SHOCK=SHOCK, BEAT=BEAT, CLOSE=CLOSE, TREAT=TREAT, TAGS=TAGS, P0=26.0, P1=26.5,
         READ=[(0.9, 'STEADY', 'g'), (4.5, 'SLOWING', 'g'), (6.9, 'WEAK', 'a'), (9.5, '- - -', 'r'), (15.0, 'BACK', 'g'), (19.0, 'STRONG', 'g'), (25.0, 'LOCKED IN', 'g')],
         T1=[(0.9, 'HIGH', 'g'), (5.0, 'FADING', 'a'), (9.5, 'GONE', 'r'), (17.0, 'RISING', 'g')],
         T2=[(0.9, 'STILL', 'g'), (6.4, 'MOVING', 'a'), (9.5, 'SCROLLING', 'r'), (20.0, 'STOPPED', 'g')],
         T3=[(0.9, 'WATCHING', 'g'), (7.7, 'LEAVING', 'a'), (9.5, 'LOST', 'r'), (23.0, 'WATCHING', 'g')],
         WARN=7.7, TOS=10.3, CAUSE=11.0, CHARGE=13.0, CLEAR=14.4,
         L1=28.5, L2=30.0, URL=31.0, SMALL=31.5, CBEAT=27.8,
         SEQA=dict(t0=3.0, t1=9.75), SEQB=dict(t0=15.0, t1=27.4))
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
