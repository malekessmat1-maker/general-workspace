#!/usr/bin/env python3
"""Mix: real VO + decoy announcer + score (ducked under speech) + client-pack SFX stem -> /dev/shm/pm/audio/mix.wav,
mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled true peak)."""
import os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import SHM
from times import *
SR = 48000; N = int(D * SR); A = SHM + '/audio/'
def fit(x):
    if x.ndim == 1: x = np.stack([x, x], 1)
    y = np.zeros((N, 2)); n = min(N, len(x)); y[:n] = x[:n]; return y
vo = fit(sf.read(A + 'vo_placed.wav')[0]); dec = fit(sf.read(A + 'decoy_placed.wav')[0]); mus = fit(sf.read(A + 'music.wav', always_2d=True)[0]); sfx = fit(sf.read(A + 'sfx_stem.wav', always_2d=True)[0])
vo = sosfilt(butter(2, 70, 'high', fs=SR, output='sos'), vo, axis=0); dec = sosfilt(butter(2, 90, 'high', fs=SR, output='sos'), dec, axis=0)
meter = pyln.Meter(SR); iC = int(CUT * SR); iT = int(T0 * SR)
vo *= 10 ** ((-17.0 - meter.integrated_loudness(vo[np.abs(vo).max(1) > 1e-4])) / 20)
dec *= 10 ** ((-16.0 - meter.integrated_loudness(dec[np.abs(dec).max(1) > 1e-4])) / 20)
# score: world A (decoy) is deliberately loud; world B is set against the VO
mA = mus.copy(); mA[iC:] = 0; mB = mus.copy(); mB[:iC] = 0
mA *= 10 ** ((-19.0 - meter.integrated_loudness(mA[:iC])) / 20); mB *= 10 ** ((-24.5 - meter.integrated_loudness(mB[iT:])) / 20)
sp = vo + dec
e = np.sqrt(np.maximum(0, uniform_filter1d((sp ** 2).mean(1), int(.05 * SR)))); act = (20 * np.log10(e + 1e-9) > -44).astype(float)
tgt = 1 - act * (1 - 10 ** (-8.0 / 20)); g = np.empty(N); cur = 1.0; a, r = np.exp(-1 / (.03 * SR)), np.exp(-1 / (.30 * SR))
for i in range(N):
    x = tgt[i]; c = a if x < cur else r; cur = x + (cur - x) * c; g[i] = cur
sec = np.ones(N); k0, k1 = int((KIN - .3) * SR), int(LOGO * SR); sec[k0:k1] = 10 ** (-3.5 / 20); sec = uniform_filter1d(sec, int(.2 * SR))   # the claim's hits sit under the voice
bed = (mA + mB) * (g * sec)[:, None]
mix = sp + bed + sfx * 0.42
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.5, look=.002, rel=.09):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]; gg = t if t < gg else t + (gg - t) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(8):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
    Lq, T = meter.integrated_loudness(out), tp(out)
    if abs(Lq + 14) < .1 and T <= -1.0: break
nf = int(.25 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2
sf.write(A + 'mix.wav', out.astype(np.float32), SR, subtype='PCM_24')
v = np.abs(vo).max(1) > 1e-3
def db(x): return 10 * np.log10((x ** 2).mean() + 1e-12)
print('mix:', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP | VO over bed while speaking:', round(db(vo[v]) - db(bed[v]), 1), 'dB')
for name, a0, a1 in (('wall', WALL0, P(6)['s']), ('nothing', P(6)['s'], P(7)['s']), ('waste', P(7)['s'], TA), ('turn', TA, KIN), ('claim', KIN, LOGO), ('close', LOGO, D)):
    i0, i1 = int(a0 * SR), int(a1 * SR); vv = v[i0:i1]; print(f'  {name}: bed {db(bed[i0:i1]):.1f} dBFS, VO-bed {db(vo[i0:i1][vv]) - db(bed[i0:i1][vv] + 1e-9):.1f} dB')
