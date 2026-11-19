#!/usr/bin/env python3
"""Every on-screen statement vs the spoken word it is keyed to (production/statements.json, dumped by `render.py --dump`): none may appear before its word."""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *
S = json.load(open(CLACKS)); early = 0
for s in sorted(S, key=lambda s: s['t']):
    d = s['t'] - s['spoken']; early += d < -1e-6
    print(f"{s['t']:6.2f}  +{d * 1000:4.0f} ms after \"{s['word']}\" ({s['spoken']:.2f})  {s['s']}")
print(f'{len(S)} statements, {early} early')
