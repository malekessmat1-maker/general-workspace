#!/usr/bin/env python3
"""ALGO timing shared by picture and sound -> production/cues.json (all times in seconds; b = one beat)."""
import json, os
from config import *
b = BEAT
ints = [3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1] + [.5] * 8          # beats each rejected video gets under the scanner: 24 beats, accelerating
A, t = [], 8 * b
for i in ints: A.append(t); t += i * b
Dn = [i * b for i in ints]
HIT = [a + .6 * d for a, d in zip(A, Dn)]                      # the pneumatic arm lands
C = dict(D=D, b=b, EYE=8 * b, A=A, DN=Dn, HIT=HIT, HERO=32 * b, HOOK=38 * b, CL=[42 * b, 46 * b, 50 * b], TAGS=[39 * b, 42 * b, 44 * b, 46 * b, 48 * b],
         WARN=50 * b, IGN=52 * b, REPLAY=53 * b, PROMO=54 * b, WIDE=58 * b, LOG1=62 * b, LOG2=65 * b, COLL=68 * b, CARD=69 * b, L1=70 * b, L2=72 * b, L3=74 * b, END=80 * b)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(CUES, 'w'), indent=1); print(C)
