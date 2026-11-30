#!/usr/bin/env python3
"""Film F timing -> WORK/F/cues.json. Places the picked VoiceStudio takes on the film's beat grid (films/F.py PLAN), writes the VO track
(WORK/F/vo/vo_track.wav), word-by-word caption times (never before the spoken onset: max(whisper word start, energy onset) + safety,
rounded UP to the next frame), every line's onset/end (the picture cuts on these), a voice envelope and frame counts. usage: cues.py F"""
import json, os, re, sys, subprocess, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from config import *
F = sys.argv[1]; M = film(F); FW = fwork(F); SR = 48000
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
LN = {l[0]: l for l in lines(F)}; TK = json.load(open(f'{FW}/vo/takes.json')); PICK = {**json.load(open(f'{FW}/vo/pick.json')), **getattr(M, 'PICK', {})}
BEAT = 60 / M.BPM; G0 = (M.PHASE - M.START) % BEAT                    # film time of the grid's first beat
def snap(t, sub=getattr(M, 'SNAP', .5)):                              # next grid point (sub-beat) at or after t
    q = BEAT * sub; return G0 + np.ceil((t - G0 - 1e-6) / q) * q
def onset(x, i0, thr_db=-38):
    n = int(.005 * SR); i = max(0, i0)
    while i + n < len(x) and 20 * np.log10(np.sqrt((x[i:i + n] ** 2).mean()) + 1e-12) < thr_db: i += n // 2
    return i / SR
# 1. placement: each line's first speech sample lands on a grid point
place = {}; prev_end = 0.0
for lid, rule, val in M.PLAN:
    tk = PICK[lid]; s0, s1 = TK[tk]['speech']
    if rule == 'at': on = val
    elif rule == 'snapat': on = snap(val)
    else: on = snap(prev_end + val)
    place[lid] = on; prev_end = on + (min(s1, TK[tk]['words'][-1][2] + .6) - s0)
D = round(np.ceil((prev_end + M.TAIL) * FPS) / FPS, 3)
vo = np.zeros(int(D * SR)); caps = []; L = {}; log = []
for lid, *_ in M.PLAN:
    _, lang, voice, speed, text = LN[lid]; tk = PICK[lid]; T = TK[tk]; s0 = T['speech'][0]; at = place[lid] - s0
    x = load(f'{FW}/vo/takes/{tk}'); cut = min(T['speech'][1], T['words'][-1][2] + .6) + .1; x = x[:int(cut * SR)].copy(); f = int(.06 * SR); x[-f:] *= np.linspace(1, 0, f)
    g = 10 ** (getattr(M, 'VOGAIN', {}).get(lid, 0) / 20); i = int(round(at * SR)); seg = x * g
    if i < 0: seg = seg[-i:]; i = 0
    vo[i:i + len(seg)] += seg[:len(vo) - i]
    ws = []
    for w, a, e in T['words']:
        on = max(at + a, onset(vo, int((at + a - .06) * SR)))
        show = float(np.ceil((on + .08) * FPS - 1e-6) / FPS); ws.append(dict(w=w, show=round(show, 4), on=round(on, 4), end=round(at + e, 4)))
        log.append(f'{lid:5s} {w:14s} whisper {at + a:7.3f}  energy-onset {on:7.3f}  shown {show:7.3f}  ({(show - (at + a)) * 1000:+.0f} ms)')
    disp = re.findall(r"\S+", text)                                    # display the script's own words, timed by whisper's
    if len(disp) != len(ws):                                            # counts differ ("Two-oh-seven" vs "207"): map by character position;
        cs = np.cumsum([0] + [len(d_) for d_ in disp])[:-1] / sum(len(d_) for d_ in disp)   # each script word takes the start of the whisper
        cw = np.cumsum([0] + [len(w['w']) for w in ws])[:-1] / sum(len(w['w']) for w in ws)  # word it falls in (never earlier than spoken)
        ws = [dict(ws[int(np.searchsorted(cw, f + 1e-9, 'right') - 1)], w=d_) for d_, f in zip(disp, cs)]
        ws[-1]['end'] = max(ws[-1]['end'], T['words'][-1][2] + at)
    else:
        for d_, w in zip(disp, ws): w['w'] = d_
    for k, dl in getattr(M, 'CAPDELAY', {}).get(lid, {}).items(): ws[k]['show'] = round(float(np.ceil((ws[k]['show'] + dl) * FPS - 1e-6) / FPS), 4)   # where whisper hears a word late
    for k in range(len(ws)): ws[k]['next'] = ws[k + 1]['show'] if k + 1 < len(ws) else ws[k]['end'] + .3
    L[lid] = dict(on=round(place[lid], 4), end=round(ws[-1]['end'], 4), show=ws[0]['show'], text=text, lang=lang)
    caps.append(dict(id=lid, lang=lang, text=text, en=getattr(M, 'EN', {}).get(lid, ''), show=ws[0]['show'], end=round(ws[-1]['end'] + .5, 3), words=ws))
caps.sort(key=lambda c: c['show'])
for a, c in zip(caps, caps[1:]): a['end'] = min(a['end'], c['show'] - .02)
sf.write(f'{FW}/vo/vo_track.wav', vo, SR, subtype='PCM_24')
n = SR // 100; e = np.sqrt((vo[:len(vo) // n * n].reshape(-1, n) ** 2).mean(1)); e = np.clip(e / (np.percentile(e[e > 1e-4], 98) + 1e-9), 0, 1) ** .7
NFR = {c[0]: len(os.listdir(f'{WORK}/frames/{c[0]}')) for c in CLIPS if os.path.isdir(f'{WORK}/frames/{c[0]}')}
json.dump(dict(F=F, D=D, BEAT=BEAT, G0=G0, NFR=NFR, CAPS=caps, L=L, ENVR=100, VOENV=[round(float(v), 3) for v in e]), open(f'{FW}/cues.json', 'w'), ensure_ascii=False)
open(f'{NOTES}/caption-timing-{F}.log', 'w').write('\n'.join(log) + '\n')
print(f'{F}: D={D}s'); [print(f"  {k:5s} on {v['on']:7.3f} end {v['end']:7.3f}  {v['text']}") for k, v in L.items()]
