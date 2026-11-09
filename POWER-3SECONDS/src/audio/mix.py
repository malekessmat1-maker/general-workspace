#!/usr/bin/env python3
"""VO (cut at its pauses into 10 lines and re-spaced per production/cues.json) + original score (ducked under the VO)
+ client-pack SFX stem -> assets/audio/mix.wav, mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled true peak).
Adapted from POWER-LAUNCH-REAL/src/mix.py."""
import json, os, subprocess
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CJ = json.load(open(os.path.join(R, 'production/cues.json')))
SR, D = 48000, CJ['duration']
N = int(D * SR)
raw = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(R, 'production/vo/POWER-3S-VO.mp3'), '-ac', '2', '-ar', str(SR),
      '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
vo = np.zeros((N, 2))
fd = int(0.012 * SR)
for a, b, off in CJ['segments']:
    ia, ib = int(a * SR), min(len(raw), int(b * SR))
    seg = raw[ia:ib].copy()
    seg[:fd] *= np.linspace(0, 1, fd)[:, None]; seg[-fd:] *= np.linspace(1, 0, fd)[:, None]
    o = int((a + off) * SR); n = min(N - o, len(seg))
    vo[o:o + n] += seg[:n]
def load(p):
    x, _ = sf.read(p, always_2d=True); y = np.zeros((N, 2)); n = min(N, len(x)); y[:n] = x[:n]; return y
mus = load(os.path.join(R, 'assets/audio/music.wav'))
sfx = load(os.path.join(R, 'assets/audio/sfx_stem.wav'))
meter = pyln.Meter(SR)
vo *= 10 ** ((-16.0 - meter.integrated_loudness(vo)) / 20)
mus *= 10 ** ((-21.0 - meter.integrated_loudness(mus)) / 20)
# sidechain duck: score -4.5 dB while the VO speaks (20 ms attack, 260 ms release); the hits stay big
e = np.sqrt(np.maximum(0, uniform_filter1d((vo ** 2).mean(1), int(0.05 * SR))))
act = (20 * np.log10(e + 1e-9) > -42).astype(float)
tgt = 1 - act * (1 - 10 ** (-4.5 / 20))
g = np.empty(N); cur = 1.0; a, r = np.exp(-1 / (0.02 * SR)), np.exp(-1 / (0.26 * SR))
for i in range(N):
    x = tgt[i]; c = a if x < cur else r; cur = x + (cur - x) * c; g[i] = cur
mix = vo + mus * g[:, None] + sfx * 0.8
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
    Lu, T = meter.integrated_loudness(out), tp(out)
    print(f'iter {it}: {Lu:.2f} LUFS, {T:.2f} dBTP')
    if abs(Lu + 14) < 0.15 and T <= -1.0: break
nf = int(0.3 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2
sf.write(os.path.join(R, 'assets/audio/mix.wav'), out.astype(np.float32), SR, subtype='PCM_24')
sp = act > 0
print('final', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP',
      '| VO-over-score (speech):', round(10 * np.log10((vo[sp] ** 2).mean() / ((mus * g[:, None])[sp] ** 2).mean()), 1), 'dB')
