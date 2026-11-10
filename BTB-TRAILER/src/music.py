#!/usr/bin/env python3
"""Original score, synthesised in numpy (no samples, no loops): warm plucked keys, soft kick, pad, bass; C major / A minor
(the key of the bed already under Jana's voice in the intro). Structure follows production/cues.json:
  cold open   three low felt notes, one per line, then silence
  problem     plucked arps enter with Jana, kick joins, build + riser into the title
  title       hit on the logo, ring
  proof       tempo lifts, full groove; drums and bass drop out for "it reached me... I never gave up", back for "start"
  promise     build, accent per pill, riser
  end card    final hit, plucks ring out
-> /dev/shm/btb/audio/music.wav (+ production/music_hits.json with the bar grid for picture sync)"""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
C = json.load(open(os.path.join(R, 'production/cues.json'))); K = C['clips']; SR = 48000; D = C['D']; N = int((D + 3) * SR)
rng = np.random.default_rng(3)
T0, TS, TE = K['study']['t'], C['sting'], C['endcard']
BAR1 = (TS - T0) / 7; NB2 = round((TE - TS) / (BAR1 * 0.97)); BAR2 = (TE - TS) / NB2
def bar_t(i):              # bar index -> seconds (bars 0..6 part 1, 7.. part 2, continuing past the end card)
    return T0 + i * BAR1 if i <= 7 else TS + (i - 7) * BAR2
def blen(i): return BAR1 if i < 7 else BAR2
mel = np.zeros((N, 2)); drm = np.zeros((N, 2)); bas = np.zeros((N, 2)); pad = np.zeros((N, 2))
def put(bus, x, t, pan=0.0, g=1.0):
    s = int(t * SR)
    if s < 0 or s >= N: return
    n = min(len(x), N - s); l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    bus[s:s + n, 0] += x[:n] * g * l; bus[s:s + n, 1] += x[:n] * g * r
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(m, dur=1.4, bright=0.6):
    f = mtof(m); t = np.arange(int(dur * SR)) / SR; x = np.zeros(len(t))
    for k in range(1, 9):
        if f * k > 9000: break
        x += np.sin(2 * np.pi * f * k * (1 + 0.0007 * k) * t + rng.uniform(0, 0.3)) * (bright ** (k - 1)) / k * np.exp(-t * (2.2 + 1.9 * k))
    a = int(0.004 * SR); x[:a] *= np.linspace(0, 1, a); return x * np.exp(-t * 0.6)
def felt(m, dur=3.5):
    f = mtof(m); t = np.arange(int(dur * SR)) / SR
    x = sum(np.sin(2 * np.pi * f * k * t) * (0.5 ** (k - 1)) * np.exp(-t * (0.9 + 0.8 * k)) for k in range(1, 6))
    a = int(0.012 * SR); x[:a] *= np.linspace(0, 1, a) ** 2; return x
def kick(g=1.0):
    t = np.arange(int(0.34 * SR)) / SR; f = 46 + 70 * np.exp(-t * 34); ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t * 11) + 0.12 * np.exp(-t * 300) * rng.normal(0, 1, len(t))) * g
def sub(m, dur=2.5):
    t = np.arange(int(dur * SR)) / SR; f = mtof(m) * (1 + 0.5 * np.exp(-t * 30)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6) * np.minimum(1, t / 0.006)
def noise(dur, lo, hi, dec):
    t = np.arange(int(dur * SR)) / SR; x = sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), rng.normal(0, 1, len(t))); return x * np.exp(-t * dec)
def hat(): return noise(0.09, 6500, 12000, 70) * 0.5
def snap(): return noise(0.22, 1300, 4200, 26) * np.minimum(1, np.arange(int(0.22 * SR)) / (0.002 * SR))
def riser(dur, g=1.0):
    n = int(dur * SR); t = np.arange(n) / n; x = rng.normal(0, 1, n); y = np.zeros(n); B = 2048
    for i in range(0, n, B):
        fc = 500 * (16 ** t[i]); y[i:i + B] = sosfilt(butter(2, [fc * 0.7, min(fc * 1.5, 20000)], 'band', fs=SR, output='sos'), x[i:i + B + 512])[:len(y[i:i + B])]
    return y * t ** 2.2 * g
def padn(notes, dur, g=1.0):
    t = np.arange(int(dur * SR)) / SR; x = np.zeros(len(t))
    for m in notes:
        for det in (-0.06, 0.05):
            f = mtof(m + det); x += sum(np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) / k ** 1.6 for k in range(1, 5))
    a, r = 0.5, 0.7; env = np.minimum(1, t / a) * np.minimum(1, (dur - t) / r); return sosfilt(butter(2, 1400, 'low', fs=SR, output='sos'), x) * env * g / len(notes)
CH = {'Am': (45, [57, 60, 64, 69, 72]), 'F': (41, [57, 60, 65, 69, 72]), 'C': (36, [55, 60, 64, 67, 72]), 'G': (43, [55, 59, 62, 67, 71]), 'Em': (40, [55, 59, 64, 67, 71])}
ARP = [0, 2, 1, 3, 2, 4, 3, 1]
# ---- cold open: one low note per line
for n, m in (('risk', 45), ('lose', 48), ('job', 41)):
    put(mel, felt(m) * 0.55 + felt(m + 12) * 0.2, K[n]['t'] + 0.02); put(bas, sub(m - 12, 1.6) * 0.5, K[n]['t'] + 0.02)
# ---- part 1: problem + idea (bars 0-6)
P1 = ['Am', 'F', 'C', 'G', 'Am', 'F', 'G']
for b, ch in enumerate(P1):
    root, tones = CH[ch]; t0 = bar_t(b); e = BAR1 / 8; inten = b / 6
    put(pad, padn(tones[:3], BAR1 + 0.6, 0.20 + 0.1 * inten), t0 - 0.2)
    for i in range(8):
        if b == 0 and i % 2: continue
        put(mel, pluck(tones[ARP[i]] + (12 if (i == 5 and b > 1) else 0), 1.3, 0.45 + 0.25 * inten) * (0.36 + 0.2 * inten) * (1.0 if i % 2 == 0 else 0.7), t0 + i * e, pan=(-0.35 if i % 2 else 0.35))
    if b >= 1: put(bas, sub(root, BAR1 * 0.9) * 0.34, t0)
    if b >= 2:
        for i in ((0, 4) if b < 4 else (0, 2, 4, 6)): put(drm, kick(0.62 + 0.12 * inten), t0 + i * e)
    if b >= 4:
        for i in (1, 3, 5, 7): put(drm, hat() * (0.22 + 0.1 * inten), t0 + i * e, pan=0.2)
    if b >= 5:
        for i in (2, 6): put(drm, snap() * 0.2, t0 + i * e, pan=-0.1)
rl = 1.9; put(drm, riser(rl, 0.30), TS - rl, pan=0.0)
for i in range(8): put(drm, snap() * (0.06 + 0.035 * i), TS - (8 - i) * BAR1 / 16)
# ---- hits
def hit(t, g=1.0, top=76):
    for m, gg in ((36, 0.5), (48, 0.5), (55, 0.4), (60, 0.5), (64, 0.45), (67, 0.45), (74, 0.38), (top, 0.3)): put(mel, pluck(m, 3.2, 0.7) * gg * g + felt(m, 3.2) * gg * 0.35 * g, t, pan=rng.uniform(-0.4, 0.4))
    put(bas, sub(24, 3.0) * 0.8 * g, t); put(drm, kick(1.0 * g), t); put(drm, noise(1.6, 300, 6000, 3.2) * 0.22 * g, t); put(pad, padn([48, 55, 60, 64, 67, 74], 3.4, 0.5 * g), t)
hit(TS, 1.0)
# ---- part 2: proof + promise (bars 7 .. 7+NB2-1); bar 7 = title ring
P2 = ['C', 'G', 'Am', 'F']
quiet0, quiet1 = K['heart']['t'] - 0.15, K['start']['t'] + 0.05
qb = min(range(7, 7 + NB2), key=lambda b: abs(bar_t(b) - (K['start']['t'] + 0.35)))            # bar where the groove returns
quiet1 = bar_t(qb); pb = min(range(7, 7 + NB2), key=lambda b: abs(bar_t(b) - K['notjust']['t']))
for b in range(8, 7 + NB2):
    ch = P2[(b - 8) % 4]; root, tones = CH[ch]; t0 = bar_t(b); e = BAR2 / 8; q = quiet0 - 0.4 <= t0 < quiet1 - 0.01; fin = b >= pb
    put(pad, padn(tones[:4], BAR2 + 0.6, 0.34 if q else 0.24), t0 - 0.2)
    for i in range(8):
        if q and i not in (0, 3, 6): continue
        put(mel, pluck(tones[ARP[i]] + (12 if i in (3, 5) else 0), 1.5 if q else 1.2, 0.5 if q else 0.72) * (0.34 if q else 0.52) * (1.0 if i % 2 == 0 else 0.72), t0 + i * e, pan=(-0.4 if i % 2 else 0.4))
        if fin and i % 2 == 0: put(mel, pluck(tones[ARP[i]] + 12, 1.0, 0.6) * 0.2, t0 + i * e + e / 2, pan=0.0)
    if q: continue
    for i in (0, 2, 4, 6): put(drm, kick(0.8), t0 + i * e)
    for i in range(8): put(drm, hat() * (0.34 if i % 2 else 0.14), t0 + i * e, pan=0.25)
    for i in (2, 6): put(drm, snap() * 0.3, t0 + i * e, pan=-0.15)
    for i in (0, 1.5, 3, 4, 5.5, 7): put(bas, sub(root + 12 if i in (3, 7) else root, e * 1.4) * 0.42, t0 + i * e)
put(drm, riser(1.2, 0.2), quiet1 - 1.2)
put(drm, riser(2.2, 0.34), TE - 2.2)
for i in range(8): put(drm, snap() * (0.07 + 0.04 * i), TE - (8 - i) * BAR2 / 16)
hit(TE, 1.1, top=79)
for i, m in enumerate((72, 67, 64, 60, 67, 72, 76, 79)): put(mel, pluck(m, 2.4, 0.55) * 0.3 * (0.93 ** i), TE + BAR2 / 2 + i * BAR2 / 4, pan=(-0.4 if i % 2 else 0.4))
put(pad, padn([48, 55, 60, 64, 67], D - TE + 0.3, 0.4), TE + 0.3)
# ---- bus processing
ir_t = np.arange(int(2.2 * SR)) / SR; ir = rng.normal(0, 1, (len(ir_t), 2)) * np.exp(-ir_t * 3.2)[:, None]; ir = sosfilt(butter(2, [250, 6000], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
wet = np.stack([fftconvolve(mel[:, c] + 0.3 * drm[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
mel = sosfilt(butter(1, 5200, 'low', fs=SR, output='sos'), mel, axis=0)
mix = mel * 0.9 + wet * 0.22 + pad * 0.55 + drm * 0.8 + bas * 0.8
mix = sosfilt(butter(2, 28, 'high', fs=SR, output='sos'), mix, axis=0); mix = np.tanh(mix * 1.1) / 1.1; mix = mix[:int(D * SR)]
fo = int(1.6 * SR); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.5)[:, None]
s0, s1 = int((K['job']['end'] + 0.25) * SR), int((T0 - 0.03) * SR); mix[s0:s1] *= np.linspace(1, 0, s1 - s0)[:, None] ** 2          # the beat of silence
mix /= np.abs(mix).max() / 0.8
sf.write(SHM + '/audio/music.wav', mix.astype(np.float32), SR, subtype='PCM_24')
grid = {'bar1': BAR1, 'bar2': BAR2, 'bpm1': 240 / BAR1, 'bpm2': 240 / BAR2, 'bars': [round(bar_t(i), 3) for i in range(0, 7 + NB2 + 1)], 'groove_back': round(quiet1, 3), 'quiet_from': round(quiet0, 3)}
json.dump(grid, open(os.path.join(R, 'production/music_grid.json'), 'w'), indent=1); print('music ok', {k: (round(v, 2) if isinstance(v, float) else v) for k, v in grid.items() if k != 'bars'})
