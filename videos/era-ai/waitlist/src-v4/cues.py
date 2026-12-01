#!/usr/bin/env python3
"""Measures what the picture needs -> WORK/cues.json: the placed VO track (WORK/vo/vo_track.wav), word-by-word caption times (never before
the spoken onset: max(whisper word start, energy onset), rounded UP to the next frame), story marks taken from spoken words, envelopes for
the waveforms, frame counts."""
import json, os, re, subprocess, numpy as np, soundfile as sf
from config import *
SR = 48000
def load(f, mono=True):
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
    return a
LINES = {l[0]: l for l in json.load(open(SRC + '/vo_lines.json'))}
TK = json.load(open(WORK1 + '/vo/takes.json')); PICK = {**json.load(open(WORK1 + '/vo/pick.json')), **PICK_OVERRIDE}
def env(x, rate):                                   # RMS envelope at `rate` Hz, normalised 0..1 on the 99th percentile
    n = int(SR / rate); e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); return e
def onset(x, i0, thr_db=-38):                       # first sample at/after i0 where the 5 ms energy passes thr
    n = int(.005 * SR); i = max(0, i0)
    while i + n < len(x) and 20 * np.log10(np.sqrt((x[i:i + n] ** 2).mean()) + 1e-12) < thr_db: i += n // 2
    return i / SR
vo = np.zeros(int(D * SR)); caps = []; marks = {}; log = []
for lid, (_, lang, text) in LINES.items():
    tk = PICK[lid]; x = load(f'{WORK1}/vo/takes/{tk}'); s0 = TK[tk]['speech'][0]; at = VOAT[lid] - s0
    cut = min(TK[tk]['speech'][1], TK[tk]['words'][-1][1] + 1.0) + .12; n = int(cut * SR); x = x[:n].copy(); f = int(.08 * SR); x[-f:] *= np.linspace(1, 0, f)   # no tails
    g = 10 ** (VOGAIN.get(lid, 0) / 20); i = int(round(at * SR)); seg = x * g
    if i < 0: seg = seg[-i:]; i = 0
    vo[i:i + len(seg)] += seg[:len(vo) - i]
    words = TK[tk]['words']; ws = []
    for k, (w, a, e) in enumerate(words):
        on = max(at + a, onset(vo, int((at + a - .06) * SR)))       # never before the voice actually starts the word
        show = float(np.ceil((on + CAP_SAFETY) * FPS - 1e-6) / FPS); ws.append(dict(w=w, show=round(show, 4), on=round(on, 4), end=round(at + e, 4)))
        log.append(f'{lid:4s} {w:14s} whisper {at + a:7.3f}  energy-onset {on:7.3f}  shown {show:7.3f}  ({(show - (at + a)) * 1000:+.0f} ms)')
    for k in range(len(ws)): ws[k]['next'] = ws[k + 1]['show'] if k + 1 < len(ws) else ws[k]['end'] + .25
    end = ws[-1]['end'] + .45
    if lang == 'en':
        disp = re.findall(r"\S+", text); 
        if len(disp) == len(ws):
            for d, w in zip(disp, ws): w['w'] = d.upper() if False else d
    caps.append(dict(id=lid, lang=lang, text=text, en=EN.get(lid, ''), show=ws[0]['show'], end=round(end, 3), words=ws))
    for w in ws: marks.setdefault(f'{lid}:{re.sub(r"[^a-z]", "", w["w"].lower())}', w['show'])
# clip caption end at the next line's start
caps.sort(key=lambda c: c['show'])
for a, c in zip(caps, caps[1:]): a['end'] = min(a['end'], c['show'] - .02)
def M(key, dflt): return marks.get(key, dflt)
MARK = dict(never=M('l4:never', B(41)), ar=caps[[c['id'] for c in caps].index('l5a')]['show'], es=caps[[c['id'] for c in caps].index('l5b')]['show'],
            motion=M('l7:motion', B(77)), brand=M('l7:brand', B(79)), format=M('l7:every', B(81)), spots=M('l8:founding', B(91)), join=M('l8:join', B(94)))
os.makedirs(WORK + '/vo', exist_ok=True); sf.write(WORK + '/vo/vo_track.wav', vo, SR, subtype='PCM_24')
ve = env(vo, 100); ve = np.clip(ve / np.percentile(ve[ve > 1e-4], 98), 0, 1) ** .7
ref = load(WORK1 + '/vo/ref.wav'); re_ = env(ref, 200 / (len(ref) / SR)); re_ = np.clip(re_ / re_.max(), 0, 1) ** .7
cl_ = load(f'{WORK1}/vo/takes/{PICK["l3"]}'); ce = env(cl_, 200 / (len(cl_) / SR)); ce = np.clip(ce / ce.max(), 0, 1) ** .7
pod = load(WS + '/POWER-FIVE/explain/production/vo/founder_raw.wav'); pe = env(pod, 400 / (len(pod) / SR)); pe = np.clip(pe / pe.max(), 0, 1) ** .7
NFR = {c[0]: len([x for x in os.listdir(f'{WORK}/frames/{c[0]}') if x.endswith('.jpg')]) for c in CLIPS}
json.dump(dict(D=D, NFR=NFR, CAPS=caps, MARK=MARK, ENVR=100, VOENV=[round(float(v), 3) for v in ve], REFENV=[round(float(v), 3) for v in re_],
               CLONEENV=[round(float(v), 3) for v in ce], PODENV=[round(float(v), 3) for v in pe]), open(CUES, 'w'), ensure_ascii=False)
open(FILM + '/notes/caption-timing-v4.log', 'w').write('\n'.join(log) + '\n')
print('\n'.join(log)); print('MARK', {k: round(v, 3) for k, v in MARK.items()})
for c in caps: print(f"{c['id']:4s} {c['show']:7.3f} -> {c['end']:7.3f}  {c['text']}")
