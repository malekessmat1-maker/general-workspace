#!/usr/bin/env python3
"""BLUEPRINT timing shared by picture and sound -> production/cues.json (seconds; b = one beat)."""
import json, os
from config import *
b = BEAT
C = dict(D=D, b=b, PARTS=[(8 + 4 * i) * b for i in range(6)], OVER=32 * b, COLL=33 * b, CLUNK=35 * b, FIG3=36 * b, CL=[36 * b, 38.5 * b, 41.5 * b, 44.6 * b], THUMB=39 * b, STOP=42 * b, SIGHT=43 * b,
         STAMP=46 * b, STATUS=48.8 * b, PLATE=51.6 * b, FILL=55 * b, L1=55 * b, L2=57 * b, L3=59 * b, END=63 * b)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(CUES, 'w'), indent=1); print(C)
