#!/usr/bin/env python3
"""POWER-TRUST soundtrack -> /dev/shm/trust/mix.wav. Voice forward; the score rides under it (per-phrase fader so the voice is always >= 13 dB over it), stops for the held pause and
resolves on the mark. Effects are recorded sounds only, sparse and quiet: room tone, one inhale, one click of the wheel, pen-on-paper ticks where the annotations draw, one low note under the mark."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *; import stems
from scipy.ndimage import uniform_filter1d
N = int(D * SR); tt = np.arange(N) / SR; S = lambda n: load(f'{SFX}/{n}.mp3')
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
vo = filt(stems.vo_track(), 'high', 70, 2)[:N]
clip, cat = stems.clip(); clip = filt(clip, 'high', 90, 2) * db(rms(vo, 3.5, 5.3) - 9 - rms(clip, .1, 1.6)); cb = Bus(D); cb.put(clip, cat); clipx = cb.x
# music, edited to the film
mu = load(MUSIC); mb = Bus(D)
s1 = cut(mu, MUS1, MUS1 + MUS1_OUT[1]); g1 = np.clip((MUS1_OUT[1] - np.arange(len(s1)) / SR) / (MUS1_OUT[1] - MUS1_OUT[0]), 0, 1) ** 2; mb.put(s1 * g1[:, None], 0)
mb.put(fade(cut(mu, MUS2_FILE - .02, MUS2_FILE + (D - MUS2_AT) + .1), .02, .5), MUS2_AT - .02); mus = mb.x
# the fader: open level where nobody speaks; under each phrase, low enough that the voice sits >= 13 dB above the score
OPEN = rms(vo, 3.5, 5.3) - 10.5 - rms(mus, 0.1, 3.0); gdb = np.full(N, OPEN); rows = []
segs = [(at - .05, at + b - a + .1) for a, b, at, _ in VOSEG] + [(cat, cat + 1.7)]
for a, b in segs:
    v = rms(vo + clipx, a, b); m = rms(mus, a, b); gph = min(OPEN + 2, v - 14.5 - m) if a > T['B8'] else min(OPEN - 5, v - 14.5 - m); i, j = int((a - .25) * SR), int((b + .35) * SR); gdb[i:j] = np.minimum(gdb[i:j], gph)
gdb[int(47.7 * SR):] = OPEN + 4                                  # the resolution rings out in the clear
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.5 * SR)), int(.25 * SR)); mus = mus * db(gdb)[:, None]
B = Bus(D); B.x += vo + clipx + mus
# room tone, looped with crossfades, a little more present in the cold open and the held pause
rt = S('room_tone'); n = len(rt); x = int(.25 * SR); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); room = np.zeros((N + n, 2)); i = 0
while i + n < len(room): room[i:i + n] += rt * w[:, None]; i += n - x
rg = -17 + 5 * np.clip(1 - tt / 3.2, 0, 1) + 5 * np.clip(1 - np.abs(tt - 21.2) / .9, 0, 1); B.x += filt(room[:N], 'low', 5000, 2) * db(uniform_filter1d(rg, int(.2 * SR)))[:, None]
br, bat = stems.breath(); B.put(br, bat)
mc = S('mouse_click'); click = filt(fade(mc[int(1.6 * SR):int(1.69 * SR)], .0005, .05), 'low', 4200); B.put(click, F(1280) - .005, -15); B.put(pitch(click, .8), F(1289), -22)
mk = S('marker_strike_write'); pen = lambda a, d: filt(fade(mk[int(a * SR):int((a + d) * SR)], .008, d * .6), 'high', 900)
for t, a, d, gdb_ in [(7.6, 1.2, .16, -27), (12.7, .52, .18, -27), (16.72, 1.42, .2, -29), (20.08, .78, .2, -29), (24.36, 1.2, .3, -27), (43.75, 1.2, .55, -30), (44.5, .52, .4, -32)]: B.put(pen(a, d), t, gdb_)
for k in range(9): B.put(pen([.52, .78, 1.2, 1.42][k % 4] + .01 * k, .07), 38.05 + k * .085, -31 - (k % 3), pan=(-.5, .3, 0, .5, -.2)[k % 5])
B.put(filt(fade(S('impact_deep'), .01, .6), 'low', 130, 2), T['CHORD'] - .01, -9)
x = B.x; n = int(.4 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 2; pre = pyln.Meter(SR).integrated_loudness(x)
x, Lu, TP = master(x); os.makedirs(SHM, exist_ok=True); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pre
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP (master gain {k:+.1f} dB)')
out = [f'{"phrase":44s} voice  music  margin (dB, RMS over the phrase, after the fader)']
for (a, b, at, lines), (s0, s1_) in zip(VOSEG, segs):
    v, m = rms(vo, s0, s1_) + k, rms(mus, s0, s1_) + k; out.append(f'{lines[0][0][:42]:44s} {v:5.1f}  {m:5.1f}  {v - m:5.1f}')
out.append(f'held pause 20.9-21.8 s: mix {rms(x, 20.9, 21.8):.1f} dBFS (room tone only) | cold open 0.2-3.2 s: {rms(x, .2, 3.2):.1f} | clip 21.9-23.5: {rms(x, 21.9, 23.5):.1f} | end 47.5-49.5: {rms(x, 47.5, 49.5):.1f}')
open(R + '/production/mix-report.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
