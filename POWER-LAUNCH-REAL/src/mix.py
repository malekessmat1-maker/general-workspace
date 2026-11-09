#!/usr/bin/env python3
"""Mix VO (offset 0.40 s) + original score (ducked under the VO) + client-pack SFX stem
-> /dev/shm/pw/audio/mix.wav, mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled true peak)."""
import json, os, subprocess
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, D, OFF = 48000, 33.40, 0.40
N = int(D * SR)
vo = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(R, 'production/vo/POWER-LAUNCH-VO.mp3'),
     '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def fit(x, off=0.0):
    y = np.zeros((N, 2)); i = int(off * SR); n = min(N - i, len(x)); y[i:i + n] = x[:n]; return y
vo = fit(vo, OFF)
mus, _ = sf.read('/dev/shm/pw/audio/music.wav', always_2d=True); mus = fit(mus)
sfx, _ = sf.read('/dev/shm/pw/audio/sfx_stem.wav', always_2d=True); sfx = fit(sfx)
meter = pyln.Meter(SR)
vo *= 10 ** ((-16.0 - meter.integrated_loudness(vo)) / 20)
mus *= 10 ** ((-23.5 - meter.integrated_loudness(mus)) / 20)
# sidechain duck: music -5 dB while the VO speaks (20 ms attack, 260 ms release)
e = np.sqrt(np.maximum(0, uniform_filter1d((vo ** 2).mean(1), int(0.05 * SR))))
act = (20 * np.log10(e + 1e-9) > -42).astype(float)
tgt = 1 - act * (1 - 10 ** (-5 / 20))
g = np.empty(N); cur = 1.0; a, r = np.exp(-1 / (0.02 * SR)), np.exp(-1 / (0.26 * SR))
for i in range(N):
    x = tgt[i]; c = a if x < cur else r; cur = x + (cur - x) * c; g[i] = cur
mix = vo + mus * g[:, None] + sfx * 0.9
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.3, look=0.002, rel=0.08):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9))
    req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]; gg = t if t < gg else t + (gg - t) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(6):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20)
    out = limiter(out)
    L, T = meter.integrated_loudness(out), tp(out)
    print(f'iter {it}: {L:.2f} LUFS, {T:.2f} dBTP')
    if abs(L + 14) < 0.15 and T <= -1.0: break
nf = int(0.25 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2
sf.write('/dev/shm/pw/audio/mix.wav', out.astype(np.float32), SR, subtype='PCM_24')
# VO/music ratio during speech, for the report
sp = act > 0
print('final', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP',
      '| VO-over-bed (speech frames):', round(10 * np.log10((vo[sp] ** 2).mean() / ((mus * g[:, None])[sp] ** 2).mean()), 1), 'dB')
