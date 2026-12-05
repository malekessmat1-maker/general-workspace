#!/usr/bin/env python3
"""Tempo + energy profile of a track (spectral-flux onsets, autocorrelation BPM, RMS per 2 s). usage: beat.py file.mp3"""
import sys, subprocess, numpy as np
SR = 22050
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
hop = 256; n = 1024; fr = np.lib.stride_tricks.sliding_window_view(x, n)[::hop] * np.hanning(n); S = np.abs(np.fft.rfft(fr, axis=1))
fl = np.maximum(0, np.diff(np.log1p(S), axis=0)).sum(1); fl = (fl - fl.mean()) / fl.std(); fps = SR / hop
ac = np.correlate(fl, fl, 'full')[len(fl) - 1:]; lags = np.arange(len(ac)) / fps; ok = (lags > 60 / 180) & (lags < 60 / 70)
lag = lags[ok][np.argmax(ac[ok])]; bpm = 60 / lag
P = lag; ph = np.arange(0, P, 1 / fps); sc = [fl[np.round((np.arange(p, len(fl) / fps - 1, P)) * fps).astype(int)].mean() for p in ph]; b0 = ph[int(np.argmax(sc))]
rms = [20 * np.log10(np.sqrt((x[int(i * SR):int((i + 2) * SR)] ** 2).mean()) + 1e-9) for i in range(0, int(len(x) / SR) - 1, 2)]
print(f'{sys.argv[1]}: {bpm:.2f} BPM, beat phase {b0:.3f} s, onsets/s {np.sum(fl > 1.5) / (len(fl) / fps):.2f}')
print('RMS per 2 s:', ' '.join(f'{r:.0f}' for r in rms))
