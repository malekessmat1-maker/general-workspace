#!/usr/bin/env python3
"""VO.mp3 + whisper words -> film cue sheet (production/cues.json) and the placed VO stem (/dev/shm/six/audio/vo_placed.wav).
 - the 24 phrases are found on the waveform (envelope, -40 dB, gaps > 0.15 s); whisper only names the words
 - the words are never changed; only the silences between phrases are lengthened, so each stage has room to breathe
 - each word gets an on-screen time = first frame at or after max(acoustic onset, whisper start) + 30 ms (never early)"""
import json, math, os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, VO, SHM, FPS
SR = 48000
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', VO, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
en = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')); db = 20 * np.log10(en / en.max() + 1e-9); act = db > -40
idx = np.flatnonzero(np.diff(act.astype(int))); segs = []; cur = None
for i in idx:
    if act[i + 1]: cur = i
    elif cur is not None: segs.append([cur / SR, i / SR]); cur = None
ph = []
for s in segs:
    if ph and s[0] - ph[-1][1] < 0.15: ph[-1][1] = s[1]
    else: ph.append(s)
NW = [9, 3, 4, 2, 2, 2, 3, 5, 5, 3, 1, 1, 1, 3, 5, 4, 1, 1, 2, 2, 5, 2, 4, 3]
W = json.load(open(R + '/production/words.json'))['vo']
assert len(ph) == len(NW), f'{len(ph)} phrases on the waveform, expected {len(NW)}'
assert len(W) == sum(NW), f'whisper heard {len(W)} words, expected {sum(NW)}'
# silence before phrase n (1-based); others keep their natural gap
# v2: a 6.2 s cold open (no voice) before the first word; each stage transition gets ~1.5 s so the camera can fly (0.95 s) and the
# struggle line can be read before the stage's phrase. The silence before "We're POWER" is solved below so that the score's final chord
# (bar-aligned, 7 bars after the beat entry on "Then it moves") lands on "POWER".
CO = 6.2
GAP = {1: CO, 2: 0.55, 3: 1.5, 4: 0.5, 5: 0.55, 6: 0.5, 7: 1.5, 9: 1.5, 10: 1.5, 11: 0.42, 12: 0.45, 13: 0.45, 14: 1.4, 16: 1.4, 17: 0.4, 18: 0.4,
       19: 0.75, 21: 0.45, 22: 1.4, 23: 0.5, 24: 0.55}
BAR = 60 / 90 * 4
HOLD = 6.4                                             # website tease + closing card after the last word
def onset_after(t0, t1):
    i0, i1 = int(t0 * SR), int(t1 * SR); k = np.flatnonzero(db[i0:i1] > -32)
    return (i0 + k[0]) / SR if len(k) else t0
def layout():
  global out, P, t
  out = np.zeros(int(80 * SR)); P = []; t = 0.0; i = 0
  for n, (s, e) in enumerate(ph, 1):
      t += GAP.get(n, ph[n - 1][0] - ph[n - 2][1] if n > 1 else 0.5)
      ws = W[i:i + NW[n - 1]]; i += NW[n - 1]; wl = []
      for j, w in enumerate(ws):
          if j == 0: o = s
          else: o = max(w['s'], onset_after(max(s, w['s'] - 0.12), min(e, w['s'] + 0.25)))
          o = min(o, e - 0.05) + 0.03
          if wl and o <= wl[-1]['src'] + 0.04: o = wl[-1]['src'] + 0.06
          ft = t + (o - s); wl.append(dict(w=w['w'], src=round(o, 4), on=round(ft, 4), show=round(math.ceil(ft * FPS - 1e-6) / FPS, 4)))
      pre, post = 0.04, 0.12
      seg = a[max(0, int((s - pre) * SR)):int((e + post) * SR)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
      k = int((t - pre) * SR); out[k:k + len(seg)] += seg
      P.append(dict(n=n, s=round(t, 4), e=round(t + e - s, 4), words=wl)); t += e - s
f = int(0.006 * SR)
layout()
for it in range(3):                                    # solve: POWER onset - "Then it moves" onset = 7 bars
    d = P[21]['words'][1]['on'] - P[9]['s'] - 7 * BAR; GAP[22] -= d; layout()
print('gap before We\'re POWER:', round(GAP[22], 3))
D = round(math.ceil((t + HOLD) * FPS) / FPS, 4)
os.makedirs(SHM + '/audio', exist_ok=True)
sf.write(SHM + '/audio/vo_placed.wav', out[:int(D * SR)], SR, subtype='PCM_24')
G0 = round(P[21]['words'][1]['on'] - 0.9, 4)          # the liquid-glass mark finishes forming on the spoken 'POWER'
json.dump(dict(D=D, FPS=FPS, P=P, G0=G0, LOGO=round(G0 - 0.05, 4), CO=CO, VE=P[-1]['e'], BAR=BAR), open(R + '/production/cues.json', 'w'), indent=1)
print('D', D)
for p in P: print(p['n'], p['s'], p['e'], ' '.join(f"{w['w']}@{w['on']}" for w in p['words']))
