#!/usr/bin/env python3
"""sunday soundtrack -> /dev/shm/five-sunday/mix.wav. The client's voice forward; the guitar is warm and full for the good Sunday, drains to a thin, band-limited, quiet version of itself while the
timeline takes the day over, and blooms back on "take your Sunday back". Effects: recorded sounds only, soft and few."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *; from cues import vo_track
from scipy.ndimage import uniform_filter1d
N = int(D * SR); tt = np.arange(N) / SR; S = lambda n: load(f'{SFX}/{n}.mp3'); C = json.load(open(CUES))
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
vo = filt(vo_track(), 'high', 70, 2)[:N]
mu = load(MUSIC); full = cut(mu, MUS0, MUS0 + D)[:N]; thin = filt(filt(full, 'high', 750, 2), 'low', 2400, 2) * db(4)
ramp = lambda t0, t1: np.clip((tt - t0) / (t1 - t0), 0, 1)
cold = ramp(6.3, 11.6) * (1 - ramp(27.2, 28.0)); mus = full * (1 - cold)[:, None] + thin * cold[:, None]
VL = np.median([rms(vo, at, at + b - a) for a, b, at, _ in VOSEG]); OPEN = VL - 8 - rms(full, 0, 6); gdb = np.full(N, OPEN)
segs = [(at - .05, at + b - a + .1) for a, b, at, _ in VOSEG]
for a, b in segs:
    v = rms(vo, a, b); m = rms(mus, a - .3, b + .3); gph = min(OPEN - 1, v - 13 - m); i, j = int((a - .2) * SR), int((b + .3) * SR); gdb[i:j] = np.minimum(gdb[i:j], gph)
gdb[int(28.3 * SR):int(31.8 * SR)] = OPEN + 2.5; gdb[int(34.7 * SR):] = OPEN + 2
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.4 * SR)), int(.2 * SR)); mus = mus * db(gdb)[:, None]
B = Bus(D); B.x += vo + mus
mc = S('mouse_click'); click = fade(mc[int(1.6 * SR):int(1.72 * SR)], .0005, .06); tick = lambda p=1.0, lp=5000: filt(pitch(click, p), 'low', lp)
wf = fade(S('whoosh_fast')[:int(.6 * SR)], .01, .3); st = S('stamp'); stamp = filt(fade(st[int(2.15 * SR):int(2.55 * SR)], .002, .25), 'low', 2500)
kt = S('keyboard_typing'); gr = S('glass_ring'); ding = lambda p: fade(pitch(gr[:int(1.6 * SR)], p), .003, .7)
for i in range(5): B.put(tick(.9 + .08 * i, 3000), .37 + i * .9, -22, -.6 + .3 * i)                       # the day draws on
for i in range(5): B.put(tick(.5, 1600), 6.4 + (62 + i * 364 - 30) / 1870 * 5.2 + .3, -17, -.6 + .3 * i)    # each one goes cold
rng = np.random.default_rng(7)
for t0, t1, gg in [(7.0, 12.3, -29), (19.2, 20.4, -27)]:
    t = t0
    while t < t1: B.put(filt(pitch(fade(kt, .002, .05), float(rng.uniform(.85, 1.2))), 'high', 400), t, gg + float(rng.uniform(-2, 1)), float(rng.uniform(-.4, .4))); t += float(rng.uniform(.3, .5))
B.put(tick(1.4, 7000), 8.76, -18, .1); B.put(filt(pitch(wf, .6), 'high', 200), 12.55, -22); B.put(tick(1.2, 6000), 14.0, -16, .5)
for k in range(1, 5): B.put(tick(.7 - .04 * k, 2200), 16.25 + k * .3, -17, -.3)
rt = S('room_tone'); B.put(fade(rt[:int(8 * SR)], 1.0, 1.0), 19.0, -30)
for k, p in enumerate([1.0, 1.26, 1.5]): B.put(ding(p), 22.0 + k * .5, -27, -.5)
B.put(filt(wf, 'high', 300), 25.2, -21, .3); B.put(stamp, 26.03, -20, .5); B.put(ding(1.5), 26.1, -24, .5)
wh = S('whoosh_heavy'); rise = fade(wh[:int(1.2 * SR)][::-1].copy(), .5, .05); B.put(filt(rise, 'high', 200), 26.85, -22)
B.put(ding(2.0), 29.45, -23, .6); B.put(filt(fade(S('impact_deep'), .01, .8), 'low', 130, 2), 32.0, -15)
x = B.x; n = int(.8 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
pre = pyln.Meter(SR).integrated_loudness(x); x, Lu, TP = master(x); os.makedirs(SHM, exist_ok=True); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pre
out = [f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP', f'{"phrase":46s} voice  music  margin (dB RMS over the phrase, after the fader)']; mn = 99
for (a, b, at, txt), (s0, s1) in zip(VOSEG, segs): v, m = rms(vo, s0, s1), rms(mus, s0, s1); mn = min(mn, v - m); out.append(f'{txt[:44]:46s} {v + k:5.1f}  {m + k:5.1f}  {v - m:5.1f}')
out.append(f'smallest margin {mn:.1f} dB | music: warm 3-5.5 s {rms(mus, 3, 5.5) + k:.1f}, drained 17.8-18.9 s {rms(mus, 17.8, 18.9) + k:.1f}, bloom 28.4-31.6 s {rms(mus, 28.4, 31.6) + k:.1f} dBFS')
open(R + '/production/mix-report.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
