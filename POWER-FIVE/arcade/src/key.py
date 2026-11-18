#!/usr/bin/env python3
"""Key estimate (Krumhansl-Schmuckler on an STFT chroma) + strongest pitch of a one-shot. usage: key.py file [t0 t1]"""
import sys, numpy as np, subprocess
SR = 22050
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]); MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]); NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def chroma(y):
    n = 8192; h = 2048; w = np.hanning(n); ch = np.zeros(12); fr = np.fft.rfftfreq(n, 1 / SR); ok = (fr > 60) & (fr < 2000); pc = (np.round(12 * np.log2(fr[ok] / 440.0) + 69).astype(int)) % 12
    for i in range(0, len(y) - n, h):
        S = np.abs(np.fft.rfft(y[i:i + n] * w))[ok] ** 2; ch += np.bincount(pc, S, 12)
    return ch / ch.sum()
def key(f, t0=0, t1=90):
    y = load(f)[int(t0 * SR):int(t1 * SR)]; c = chroma(y); best = []
    for k in range(12):
        best.append((np.corrcoef(np.roll(MAJ, k), c)[0, 1], NN[k] + ' major', k, 'maj')); best.append((np.corrcoef(np.roll(MIN, k), c)[0, 1], NN[k] + ' minor', k, 'min'))
    best.sort(reverse=True); return best[:3], c
def f0(f, t0=0.0, t1=0.5):
    y = load(f); e = np.abs(y); i = int(np.argmax(e > .05 * e.max())); y = y[i + int(t0 * SR):i + int(t1 * SR)]; n = 1 << 16; S = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); fr = np.fft.rfftfreq(n, 1 / SR); ok = (fr > 150) & (fr < 6000); j = np.argsort(S[ok])[::-1][:400]; pk = []
    for a in j:
        if all(abs(fr[ok][a] - p) > 30 for p, _ in pk): pk.append((fr[ok][a], S[ok][a]))
        if len(pk) == 5: break
    return pk
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'f0': print([(round(p, 1), round(s / 1e0, 1)) for p, s in f0(a[2])])
    else: b, c = key(a[1], *(float(x) for x in a[2:4])) if len(a) > 3 else key(a[1]); print(a[1].split('/')[-1], [(round(r, 3), n) for r, n, _, _ in b], ' '.join(f'{x:.2f}' for x in c))
