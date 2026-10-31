# Score + sound design for "Footage in. Motion out." — synthesised, no samples. 120 BPM, D minor.
import numpy as np, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 40.0; N = int(SR * DUR); rng = np.random.default_rng(7)
BEAT = .5; DROP = 6.0; bar = lambda n: DROP + 2 * n
tt = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.standard_normal(int(d * SR))
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
lp = lambda x, f, o=2: filt(x, 'low', f, o); hp = lambda x, f, o=2: filt(x, 'high', f, o)
bp = lambda x, a, b, o=2: filt(x, 'band', [a, b], o)
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
class Bus:
    def __init__(s): s.L = np.zeros(N); s.R = np.zeros(N)
    def add(s, t0, x, g=1., pan=0.):
        i = int(round(t0 * SR));
        if i >= N: return
        if i < 0: x = x[-i:]; i = 0
        x = x[:N - i] * g; l, r = np.sqrt(.5 * (1 - pan)), np.sqrt(.5 * (1 + pan))
        s.L[i:i + len(x)] += x * l * 1.414; s.R[i:i + len(x)] += x * r * 1.414
drums, bass, synth, fx, ambi = Bus(), Bus(), Bus(), Bus(), Bus()
# ---------- instruments ----------
def kick(d=.5, f0=115, f1=46, drv=1.25):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 30); s = np.tanh(drv * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 6.5))
    return lp(s, 2500) + .04 * hp(noise(d), 4000) * np.exp(-x * 160)
def clap(d=.35):
    x = tt(d); e = sum(np.exp(-np.clip(x - o, 0, None) * 70) * (x >= o) for o in (0, .009, .019, .03))
    return bp(noise(d), 900, 6000) * (e * .4 + .5 * np.exp(-x * 11))
def hat(d=.07, o=False):
    d = .25 if o else d; x = tt(d); return bp(noise(d), 4500, 9500) * np.exp(-x * (14 if o else 55)) * (np.minimum(1, x / .006))
def rim(d=.12):
    x = tt(d); return (bp(noise(d), 1400, 3200) * np.exp(-x * 60) + .6 * np.sin(2 * np.pi * 1750 * x) * np.exp(-x * 70)) * .8
def rhodes(ms, d=1.6):
    x = tt(d); out = np.zeros_like(x)
    for m in ms:
        f = mtof(m); idx = 1.6 * np.exp(-x * 5) + .25
        out += np.sin(2 * np.pi * f * x + idx * np.sin(2 * np.pi * f * x)) * np.exp(-x * 1.4) + .15 * np.sin(2 * np.pi * f * 14 * x) * np.exp(-x * 30)
    return lp(out / len(ms) * (1 + .18 * np.sin(2 * np.pi * 4.8 * x)), 3200) * np.minimum(1, x / .004)
def saw(f, x): ph = f * x; return 2 * (ph - np.floor(ph + .5))
def sub(m, d):
    x = tt(d); f = mtof(m); s = np.sin(2 * np.pi * f * x) + .12 * np.sin(2 * np.pi * 2 * f * x)
    return s * np.minimum(1, x / .01) * np.clip((d - x) / .06, 0, 1)
def pluck(m, d=.4, bright=3500):
    x = tt(d); f = mtof(m); mod = np.sin(2 * np.pi * f * 2 * x) * 2.2 * np.exp(-x * 14)
    s = np.sin(2 * np.pi * f * x + mod) * np.exp(-x * 7)
    return lp(s, bright) * np.minimum(1, x / .002)
def stab(ms, d=1.2, cut=2600):
    x = tt(d); s = sum(saw(mtof(m) * (1 + dt), x) for m in ms for dt in (-.006, 0, .007)) / (3 * len(ms))
    e = np.minimum(1, x / .006) * np.exp(-x * 3.2); return lp(s * e, cut) * .9 + lp(s * e, 500) * .4
def pad(ms, d, att=.8, rel=1., cut=1600):
    x = tt(d); s = sum(saw(mtof(m) * (1 + dt), x) for m in ms for dt in (-.008, -.003, .004, .009)) / (4 * len(ms))
    return lp(s * np.minimum(1, x / att) * np.clip((d - x) / rel, 0, 1), cut)
def whoosh(d=.5, f0=400, f1=8000, shape='bell'):
    n = noise(d); out = np.zeros_like(n); K = 28
    for k in range(K):
        a, b = int(k * len(n) / K), int((k + 1) * len(n) / K); u = k / (K - 1); fc = f0 * (f1 / f0) ** u
        out[a:b] = bp(n[a:b], max(40, fc * .6), min(fc * 1.6, 22000))
    x = tt(d); e = np.sin(np.pi * x / d) ** 2 if shape == 'bell' else (x / d) ** 2.2 if shape == 'rise' else (1 - x / d) ** 2
    return out * e
def impact(d=2.5, f0=90, f1=28):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 4); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.5)
    return np.tanh(1.5 * s) + .6 * lp(noise(d), 1800) * np.exp(-x * 6) + .3 * hp(noise(d), 3000) * np.exp(-x * 25)
def blip(f, d=.12, k=30): x = tt(d); return np.sin(2 * np.pi * f * x * (1 + .3 * np.exp(-x * 40))) * np.exp(-x * k)
def click(d=.012): x = tt(d); return hp(noise(d), 2500) * np.exp(-x * 500)
def snip(): # scissor cut: metallic transient + short tape zip
    x = tt(.25); m = sum(np.sin(2 * np.pi * f * x) * np.exp(-x * k) for f, k in ((3100, 60), (4700, 80), (6900, 110)))
    z = np.sin(2 * np.pi * np.cumsum(np.linspace(900, 80, len(x))) / SR) * np.exp(-x * 18) * .5
    return .6 * m + hp(noise(.25), 2000) * np.exp(-x * 90) + z
def piano(m, d=6.):
    x = tt(d); f = mtof(m); s = sum((.8 / k ** 1.25) * np.sin(2 * np.pi * f * k * np.sqrt(1 + .00035 * k * k) * x) * np.exp(-x * (.5 + k * .25)) for k in range(1, 10))
    return s * np.minimum(1, x / .003)
def crash(d=2.2): x = tt(d); return hp(noise(d), 3500) * np.exp(-x * 2.2) * (1 + .3 * np.sin(2 * np.pi * 9 * x))
def riser(d, f0=200, f1=2400):
    x = tt(d); f = f0 * (f1 / f0) ** (x / d); s = saw(1, np.cumsum(f) / SR) * .5 + whoosh(d, 300, 12000, 'rise') * 1.4
    return lp(s, 6000) * (x / d) ** 1.6
# ---------- harmony: Dm  Bb  F  C (2 bars each... 1 bar each in fast sections) ----------
CH = [[50, 53, 57, 60, 64], [46, 50, 53, 57, 60], [41, 45, 48, 53, 57], [48, 52, 55, 59, 62]]
ROOT = [38, 34, 41, 36]
