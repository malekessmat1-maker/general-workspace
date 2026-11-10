#!/usr/bin/env python3
"""edit.py -> production/cues.json: trailer timeline (frame-snapped), per-clip picture windows, caption words with trailer times."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
fr = lambda t: round(round(t * FPS) / FPS, 4)
W = json.load(open(os.path.join(R, 'production/words.json')))          # medium.en word timings in source seconds
C = {'clips': {}, 'order': []}; t = 0.0
for name, gap in ORDER:
    t = fr(t + gap)
    if name == 'sting': C['sting'] = t; continue
    c = CLIPS[name]; d = c['out'] - c['in']
    C['clips'][name] = dict(c, t=t, d=round(d, 3), end=round(t + d, 3)); C['order'].append(name); t = t + d
C['endcard'] = C['clips']['welcome']['t']; C['D'] = fr(t + END_HOLD)
names = C['order']
for i, n in enumerate(names):          # picture runs from this clip's start to the next picture cut
    nxt = C['clips'][names[i + 1]]['t'] if i + 1 < len(names) else C['D']
    if n == 'ask': nxt = C['sting'] + 0.25
    if n == 'student': nxt = C['endcard'] + 0.1
    c = C['clips'][n]; c['pic_t'] = 0.0 if i == 0 else c['t']; c['pic_in'] = round(c['in'] - (c['t'] - c['pic_t']), 3)
    c['pic_d'] = round(min(nxt - c['pic_t'], c['d'] + 0.9 + c['t'] - c['pic_t']), 3)
# captions
for n in names:
    c = C['clips'][n]; txt = TEXT[n]; c['cap'] = []
    if not txt: continue
    src = [w for w in W[n] if w['s'] < c['out'] - 0.05]
    toks = []; hl = False
    for pi, phrase in enumerate(txt.split('/')):
        for tok in phrase.split():
            st = tok.startswith('*'); hl = hl or st; en = tok.endswith('*'); toks.append(dict(w=tok.strip('*'), p=pi, h=hl)); hl = hl and not en
    src = src[-len(toks):]
    if len(src) != len(toks) or src[0]['e'] < c['in']: print(f'!! {n}: {len(toks)} caption words vs {len(src)} timed words:', ' '.join(w['w'] for w in src)); src = None
    for k, tk in enumerate(toks):
        s = (src[k]['s'] - c['in']) if src else k * c['d'] / len(toks)
        tk['t'] = round(c['t'] + max(0.0, s), 3); c['cap'].append(tk)
json.dump(C, open(os.path.join(R, 'production/cues.json'), 'w'), indent=1)
for n in names: print(f"{C['clips'][n]['t']:6.2f}-{C['clips'][n]['end']:6.2f} {n:8s} pic {C['clips'][n]['pic_d']:.2f}")
print('sting', C['sting'], 'endcard', C['endcard'], 'D', C['D'])
