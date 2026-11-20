#!/usr/bin/env python3
"""MISSION v2 timing shared by picture and sound -> production/cues2.json (seconds; b = one beat of the track, 108 BPM)."""
import json, os
from config import *
b = BEAT
B = dict(HANDS=5, STREAM=8, JUMP=11, LAND=13.5, ENDED=15, OBJ=17, FAIL=19.5, CALL=22.5, SENT=26, SIX=52, CROWD=54.5, FLIP=57, STATS=62.5, FINAL=70, END=75.5)
C = {k: v * b for k, v in B.items()}
C.update(D=D, b=b, MS=[(28 + 4 * i) * b for i in range(6)])
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(CUES, 'w'), indent=1); print(C)
