#!/usr/bin/env python3
"""Beat grid of a track without librosa: spectral-flux onset envelope, comb fit for period+phase over a window.
usage: beats.py file.mp3 [t0 t1] [bpm_lo bpm_hi] -> prints bpm, phase, per-2s loudness profile; importable: grid(file,t0,t1,lo,hi)."""
import subprocess, sys, numpy as np
SR = 22050; H = 128
def load(f, sr=SR):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
def onset(y):
    n = 1024; w = np.hanning(n); nf = (len(y) - n) // H
    idx = np.arange(n)[None, :] + H * np.arange(nf)[:, None]
    S = np.log1p(50 * np.abs(np.fft.rfft(y[idx] * w, axis=1)))
    d = np.maximum(0, np.diff(S, axis=0)).sum(1); d = np.concatenate([[0], d])
    k = 40; m = np.convolve(d, np.ones(k) / k, 'same'); return np.maximum(0, d - m)
def grid(f, t0=5, t1=60, lo=70, hi=180):
    y = load(f); oe = onset(y); fps = SR / H
    t1 = min(t1, len(y) / SR - 1); best = None
    for p in np.arange(60 / hi, 60 / lo, 0.0003):
        for ph in np.arange(0, p, 0.006):
            ts = np.arange(t0 + ph, t1, p); s = oe[(ts * fps).astype(int)].mean()
            if best is None or s > best[0]: best = (s, p, ph)
    s, p, ph = best
    phs = np.arange(ph - .008, ph + .008, .0005); sc = [oe[(np.arange(t0 + x, t1, p) * fps).astype(int)].mean() for x in phs]; ph = phs[int(np.argmax(sc))]
    first = t0 + ph; first -= p * np.floor(first / p)
    return p, first, s / (oe.mean() + 1e-9), y
if __name__ == '__main__':
    a = sys.argv; f = a[1]; t0, t1 = (float(a[2]), float(a[3])) if len(a) > 3 else (5, 60); lo, hi = (float(a[4]), float(a[5])) if len(a) > 5 else (70, 180)
    p, first, q, y = grid(f, t0, t1, lo, hi)
    print(f'{f}: bpm {60/p:.2f} period {p:.4f} first beat {first:.3f} comb-score {q:.2f}')
    r = [20 * np.log10(np.sqrt((y[i:i + 2 * SR] ** 2).mean()) + 1e-9) for i in range(0, len(y) - 2 * SR, 2 * SR)]
    print(' '.join(f'{x:.0f}' for x in r))
