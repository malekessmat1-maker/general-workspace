#!/usr/bin/env python3
"""MISSION timing shared by picture and sound -> production/cues.json (seconds; b = one beat of the track, 108 BPM)."""
import json, os
from config import *
b = BEAT
B = dict(BIG=3.5, STREAM=6.5, JUMP=9.5, ENDED=12, OBJ=14, FAIL=16.5, CALL=19.5, SIX=48, FLIP=52.5, STATS=58, FINAL=65, END=71)
C = {k: v * b for k, v in B.items()}
C.update(D=D, b=b, MS=[(24 + 4 * i) * b for i in range(6)])
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(CUES, 'w'), indent=1); print(C)
