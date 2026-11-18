"""Small mixing kit: decode with ffmpeg, place clips on a timeline, pitch by resampling, filter, master to -14 LUFS / -1 dBTP. No synthesis: every sample comes from a file."""
import subprocess, numpy as np, pyloudnorm as pyln
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, hilbert
from scipy.ndimage import maximum_filter1d, uniform_filter1d
SR = 48000
def load(f, mono=False):
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return a.mean(1) if mono else a
def db(x): return 10 ** (x / 20)
def st(a): return a if a.ndim == 2 else np.stack([a, a], 1)
def cut(a, t0, t1): return a[int(t0 * SR):int(t1 * SR)].copy()
def fade(a, fin=0.003, fout=0.01):
    a = a.copy(); n = len(a); i, o = min(n, int(fin * SR)), min(n, int(fout * SR)); sh = (-1,) + (1,) * (a.ndim - 1)
    if i: a[:i] *= np.linspace(0, 1, i).reshape(sh)
    if o: a[n - o:] *= np.linspace(1, 0, o).reshape(sh)
    return a
def pitch(a, ratio):                                         # ratio > 1 = higher and shorter (plain resampling, like speeding up tape)
    from fractions import Fraction
    fr = Fraction(1 / ratio).limit_denominator(200); return resample_poly(a, fr.numerator, fr.denominator, axis=0)
def filt(a, kind, fc, order=2): return sosfiltfilt(butter(order, fc, kind, fs=SR, output='sos'), a, axis=0)
class Bus:
    def __init__(s, D): s.N = int(D * SR); s.x = np.zeros((s.N, 2))
    def put(s, a, t, g=0.0, pan=0.0):
        a = st(a) * db(g); i = int(round(t * SR))
        if i < 0: a = a[-i:]; i = 0
        n = min(len(a), s.N - i)
        if n > 0: s.x[i:i + n, 0] += a[:n, 0] * min(1, 1 - pan); s.x[i:i + n, 1] += a[:n, 1] * min(1, 1 + pan)
def truepeak(x): return 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
def limit(x, ceil):
    lim = db(ceil); pk = maximum_filter1d(np.abs(x).max(1), int(.006 * SR)); gr = np.minimum(1, lim / np.maximum(pk, 1e-9))
    gr = uniform_filter1d(gr, int(.003 * SR)); return x * gr[:, None]
def master(x, target=-14.0, ceil=-2.6):      # headroom for the AAC encode (its overshoot on the hits measured about 1 dB)
    m = pyln.Meter(SR); c = ceil - .5
    for _ in range(12):
        x = limit(x * db(target - m.integrated_loudness(x)), c); L, tp = m.integrated_loudness(x), truepeak(x)
        if tp > ceil: c -= .25
        elif abs(L - target) < .1: break
    return x, L, tp
