#!/usr/bin/env python3
"""Timing shared by picture and sound -> production/cues.json"""
import json, os
from config import *
os.makedirs(R + '/production', exist_ok=True)
P1 = [(0.7, '[viewer is listening]'), (2.3, '[viewer is... still listening]'), (4.0, "[viewer wonders what's for dinner]"), (5.7, '[viewer remembers an embarrassing thing from 2016]'), (7.9, '[viewer checks the time]'),
      (9.1, '[thumb begins to itch]'), (10.3, '[thumb moves]'), (11.25, '[viewer has left]'), (12.5, '[silence]'), (13.6, '[a cricket, somewhere]')]
P2 = [(0, '[viewer stops scrolling]'), (3.5, '[viewer leans in]'), (6.5, '[dinner is forgotten]'), (10, '[viewer says "wait, what?" out loud]'), (13, '[viewer rewinds]'), (17, '[viewer sends it to three friends]'), (20.5, '[viewer checks who made this]')]
CUTS = [(0, 'A', 1.0), (3.5, 'C', .875), (6.5, 'B', .85), (10, 'D', .52), (14, 'D', .52), (17, 'E', 1.0), (20.5, 'G', 1.0)]
json.dump(dict(D=D, BEAT=BEAT, PH=PH, T2=T2, TT=TT, TC=TC, SWIPE=10.9, P1=P1, P2=P2, CUTS=CUTS, N={s[0]: int(round(s[3] * 30)) for s in SHOTS}), open(CUES, 'w'), indent=1); print(D)
