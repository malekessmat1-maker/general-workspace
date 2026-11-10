#!/usr/bin/env python3
"""Dialogue (spine) + original score (ducked under speech) + client-pack SFX stem -> /dev/shm/btb/audio/mix.wav,
mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled true peak)."""
import json, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
C = json.load(open(os.environ.get('BTB_CUES', os.path.join(R, 'production/cues.json')))); SR = 48000; D = C['D']; N = int(D * SR); A = os.environ.get('BTB_AUDIO', SHM + '/audio/'); MEDIA = os.environ.get('BTB_MEDIA', SHM + '/media')
DUCK = float(os.environ.get('BTB_DUCK', '-10.5')); MUS = float(os.environ.get('BTB_MUS', '-20.5'))
def fit(x):
    if x.ndim == 1: x = np.stack([x, x], 1)
    y = np.zeros((N, 2)); n = min(N, len(x)); y[:n] = x[:n]; return y
vo = fit(sf.read(A + 'dialogue.wav')[0]); mus = fit(sf.read(A + 'music.wav', always_2d=True)[0]); sfx = fit(sf.read(A + 'sfx_stem.wav', always_2d=True)[0])
meter = pyln.Meter(SR)
vo *= 10 ** ((-16.5 - meter.integrated_loudness(vo[np.abs(vo).max(1) > 1e-4])) / 20)
mus *= 10 ** ((MUS - meter.integrated_loudness(mus[int(C['clips']['study']['t'] * SR):])) / 20)
e = np.sqrt(np.maximum(0, uniform_filter1d((vo ** 2).mean(1), int(0.05 * SR)))); act = (20 * np.log10(e + 1e-9) > -42).astype(float)
act = np.minimum(1, uniform_filter1d(act, int(0.25 * SR)) * 3)          # bridge the gaps between words
tgt = 1 - act * (1 - 10 ** (DUCK / 20)); g = np.empty(N); cur = 1.0; a, r = np.exp(-1 / (0.04 * SR)), np.exp(-1 / (0.30 * SR))
for i in range(N):
    x = tgt[i]; c = a if x < cur else r; cur = x + (cur - x) * c; g[i] = cur
mix = vo + mus * g[:, None] + sfx * 0.42
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.5, look=0.002, rel=0.09):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]; gg = t if t < gg else t + (gg - t) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(8):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
    L, T = meter.integrated_loudness(out), tp(out)
    if abs(L + 14) < 0.1 and T <= -1.0: break
nf = int(0.25 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2
sf.write(A + 'mix.wav', out.astype(np.float32), SR, subtype='PCM_24')
import shutil; shutil.copy(A + 'mix.wav', MEDIA + '/mix.wav')
sp = act > 0.5
print('mix:', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP | dialogue over ducked music while speaking:',
      round(10 * np.log10((vo[sp] ** 2).mean() / ((mus * g[:, None])[sp] ** 2).mean()), 1), 'dB | limiter passes', it + 1)
