#!/usr/bin/env python3
"""day24 soundtrack -> /dev/shm/five-day24/mix.wav. The client's voice forward; the score under it on a per-phrase fader (voice >= 12 dB over music while speaking);
effects are recorded sounds only (trimmed, pitched, filtered): soft ticks on the hour snaps, quiet interface sounds."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *; from cues import vo_track
from scipy.ndimage import uniform_filter1d
N = int(D * SR); S = lambda n: load(f'{SFX}/{n}.mp3'); C = json.load(open(CUES))
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
vo = filt(vo_track(), 'high', 70, 2)[:N]
mu = load(MUSIC); mb = Bus(D); mb.put(cut(mu, MUS0, MUS0 + D + .1), 0); mus = mb.x
VL = np.median([rms(vo, at, at + b - a) for a, b, at, _ in VOSEG]); OPEN = VL - 9 - rms(mus, 28.9, 34.4); gdb = np.full(N, OPEN)
segs = [(at - .05, at + b - a + .1) for a, b, at, _ in VOSEG]
for a, b in segs:
    v = rms(vo, a, b); m = rms(mus, a - .3, b + .3); gph = min(OPEN - 1.5, v - 13.5 - m); i, j = int((a - .2) * SR), int((b + .3) * SR); gdb[i:j] = np.minimum(gdb[i:j], gph)
gdb[int(37.9 * SR):] = OPEN + 2
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.4 * SR)), int(.2 * SR)); mus = mus * db(gdb)[:, None]
B = Bus(D); B.x += vo + mus
mc = S('mouse_click'); click = fade(mc[int(1.6 * SR):int(1.72 * SR)], .0005, .06)
tick = lambda p=1.0, lp=5000: filt(pitch(click, p), 'low', lp)
wf = fade(S('whoosh_fast')[:int(.6 * SR)], .01, .3); st = S('stamp'); stamp = filt(fade(st[int(2.15 * SR):int(2.55 * SR)], .002, .25), 'low', 3000); thud = filt(fade(S('impact_punch')[:int(.5 * SR)], .003, .35), 'low', 220)
kt = S('keyboard_typing'); gr = S('glass_ring'); ding = fade(pitch(gr[:int(1.6 * SR)], 1.5), .003, .7)
for t, h in C['HOURS']: B.put(tick(.8, 3800), t - .005, -11); B.put(tick(.5, 1800), t - .005, -13); B.put(tick(1.25, 7000), t + .09, -22)
B.put(filt(wf, 'high', 300), 2.45, -20, -.3); B.put(thud, 3.36, -17); B.put(stamp, 3.82, -19, .2)
B.put(thud, 4.75, -22, -.5); B.put(tick(.45, 1500), 4.98, -9, -.5)                       # laptop shut, lamp off
rng = np.random.default_rng(4)
for t0, t1 in [(6.5, 7.12), (7.4, 8.02), (8.3, 8.92)]:
    t = t0
    while t < t1: B.put(filt(pitch(fade(kt, .002, .05), float(rng.uniform(.85, 1.2))), 'high', 400), t, -27 + float(rng.uniform(-2, 1)), float(rng.uniform(-.2, .5))); t += float(rng.uniform(.3, .42))
B.put(tick(1.1, 6000), 9.12, -12, .2); B.put(tick(.6, 2500), 9.12, -14, .2)
for i in range(5): B.put(tick(1.35 + .05 * i, 7000), 11.52 + .2 + i * .24, -15, -.3 + .15 * i)
B.put(filt(pitch(wf, .7), 'high', 250), 15.4, -22); B.put(tick(1.2), 16.95, -19, .2); B.put(tick(1.3), 17.5, -19, .25)
for i in range(5): B.put(tick([.7, .9, 1.1, .8, 1.0][i], 4000), 18.36 + i * .24, -15, -.5 + .25 * i); B.put(thud, 18.36 + i * .24, -27)
B.put(filt(wf, 'high', 300), 21.1, -20, -.2); B.put(filt(fade(S('whoosh_heavy')[:int(1.1 * SR)], .02, .6), 'high', 150), 22.4, -23)
for i in range(4): B.put(tick(1.2 + .08 * i, 7000), (54 + i) * BEAT, -14, .45)
B.put(thud, 28.8, -15); B.put(filt(wf, 'high', 300), 30.3, -20, .2); B.put(ding, 30.99, -19, -.5); B.put(pitch(ding, 1.335), 31.12, -22, -.5)
B.put(filt(wf, 'high', 300), 33.15, -20, -.3); B.put(thud, 34.08, -17); B.put(stamp, 34.54, -20, .2)
B.put(filt(fade(S('impact_deep'), .01, .8), 'low', 140, 2), 35.03, -13)
x = B.x; n = int(.7 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
x, Lu, TP = master(x); os.makedirs(SHM, exist_ok=True); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pyln.Meter(SR).integrated_loudness(B.x)
out = [f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP', f'{"phrase":42s} voice  music  margin (dB RMS over the phrase, after the fader)']; mn = 99
for (a, b, at, txt), (s0, s1) in zip(VOSEG, segs): v, m = rms(vo, s0, s1), rms(mus, s0, s1); mn = min(mn, v - m); out.append(f'{txt[:40]:42s} {v + k:5.1f}  {m + k:5.1f}  {v - m:5.1f}')
out.append(f'smallest margin {mn:.1f} dB | music alone 37.9-38.6 s: {rms(mus, 37.9, 38.6) + k:.1f} dBFS')
open(R + '/production/mix-report.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
