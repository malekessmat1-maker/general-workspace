#!/usr/bin/env python3
"""Independent caption-sync check: whisper (base.en) word starts on the voice stem as placed in the final mix vs. the first frame each caption word is visible."""
import difflib, json, math, re, sys
R = '/home/user/general-workspace/POWER-FIVE/explain'; CAP = json.load(open(R + '/production/v3_captions.json')); W = json.load(open(sys.argv[1]))
norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
cw = [w for c in CAP for w in c['words']]; a = [norm(w['w']) for w in cw]; b = [norm(x['w']) for x in W]; m = {}
for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
    for k in range(blk.size): m[blk.a + k] = W[blk.b + k]
lags = []; early = []
for i, w in enumerate(cw):
    if i not in m: continue
    vis = math.ceil(w['show'] * 30 - 1e-6) / 30; lag = vis - m[i]['s']; lags.append(lag)
    if lag < 0: early.append((w['w'], round(lag * 1000)))
lags.sort(); print(f'{len(lags)} of {len(cw)} caption words matched; early: {len(early)} {early}; lag min {lags[0]*1000:.0f} ms, median {lags[len(lags)//2]*1000:.0f} ms, max {lags[-1]*1000:.0f} ms')
