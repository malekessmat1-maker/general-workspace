#!/usr/bin/env python3
"""MUSEUM v2 timing shared by picture and sound -> production/cues2.json"""
import json, os
from config import *
b = BEAT
C = dict(D=D, P=P, G=G, A0=A0, DOOR=DOOR, TURN=TURN, HOLD=HOLD, TC=TC, TW=TW, BEAT=b,
         A=[TC + 7 * b, TC + 13 * b, TC + 19 * b, TC + 25 * b],      # wing glides start (to wall 2, 3, 4, then past the door to the reserved wall)
         WG=0.5, PASS=1.0, LIT=TC + 28 * b, TICK=TC + 32 * b)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(CUES, 'w'), indent=1); print(C)
