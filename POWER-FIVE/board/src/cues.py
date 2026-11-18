#!/usr/bin/env python3
"""Timing shared by picture and sound -> production/cues.json (the flap schedule itself is built in film.js from these beats and dumped to clacks.json for the mix)."""
import json, os
from config import *
os.makedirs(R + '/production', exist_ok=True); json.dump(dict(D=D, BEAT=BEAT, PH=PH), open(CUES, 'w')); print(D)
