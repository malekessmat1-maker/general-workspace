#!/usr/bin/env python3
"""v4 captions = the v3 caption chunks and safe word times unchanged (never before the spoken word), with the 8 biggest words flagged as
full-screen slams. -> production/v4_captions.json; re-runs the never-early check."""
import json, math, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAP = json.load(open(R + '/production/v3_captions.json')); S = json.load(open(R + '/production/v4_shots.json')); WDS = json.load(open(R + '/production/v3_words.json'))
slam = {i: gi for gi, g in enumerate(S['slams']) for i in g}
for c in CAP:
    for w in c['words']:
        if w['i'] in slam: w['slam'] = slam[w['i']]
json.dump(CAP, open(R + '/production/v4_captions.json', 'w'), indent=0)
early = [w['w'] for c in CAP for w in c['words'] if math.ceil(w['show'] * 30 - 1e-6) / 30 < max(WDS[w['i']]['src'])]
print(f"{len(CAP)} chunks; slams: {[[WDS[i]['w'] for i in g] for g in S['slams']]}; early words: {len(early)}")
