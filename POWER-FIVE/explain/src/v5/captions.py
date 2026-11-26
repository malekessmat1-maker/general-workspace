#!/usr/bin/env python3
"""v5 captions = the v3 caption chunks and safe word times unchanged (each word shown on the first frame at or after the spoken word,
never before it). 'norm'/'hook'/'big' chunks become the light subtitle line in the bottom letterbox bar; the two 'end' chunks
(powerstudios.online / Send us your footage.) become the end card, at the same times. -> production/v5_captions.json; re-runs the never-early check."""
import json, math, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAP = json.load(open(R + '/production/v3_captions.json')); WDS = json.load(open(R + '/production/v3_words.json'))
for c in CAP: c['where'] = 'card' if c['style'] == 'end' else 'bar'
json.dump(CAP, open(R + '/production/v5_captions.json', 'w'), indent=0)
early = [w['w'] for c in CAP for w in c['words'] if math.ceil(w['show'] * 30 - 1e-6) / 30 < max(WDS[w['i']]['src'])]
print(f"{len(CAP)} chunks ({sum(c['where'] == 'card' for c in CAP)} on the end card); early words: {len(early)}")
