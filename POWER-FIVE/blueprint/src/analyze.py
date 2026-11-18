#!/usr/bin/env python3
"""Track survey without ears: tempo (autocorrelation of low-band spectral flux), comb-fit beat grid, per-second RMS profile.
usage: analyze.py file.mp3 [t0 t1]  -> prints bpm, phase, comb contrast, loudness curve; importable: grid(file,t0,t1)"""
import subprocess, sys, numpy as np
from scipy.signal import stft
SR = 22050
def load(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
def flux(y, fmax=250, H=128):
    f, t, S = stft(y, SR, nperseg=1024, noverlap=1024 - H); S = np.log1p(50 * np.abs(S[f < fmax]))
    d = np.maximum(0, np.diff(S, axis=1)).sum(0); return d, SR / H
def grid(f, t0=None, t1=None, lo=0.30, hi=0.75, fmax=250):
    y = load(f); oe, fps = flux(y, fmax); D = len(y) / SR; t0 = t0 or 5; t1 = t1 or min(D - 5, 90)
    def score(p, ph): return oe[((np.arange(t0 + ph, t1, p)) * fps).astype(int)].mean()
    best = max(((score(p, ph), p, ph) for p in np.arange(lo, hi, 0.0005) for ph in np.arange(0, p, 0.006)))
    s, p, ph = best
    phs = np.arange(ph - 0.008, ph + 0.008, 0.0005); ph = phs[int(np.argmax([score(p, x) for x in phs]))]
    return dict(period=float(p), bpm=60 / p, first=float(t0 + ph), contrast=float(s / oe[int(t0 * fps):int(t1 * fps)].mean()), dur=D, y=y, oe=oe, fps=fps)
if __name__ == '__main__':
    a = sys.argv[1:]; g = grid(a[0], *(float(x) for x in a[1:3]))
    y = g['y']; n = int(g['dur'] / 2)
    rms = [20 * np.log10(np.sqrt((y[i * 2 * SR:(i + 1) * 2 * SR] ** 2).mean()) + 1e-9) for i in range(n)]
    print(a[0].split('/')[-1], f"dur {g['dur']:.1f} bpm {g['bpm']:.2f} first {g['first']:.3f} contrast {g['contrast']:.2f}")
    print(' rms/2s:', ' '.join(f'{r:.0f}' for r in rms[:70]))
