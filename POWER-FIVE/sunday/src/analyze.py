#!/usr/bin/env python3
"""Tempo / beat grid / energy profile of a track (no listening possible: measurements only). usage: analyze.py file [t0 t1]"""
import sys, numpy as np
from audiolib import *
from scipy.signal import stft
def onset_env(m, hop=480):
    f, t, Z = stft(m, SR, nperseg=2048, noverlap=2048 - hop); S = np.log1p(30 * np.abs(Z)); d = np.maximum(0, np.diff(S, axis=1)).sum(0); return d - d.mean(), hop / SR
def tempo(m, lo=55, hi=180):
    o, dt = onset_env(m); ac = np.correlate(o, o, 'full')[len(o) - 1:]; lags = np.arange(len(ac)) * dt; best = []
    for bpm in np.arange(lo, hi, .05):
        L = 60 / bpm; s = sum(np.interp(L * k, lags, ac) for k in (1, 2, 4)); best.append((s, bpm))
    s, bpm = max(best); L = 60 / bpm; ph = np.arange(0, L, .005); tt = np.arange(len(o)) * dt
    sc = [np.interp(np.arange(p, tt[-1], L), tt, o).sum() for p in ph]; return bpm, ph[int(np.argmax(sc))], o, dt
if __name__ == '__main__':
    x = load(sys.argv[1]); m = x.mean(1); t0, t1 = (float(sys.argv[2]), float(sys.argv[3])) if len(sys.argv) > 3 else (0, len(m) / SR)
    bpm, ph, o, dt = tempo(m[int(t0 * SR):int(t1 * SR)]); print(f'{sys.argv[1].split("/")[-1]}: {len(m)/SR:.1f}s  bpm {bpm:.2f}  first beat phase {t0+ph:.3f}')
    n = SR * 4; r = [20 * np.log10(np.sqrt((m[i:i + n] ** 2).mean()) + 1e-9) for i in range(0, len(m) - n, n)]
    f, t, Z = stft(m, SR, nperseg=4096); P = np.abs(Z) ** 2; cen = (f[:, None] * P).sum(0) / (P.sum(0) + 1e-12); k = len(cen) // len(r)
    print(' rms/4s:', ' '.join(f'{v:.0f}' for v in r)); print(' centroid/4s (Hz/100):', ' '.join(f'{cen[i*k:(i+1)*k].mean()/100:.0f}' for i in range(len(r))))
