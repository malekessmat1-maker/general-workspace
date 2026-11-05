#!/usr/bin/env python3
"""Mix: original score (assets/audio/music.wav) + client-pack SFX stem (assets/audio/sfx_stem.wav)
-> assets/audio/power-reel-mix.wav mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled peak).
Music is gently ducked (-2.5 dB, 15 ms attack / 180 ms release) under each SFX so effects read."""
import json, os
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from scipy.signal import resample_poly

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SR = 48000
N = 45 * SR
music, sr1 = sf.read(os.path.join(R, 'assets/audio/music.wav'), always_2d=True)
sfx, sr2 = sf.read(os.path.join(R, 'assets/audio/sfx_stem.wav'), always_2d=True)
assert sr1 == SR and sr2 == SR
def fit(x):
    y = np.zeros((N, 2)); n = min(N, len(x)); y[:n] = x[:n]; return y
music, sfx = fit(music), fit(sfx)
# duck envelope from the SFX plan windows
plan = json.load(open(os.path.join(R, 'production/sfx_plan.json')))
duck = np.ones(N)
for p in plan['sfx_placements']:
    a = int(p['start_ms'] * SR / 1000); b = min(N, int(p['end_ms'] * SR / 1000))
    duck[a:b] = np.minimum(duck[a:b], 10 ** (-2.5 / 20))
# smooth (attack 15 ms / release 180 ms)
env = np.empty(N); g = 1.0
aa, rr = np.exp(-1 / (0.015 * SR)), np.exp(-1 / (0.18 * SR))
for i in range(N):
    t = duck[i]; c = aa if t < g else rr; g = t + (g - t) * c; env[i] = g
mix = music * env[:, None] * 1.0 + sfx * 1.35

def true_peak_db(x):
    up = resample_poly(x, 4, 1, axis=0)
    return 20 * np.log10(np.max(np.abs(up)) + 1e-12)

def limiter(x, ceil_db=-1.4, look=0.002, rel=0.06):
    ceil = 10 ** (ceil_db / 20)
    up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    pk = np.max(np.abs(up), axis=1)
    L = int(look * sr)
    # required gain per sample, min over lookahead window
    req = np.minimum(1.0, ceil / np.maximum(pk, 1e-9))
    from scipy.ndimage import minimum_filter1d
    req = minimum_filter1d(req, size=2 * L + 1)
    gr = np.empty_like(req); g = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]
        g = t if t < g else t + (g - t) * rc
        gr[i] = g
    y = up * gr[:, None]
    return resample_poly(y, 1, 4, axis=0)

meter = pyln.Meter(SR)
target = -14.0
out = mix
for it in range(6):
    lufs = meter.integrated_loudness(out)
    out = out * 10 ** ((target - lufs) / 20)
    out = limiter(out)
    lufs2 = meter.integrated_loudness(out); tp = true_peak_db(out)
    print(f'iter {it}: {lufs2:.2f} LUFS, TP {tp:.2f} dBTP')
    if abs(lufs2 - target) < 0.15 and tp <= -1.0: break
# fade last 30 ms to exact silence at 45.0 s (picture fades to black on f2699)
nf = int(0.03 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None]
sf.write(os.path.join(R, 'assets/audio/power-reel-mix.wav'), out.astype(np.float32), SR, subtype='PCM_24')
print('final', round(meter.integrated_loudness(out), 2), 'LUFS', round(true_peak_db(out), 2), 'dBTP')
