#!/usr/bin/env python3
"""Film times of every spoken word (voice-over phrases re-timed onto the music grid) -> production/cues.json"""
import json
from config import *
W = json.load(open(WORDS)); out = []; segs = []
for name, i0, i1, ia, ta in PHRASES:
    off = ta - W[ia]['on']
    a = 0.0 if i0 == 0 else max((W[i0 - 1]['e'] + W[i0]['on']) / 2, W[i0]['on'] - 0.15)          # cut in the silence before the phrase
    b = 32.2 if i1 >= len(W) else min((W[i1 - 1]['e'] + W[i1]['on']) / 2, W[i1 - 1]['e'] + 0.35)
    segs.append({'name': name, 'a': round(a, 3), 'b': round(b, 3), 'off': round(off, 3)})
    for k in range(i0, i1): out.append({'w': W[k]['w'], 't': round(W[k]['on'] + off, 3), 'e': round(W[k]['e'] + off, 3), 'p': name})
for i in range(1, len(out)): assert out[i]['t'] >= out[i - 1]['t'] - 0.25, out[i]            # phrases never overlap in speech (their faded silent edges may)
json.dump({'D': D, 'T_BLACK': T_BLACK, 'T_WIPE': T_WIPE, 'T_END': T_END, 'words': out, 'segs': segs}, open(CUES, 'w'), indent=0)
if __name__ == '__main__':
    for i, w in enumerate(out): print(i, w['p'], w['w'], w['t'], w['e'])
