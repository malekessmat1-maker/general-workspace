#!/usr/bin/env python3
"""Timing shared by picture and sound -> production/cues.json"""
import json, os
from config import *
b = BEAT
C = dict(D=D, BAR=BAR, A0=A0, W=W, DOOR=DOOR, TD=TD, TW=TW, TC=TC, BEAT=b,
         A=[TC + 8 * b, TC + 14 * b, TC + 20 * b],                      # wing glides start (to wall 2, wall 3, the reserved wall)
         LIT=TC + 23 * b, TEXT=TC + 25 * b, URL=TC + 28 * b, SMALL=TC + 29 * b)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues.json', 'w'), indent=1); print(C)
