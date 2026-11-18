#!/usr/bin/env python3
"""FLATLINE v2: single source of truth for picture and sound -> production/cues2.json"""
import json, os
from config import R, D, CUES
B = []                                                     # heartbeats of the ATTENTION trace: t = R peak, a = amplitude, k = shape, w = width scale
for t in (0.6, 1.4, 2.2, 3.0): B.append(dict(t=t, a=1.0, k='n', w=1.0))
for t, a, w in ((3.85, .92, 1.05), (4.8, .78, 1.2), (5.9, .6, 1.35), (7.2, .42, 1.55), (8.6, .25, 1.8)): B.append(dict(t=t, a=a, k='n', w=w))
FLAT = 9.5; SHOCK = 15.0; CLOSE = 27.0
B.append(dict(t=15.0, a=2.5, k='shock', w=1.0))
B.append(dict(t=15.5, a=2.4, k='hook', w=.4)); B.append(dict(t=16.0, a=.7, k='n', w=.7)); B.append(dict(t=16.5, a=.8, k='n', w=.7))   # HOOK: one razor spike
for i in range(8): B.append(dict(t=17 + i * .25, a=1.05 if i % 2 == 0 else .8, k='cut', w=1))                                     # CUTS: sawtooth, double time
for i in range(4): B.append(dict(t=19 + i * .5, a=1.15, k='cap', w=1))                                                           # CAPTIONS: flat-topped blocks
for i in range(4): B.append(dict(t=21 + i * .5, a=.75 + .3 * i, k='sd', w=1))                                                    # SOUND DESIGN: swelling wave packets
for i in range(4): B.append(dict(t=23 + i * .5, a=1.55, k='double', w=.6))                                                       # MOTION: double peaks
for i in range(4): B.append(dict(t=25 + i * .5, a=1.3 + .27 * i, k='story', w=.6))                                               # STORY: sustained, rising like an arc
PASS = [-0.15, 4.65, 9.95, 14.75, 18.75, 22.75]            # sweep pass start times
TREAT = [('HOOK', 15.5), ('CUTS', 17.0), ('CAPTIONS', 19.0), ('SOUND DESIGN', 21.0), ('MOTION', 23.0), ('STORY', 25.0)]
TAGS = [('4K', 4.4), ('NICE COLORS', 5.6), ('COOL TRANSITION', 6.6), ('DRONE SHOT', 7.4), ('TRENDING AUDIO', 8.0)]      # empty calories, arriving faster while the line dies
C = dict(D=D, B=B, PASS=PASS, FLAT=FLAT, SHOCK=SHOCK, BEAT=.5, CLOSE=CLOSE, TREAT=TREAT, TAGS=TAGS,
         READ=[(0, 'STEADY', 'g'), (4.9, 'SLOWING', 'g'), (7.2, 'WEAK', 'a'), (9.5, '- - -', 'r'), (15.0, 'BACK', 'g'), (19.0, 'STRONG', 'g'), (25.0, 'LOCKED IN', 'g')],
         T1=[(0, 'HIGH', 'g'), (5.2, 'FADING', 'a'), (9.5, 'GONE', 'r'), (17.0, 'RISING', 'g')],
         T2=[(0, 'STILL', 'g'), (6.9, 'MOVING', 'a'), (9.5, 'SWIPED', 'r'), (20.0, 'STOPPED', 'g')],
         T3=[(0, 'WATCHING', 'g'), (8.3, 'LEAVING', 'a'), (9.5, 'LOST', 'r'), (23.0, 'WATCHING', 'g')],
         WARN=8.3, TOS=10.5, CAUSE=11.0, CHARGE=13.2, CLEAR=14.4,
         INS0=9.5, INS1=10.5,                              # phone insert (the swipe)
         P0=27.25, P1=27.75, LOGO=28.5, L1=29.0, L2=30.0, CARD=31.5, CH=31.5, C1=32.0, C2=32.75, CURL=33.5, CSM=34.0, MEND=35.5)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(CUES, 'w'), indent=1)
