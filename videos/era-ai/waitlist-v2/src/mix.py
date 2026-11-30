#!/usr/bin/env python3
"""Film F soundtrack -> WORK/F/mix.wav: the VoiceStudio voice forward; the film's CC BY music on a fader (voice >= 11 dB over music while
speaking, plus the film's own music moves from films/F.py music()); effects are recorded sounds from the repo libraries only
(POWER-MEANING/production/sfx-gen, POWER-FIVE/sfx2), trimmed/pitched/filtered, placed by films/F.py sfx(). usage: mix.py F"""
import json, sys, os, numpy as np, soundfile as sf, pyloudnorm as pyln
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
from scipy.ndimage import uniform_filter1d
F = sys.argv[1]; M = film(F); FW = fwork(F); C = json.load(open(f'{FW}/cues.json')); D = C['D']; N = int(D * SR); L = C['L']
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
def S(name, lead=True, thr=-36, dur=None):
    f = f'{SFX1}/{name}.mp3' if os.path.exists(f'{SFX1}/{name}.mp3') else f'{SFX2}/{name}.mp3'; a = load(f)
    if lead: m = np.abs(a).max(1); i = np.argmax(m > db(thr) * m.max()); a = a[max(0, i - int(.003 * SR)):]
    if dur: a = fade(a[:int(dur * SR)], .002, min(.08, dur / 3))
    return a
vo = st(load(f'{FW}/vo/vo_track.wav', mono=True))[:N]; vo = filt(vo, 'high', 80, 2); vo = np.pad(vo, ((0, N - len(vo)), (0, 0)))
mu = load(M.MUSIC); mus = np.zeros((N, 2)); seg = cut(mu, M.START, M.START + D); mus[:len(seg)] = seg
gdb = np.zeros(N); T = lambda t: int(max(0, t) * SR)
lp = np.zeros(N)                                                        # 1 = low-passed music
M.music(gdb, lp, C, T)                                                  # the film's own music moves (builds, drops, cut-outs)
segs = []
for c in C['CAPS']:
    a, b = c['words'][0]['on'] - .08, c['words'][-1]['end'] + .15; segs.append((a, b, c['text']))
    v = rms(vo, a, b); m = rms(mus, a, b); want = v - getattr(M, 'MARGIN', 11.5) - m
    i, j = T(a - .15), T(b + .25); gdb[i:j] = np.minimum(gdb[i:j], want)
gdb[T(D - 1.6):] += np.linspace(0, -30, N - T(D - 1.6))
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.12 * SR)), int(.06 * SR)); mus = mus * db(gdb)[:, None]
w = uniform_filter1d(lp, int(.05 * SR)); mus = mus * (1 - w)[:, None] + filt(mus, 'low', getattr(M, 'LPF', 900), 2) * w[:, None]
Bx = Bus(D); Bx.x += vo + mus
P = lambda name, t, g=0, pan=0, **k: Bx.put(S(name, **k), t, g, pan)
M.sfx(P, S, Bx, C, filt, pitch)
x = Bx.x; n = int(.5 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
x, Lu, TP = master(x); sf.write(f'{FW}/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pyln.Meter(SR).integrated_loudness(Bx.x)
out = [f'{F} mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP (pre-encode)', f'{"phrase":44s} voice  music  margin (dB RMS over the phrase)']; mn = 99
for a, b_, txt in segs: v, m = rms(vo, a, b_), rms(mus, a, b_); mn = min(mn, v - m); out.append(f'{txt[:42]:44s} {v + k:5.1f}  {m + k:5.1f}  {v - m:5.1f}')
out.append(f'smallest voice-over-music margin {mn:.1f} dB'); open(f'{NOTES}/mix-report-{F}.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
