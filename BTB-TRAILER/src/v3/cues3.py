#!/usr/bin/env python3
"""edit2.py -> production/v2/cues.json: v2 timeline (frame-snapped), picture windows, cards, lesson cards, flashes, montage cuts."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
fr = lambda t: round(round(t * FPS) / FPS, 4)
BEAT = 0.5                                             # 120 BPM
def snap(t, anchor, step=BEAT / 2): return fr(anchor + math.ceil((t - anchor) / step - 1e-6) * step)
C = {'clips': {}, 'order': [], 'cards': [], 'lessons': [], 'flashes': []}
def clip(n, t):
    c = CLIPS[n]; d = round(c['out'] - c['in'], 3); t = fr(t)
    C['clips'][n] = dict(c, t=t, d=d, end=round(t + d, 3)); C['order'].append(n); return t + d
# 1. cold open in the dark
C['open'] = [0.55, 2.55]; e = clip('risk', 4.10); C['black1'] = fr(e + 0.06)
# 2. the syllabus
C['syl'] = fr(e + 0.55); e = clip('study', C['syl'] + 0.12)
C['exam'] = fr(e + 0.10); e = clip('many', C['exam'] + 0.10); C['exam_end'] = fr(e + 0.65)
# 3. trailer cards
t = C['exam_end']; C['g_cards'] = t
for i in range(3): C['cards'].append(dict(t=t, d=0.75, text=CARDS[i])); t = fr(t + 0.75)
C['why_pic'] = t; e = clip('why', t + 0.04); t = snap(e + 0.04, C['g_cards']); C['cards'].append(dict(t=t, d=1.25, text=CARDS[3])); t = fr(t + 1.25)
# 4. lessons (card -> line -> two micro-flashes), anchored to the ostinato grid
C['g_less'] = t; fi = 0
for n, cd in (('biz', 1.0), ('boot', 0.75), ('inv', 0.75)):
    C['lessons'].append(dict(t=t, d=cd, clip=n, num=LESSONS[n][0], title=LESSONS[n][1])); e = clip(n, t + cd)
    f0 = fr(e + 0.10); nt = snap(f0 + 0.26, C['g_less']); C['clips'][n]['pic_end'] = f0
    k = [FLASH[fi % len(FLASH)][0], FLASH[(fi + 1) % len(FLASH)][0]]; fi += 2; h = fr((nt - f0) / 2)
    C['flashes'] += [dict(t=f0, d=h, name=k[0]), dict(t=fr(f0 + h), d=fr(nt - f0 - h), name=k[1])]; t = nt
# 5. the drop
C['lessons'].append(dict(t=t, d=1.0, clip='job', num='04', title=LESSONS['job'][1])); C['drop'] = fr(t + 1.0)
e = clip('job', C['drop'] + 0.45); e = clip('heart', e + 0.75); C['note'] = fr(e + 0.25); e = clip('gave', e + 1.25)
# 6. montage + title
C['slam'] = fr(e + 0.12); e = clip('notjust', C['slam'] + 0.10)
C['title'] = snap(e + 0.15, C['slam'], BEAT); e = clip('welcome', C['title'] + 0.55); C['title_end'] = fr(max(e + 0.75, C['title'] + 3.0))
# 7. button + end card
t = C['title_end']; C['lessons'].append(dict(t=t, d=0.7, clip='start', num='05', title=LESSONS['start'][1])); e = clip('start', t + 0.7)
C['end'] = fr(e + 0.22); e = clip('student', C['end'] + 0.26)
C['logoA'] = fr(e + 0.22); C['sub'] = fr(C['logoA'] + 0.95); C['click'] = fr(C['sub'] + 1.0); C['lock'] = fr(C['click'] + 0.95)
C['glass'] = dict(GLASS); C['D'] = fr(C['lock'] + GLASS['set1'] + HOLD)
# picture windows
K = C['clips']
K['risk'].update(pic_t=K['risk']['t'], pic_end=C['black1']); K['study'].update(pic_t=C['syl'], pic_end=C['exam'] + 0.02)
K['many'].update(pic_t=C['exam'], pic_end=C['exam_end']); K['why'].update(pic_t=C['why_pic'], pic_end=C['cards'][3]['t'])
for n in ('biz', 'boot', 'inv'): K[n]['pic_t'] = K[n]['t']
K['job'].update(pic_t=C['drop'], pic_end=K['heart']['t'] - 0.30); K['heart'].update(pic_t=K['heart']['t'] - 0.30, pic_end=K['gave']['t'] - 0.45)
K['gave'].update(pic_t=K['gave']['t'] - 0.45, pic_end=C['slam']); K['start'].update(pic_t=K['start']['t'], pic_end=C['end']); K['student'].update(pic_t=C['end'], pic_end=C['logoA'])
for n in K:
    c = K[n]
    if 'pic_t' in c: c['pic_in'] = round(c['in'] - (c['t'] - c['pic_t']), 3); c['pic_d'] = round(c['pic_end'] - c['pic_t'], 3)
# montage: a cut on every beat under "Not just the success stories..."
C['montage'] = []; t = C['slam']; i = 0; names = ['f3', 'f1', 'SLOT', 'f5', 'f2', 'f7', 'f6', 'f4', 'f3', 'f8', 'SLOT', 'f1', 'f5', 'f2', 'f7', 'f6', 'f4', 'f8']
while t < C['title'] - 0.01:
    d = min(BEAT, C['title'] - t); C['montage'].append(dict(t=fr(t), d=fr(d), name=names[i % len(names)], off=round(0.12 + 0.3 * (i // 8), 2))); t += BEAT; i += 1
json.dump(C, open(os.path.join(PROD, 'cues.json'), 'w'), indent=1)
for n in C['order']: print(f"{K[n]['t']:6.2f}-{K[n]['end']:6.2f} {n}")
print({k: C[k] for k in ('title_end', 'end', 'logoA', 'sub', 'click', 'lock', 'D')}); print('cards', [(c['t'], c['text']) for c in C['cards']]); print('lessons', [(l['t'], l['num']) for l in C['lessons']])
