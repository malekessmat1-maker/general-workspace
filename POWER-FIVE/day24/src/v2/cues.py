#!/usr/bin/env python3
"""Measures what the picture needs and writes production/cues.json: subtitle times (never before the spoken onset, measured on the placed voice), hour snaps, real waveform peaks of POWER's clip."""
import json, numpy as np
from config import *; from audiolib import *
def vo_track():
    v = load(VO); x = np.zeros((int(D * SR), 2))
    lv = [20 * np.log10(np.sqrt((cut(v, a, b) ** 2).mean())) for a, b, at, _ in VOSEG]; med = float(np.median(lv))
    for (a, b, at, _), l in zip(VOSEG, lv):             # gentle per-phrase gain only: towards the median level, never more than 4 dB of change
        s = fade(cut(v, a - .04, b + .12), .02, .1) * db(float(np.clip(med - l, -4, 4))); i = int(round((at - .04) * SR)); x[i:i + len(s)] += s
    return x
if __name__ == '__main__':
    vo = vo_track(); m = vo.mean(1); n = int(.005 * SR); e = 20 * np.log10(np.sqrt((m[:len(m) // n * n].reshape(-1, n) ** 2).mean(1)) + 1e-9); caps = []; log = []
    for k, (a, b, at, txt) in enumerate(VOSEG):
        i = int((at - .03) / .005)
        while e[i] < -42: i += 1
        on = i * .005; show = float(np.ceil(on * 30 + .2) / 30); end = at + b - a + .55
        if k + 1 < len(VOSEG): end = min(end, VOSEG[k + 1][2])
        caps.append([round(show, 4), txt, round(end, 3)]); log.append(f'{(show - on) * 1000:+5.0f} ms  onset {on:7.3f}  shown {show:7.3f}  {txt}')
    lc = load(PORTF + '/level-complex-full.mp4', mono=True); pk = np.abs(lc[:int(2.4 * SR)]); k = len(pk) // 280; pk = pk[:k * 280].reshape(280, k).max(1)
    import os
    NFR = {n['name']: len(os.listdir(f'{SHM}/frames/{n["name"]}')) for n in SHOTS}
    C = dict(NFR=NFR, TRACK=json.load(open(R + '/production/track-v2.json')), D=D, BEAT=BEAT, CAPS=caps, HOURS=[[round(t + .25, 3), h] for t, h in HOURS], PK=[round(float(v), 4) for v in pk / pk.max()])
    json.dump(C, open(CUES, 'w')); open(R + '/production/caption-timing-v2.log', 'w').write('\n'.join(log) + '\n'); print('\n'.join(log))
