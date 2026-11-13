#!/usr/bin/env python3
"""VO.mp3 + whisper words -> film cue sheet (production/cues.json) and the placed VO stem.
 - phrases are found on the waveform itself (envelope), whisper only names the words
 - pauses longer than 0.45 s are tightened to 0.42 s; three pauses are deliberately set (after "nothing", after "feel?", before "We're POWER")
 - every word gets an acoustic onset on the film timeline and an on-screen time = first frame at or after that onset (never early)"""
import json, math, os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, VO, DECOY, SHM, FPS
SR = 48000
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
a = load(VO); dec = load(DECOY)
W = json.load(open(R + '/production/words.json'))
def phrases(x):
    en = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, 'same')); act = en > en.max() * 10 ** (-38 / 20)
    idx = np.flatnonzero(np.diff(act.astype(int))); cur = 0; out = []
    for e in list(idx) + [len(x)]:
        if act[min(cur + 1, len(x) - 1)]:
            if out and cur / SR - out[-1][1] < 0.12: out[-1][1] = e / SR
            else: out.append([cur / SR, e / SR])
        cur = e
    return en, out
env, ph = phrases(a)
# v3 pickups (same voice): A "Watch. / Same face. / Different words. / And a different story, / every time."  B "You're still here. / That's the hook."
pk = load(R + '/production/vo/pickups.mp3'); penv, pph = phrases(pk); PNW = [1, 2, 2, 4, 2, 3, 3]
assert len(pph) == len(PNW) and len(W['pick']) == sum(PNW), f"pickups: {len(pph)} phrases / {len(W['pick'])} words"
def arms(x, en): m = en > en.max() * 10 ** (-30 / 20); return np.sqrt((x[m] ** 2).mean())
pk = pk * arms(a, env) / arms(pk, penv); penv, _ = phrases(pk)          # level-matched to VO.mp3 on speech-active RMS
NW = [4, 7, 2, 2, 2, 4, 7, 4, 3, 5, 6, 8, 6, 6, 13, 1, 1, 1, 3, 3, 2, 2, 2, 2, 5, 4, 2]
words = W['vo']; ENV = env
assert len(ph) == len(NW), f'{len(ph)} phrases found on the waveform, expected {len(NW)}'
assert len(words) == sum(NW), f'whisper heard {len(words)} words, expected {sum(NW)}'
def onset(t, lo, hi, env=None):
    env = ENV if env is None else env
    """acoustic onset near whisper's time t: quietest point just before, then first sample above -20 dB of the following local peak"""
    i0 = int(max(lo, t - 0.10) * SR); i1 = int(min(hi, t + 0.10) * SR); seg = env[i0:i1]
    if len(seg) < 10: return t
    q = int(np.argmin(seg[:max(1, int(0.12 * SR))])); pk = seg[q:].max(); k = np.nonzero(seg[q:] > pk * 10 ** (-20 / 20))[0]
    return (i0 + q + k[0]) / SR
# deliberate pauses (seconds of silence after phrase n, 1-based); every other pause: min(natural, 0.42)
SET = {6: 0.85, 13: 0.62, 23: 0.95, 10: 0.5, 27: 0.80}
# pauses after the pickup phrases (A1..A5 sit between line 13 and line 14, B1..B2 after the address)
PSET = {'A1': 0.38, 'A2': 0.42, 'A3': 0.48, 'A4': 0.36, 'A5': 1.08, 'B1': 0.46}
T0 = 3.45                                      # film time of the first real word
CUT = 3.00                                     # the decoy stops dead here
DEC0 = 0.30                                    # the announcer starts
P = []; X = {}; t = T0
out = np.zeros(int(80 * SR)); f = int(0.008 * SR)
def place(src, en, s, e, ws, t, tag):
    wl = []
    for j, w in enumerate(ws):
        if j == 0: o = s
        else:
            o = onset(w['s'], s, e, en)
            if o < w['s'] - 0.05: o = w['s']          # the refinement slid back into the previous word: trust whisper
            o = min(max(o, s + 0.08 * j), e - 0.02) + 0.03   # +30 ms: a caption may be late, never early
        if wl and o <= wl[-1]['src'] + 0.03: o = wl[-1]['src'] + 0.05
        ft = t + (o - s)
        wl.append(dict(w=w['w'], src=round(o, 4), on=round(ft, 4), show=round(math.ceil(ft * FPS - 1e-6) / FPS, 4)))
    pre = 0.03; post = 0.10
    seg = src[max(0, int((s - pre) * SR)):int((e + post) * SR)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    k = int((t - pre) * SR); out[k:k + len(seg)] += seg
    return dict(n=tag, s=round(t, 4), e=round(t + e - s, 4), words=wl)
def pick(tag, k, t):
    i0 = sum(PNW[:k]); s, e = pph[k]; X[tag] = place(pk, penv, s, e, W['pick'][i0:i0 + PNW[k]], t, tag); return X[tag]['e']
i = 0
for n, (s, e) in enumerate(ph, 1):
    P.append(place(a, env, s, e, words[i:i + NW[n - 1]], t, n)); i += NW[n - 1]; t = P[-1]['e']
    if n < len(ph): nat = ph[n][0] - e; t += float(SET.get(n, min(nat, 0.42)))
    if n == 13:
        for k in range(5): t = pick(f'A{k + 1}', k, t) + PSET[f'A{k + 1}']
t += SET[27]; t = pick('B1', 5, t) + PSET['B1']; t = pick('B2', 6, t)
D = round(math.ceil((t + 1.2) * FPS) / FPS, 4)
# decoy line: cut dead at CUT (5 ms fade so the stop does not click)
dz = dec[:int((CUT - DEC0) * SR)].copy(); dz[-240:] *= np.linspace(1, 0, 240)
dout = np.zeros(int(D * SR)); dout[int(DEC0 * SR):int(DEC0 * SR) + len(dz)] = dz
os.makedirs(SHM + '/audio', exist_ok=True)
sf.write(SHM + '/audio/vo_placed.wav', out[:int(D * SR)], SR, subtype='PCM_24'); sf.write(SHM + '/audio/decoy_placed.wav', dout, SR, subtype='PCM_24')
C = dict(D=D, FPS=FPS, T0=T0, CUT=CUT, DEC0=DEC0, P=P, X=X, decoy=[dict(w=w['w'], on=round(DEC0 + w['s'], 3)) for w in W['decoy'] if DEC0 + w['s'] < CUT],
         gaps=[round(float(P[k + 1]['s'] - P[k]['e']), 3) for k in range(len(P) - 1)])
json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
print('D', D); print('gaps', C['gaps'])
for p in P: print(p['n'], p['s'], p['e'], ' '.join(f"{w['w']}@{w['on']}" for w in p['words']))
for k, p in X.items(): print(k, p['s'], p['e'], ' '.join(f"{w['w']}@{w['on']}" for w in p['words']))
