#!/usr/bin/env python3
"""Original score, numpy only (no samples): a soft clock pulse (one tick a second; it stops for the sentence in beat 9),
a warm low string pad, one celesta note on each "Every…", a soft heartbeat under the inspection, resolving to D on the mark.
The quiet "tick" on each strike-through is a voice of this score (the client's SFX pack has no cue whose rules fit it).
-> /dev/shm/ps/audio/music.wav (48 kHz stereo)"""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM
C = json.load(open(os.path.join(R, 'production/cues.json'))); SR = 48000; D = C['D']; N = int((D + 4) * SR)
rng = np.random.default_rng(7); T = C['t']
L = np.zeros(N); Rt = np.zeros(N); send = np.zeros((N, 2))
def add(x, t, g=1.0, pan=0.0, rev=0.25):
    i = int(t * SR); n = min(len(x), N - i)
    if n <= 0 or i < 0: return
    l = g * np.cos((pan + 1) * np.pi / 4); r = g * np.sin((pan + 1) * np.pi / 4)
    L[i:i + n] += x[:n] * l; Rt[i:i + n] += x[:n] * r; send[i:i + n, 0] += x[:n] * l * rev; send[i:i + n, 1] += x[:n] * r * rev
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
# ---- clock tick / tock
def tick(f=2100, bright=1.0):
    n = int(0.09 * SR); t = np.arange(n) / SR
    return (bp(rng.standard_normal(n), 2200, 6500) * np.exp(-t / 0.004) * 0.5 * bright + np.sin(2 * np.pi * f * t) * np.exp(-t / 0.012) * 0.6 + np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t / 0.02) * 0.25)
clock_end = C['one'] - 0.4
k = 0; t0 = 0.5
while t0 + k < D:
    tt = t0 + k
    if tt < clock_end:
        g = 0.035 * min(1.0, tt / 2.0) * (1.0 if clock_end - tt > 2.5 else max(0.25, (clock_end - tt) / 2.5))
        add(tick(2100 if k % 2 == 0 else 1650, 0.8), tt, g, -0.12 if k % 2 == 0 else 0.12, 0.35)
    k += 1
for i, s in enumerate(C['strike']): add(tick(2600, 1.3), s, 0.085 if i < 3 else 0.06, 0.0, 0.45)   # the strike-through ticks
# ---- string pad
def voice(m, dur, cut=850):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for dt, ph in ((-0.07, 0.1), (0.0, 0.4), (0.06, 0.7), (0.11, 0.9)):
        f = hz(m + dt * 0.5); p = (f * t + ph) % 1.0; y += 2 * p - 1
    y = lp(y, cut, 2); vib = 1 + 0.04 * np.sin(2 * np.pi * 0.23 * t + m)
    return y * vib / 4
def pad(notes, a, b, g=1.0, att=1.6, rel=2.4, cut=850):
    dur = b - a + rel; n = int(dur * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / att) ** 1.5 * np.where(t > b - a, np.exp(-(t - (b - a)) / (rel / 3.2)), 1.0)
    for j, m in enumerate(notes): add(voice(m, dur, cut) * env, a, 0.05 * g * (1.0 if j < 2 else 0.8), (-0.5 + j / max(1, len(notes) - 1)) * 0.9, 0.5)
SEC = [((38, 45), 0.0, C['open'], 0.7), ((38, 45, 54, 57), C['open'] - 0.2, C['dark'] + 0.3, 1.0), ((35, 42, 50, 54), C['dark'] + 0.1, C['i6'] + 0.3, 1.0),
       ((31, 38, 47, 55), C['i6'] + 0.1, C['i7'] + 0.3, 1.0), ((40, 47, 50, 55), C['i7'] + 0.1, C['bone'] + 0.4, 1.0), ((33, 40, 49, 52), C['bone'] + 0.2, C['listOut'] + 0.3, 1.0),
       ((33, 40, 50), C['listOut'], C['sentOut'] - 0.6, 0.5), ((26, 38, 45, 54, 62), C['logo'] + 0.15, D + 1.0, 1.15)]
for notes, a, b, g in SEC: pad(notes, a, b, g)
# ---- celesta
def cel(m, dur=2.6):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    y = np.sin(2 * np.pi * f * t + 0.9 * np.exp(-t / 0.12) * np.sin(2 * np.pi * 4 * f * t)) * np.exp(-t / 0.7) + 0.25 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.35)
    return y * np.minimum(1, t / 0.004)
add(cel(81), C['centre'] + 0.9, 0.045, 0.2, 0.7)                                   # only "Video" remains
add(cel(74), C['open'], 0.05, -0.2, 0.7); add(cel(78), C['open'] + 0.3, 0.045, 0.2, 0.7)       # the frame opens
for m, t5 in zip((78, 79, 83, 85), T[4:8]): add(cel(m), t5 + 0.02, 0.075, 0.15, 0.8)          # one note per "Every…"
for j, m in enumerate((74, 81, 86, 90)): add(cel(m, 4.5), C['logo'] + 0.2 + 0.16 * j, 0.07 - 0.008 * j, -0.3 + 0.2 * j, 0.9)   # resolve on the mark
add(cel(86, 4.0), C['addr'] + 0.1, 0.04, 0.1, 0.9)
# ---- low piano note on the mark
def piano(m, dur=6.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m); y = np.zeros(n)
    for h in range(1, 10): y += np.sin(2 * np.pi * f * h * np.sqrt(1 + 0.0004 * h * h) * t) * np.exp(-t * (0.5 + 0.35 * h)) / h ** 1.2
    return y * np.minimum(1, t / 0.006)
add(piano(38), C['logo'] + 0.2, 0.11, 0.0, 0.6); add(piano(26), C['logo'] + 0.2, 0.07, 0.0, 0.4)
# ---- heartbeat under the inspection (beat 5-8), on the clock grid
def thump(f0=58, f1=40, dur=0.22):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.07) * np.minimum(1, t / 0.004)
hb = np.ceil((C['dark'] + 0.9 - 0.5)) + 0.5
while hb < C['listOut'] - 0.5:
    add(thump(), hb, 0.16, 0, 0.05); add(thump(52, 38), hb + 0.28, 0.10, 0, 0.05); hb += 2.0
# ---- room: one soft plate, stereo
n = int(2.6 * SR); t = np.arange(n) / SR
ir = np.stack([lp(rng.standard_normal(n), 5200) * np.exp(-t / 0.55) for _ in range(2)], 1); ir[:int(0.012 * SR)] *= 0.2; ir /= np.sqrt((ir ** 2).sum(0))
wet = np.stack([fftconvolve(send[:, c], ir[:, c])[:N] for c in range(2)], 1)
out = np.stack([L, Rt], 1) + wet * 0.55
out = sosfilt(butter(2, 30, 'high', fs=SR, output='sos'), out, axis=0)[:int(D * SR)]
f = int(1.2 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
out /= max(1e-9, np.abs(out).max()) / 0.5
sf.write(SHM + '/audio/music.wav', out.astype(np.float32), SR, subtype='PCM_24'); print('music', round(D, 2), 's')
