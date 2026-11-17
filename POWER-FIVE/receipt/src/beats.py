#!/usr/bin/env python3
"""Tempo + beat-phase estimate for a track segment (numpy only). usage: beats.py file [start] [dur]"""
import sys, subprocess, numpy as np
def load(f, ss=0, d=None, sr=22050):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32), sr
def flux(x, sr, hop=256, n=1024):
    w = np.hanning(n); fr = np.lib.stride_tricks.sliding_window_view(x, n)[::hop] * w
    S = np.log1p(50 * np.abs(np.fft.rfft(fr, axis=1))); d = np.maximum(0, np.diff(S, axis=0)).sum(1)
    return d - np.convolve(d, np.ones(43) / 43, 'same'), sr / hop
def tempo(x, sr):
    o, fps = flux(x, sr); o = np.maximum(o, 0); best = None
    for bpm in np.arange(70, 180, 0.05):
        p = 60 / bpm * fps
        for ph in np.arange(0, p, p / 24):
            idx = np.round(np.arange(ph, len(o) - 1, p)).astype(int); s = o[idx].mean()
            if best is None or s > best[0]: best = (s, bpm, ph / fps)
    return best
if __name__ == '__main__':
    f = sys.argv[1]; ss = float(sys.argv[2]) if len(sys.argv) > 2 else 0; d = float(sys.argv[3]) if len(sys.argv) > 3 else 40
    x, sr = load(f, ss, d); s, bpm, ph = tempo(x, sr); print(f'{f.split("/")[-1]:24s} bpm {bpm:.2f} phase {ph:.3f}s score {s:.2f} rms {20*np.log10(np.sqrt((x**2).mean())+1e-9):.1f}dB')
