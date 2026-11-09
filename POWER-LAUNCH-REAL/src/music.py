#!/usr/bin/env python3
"""Original synthesised score (numpy only, deterministic) for "SAME FOOTAGE. DIFFERENT POWER."
120 BPM, grid phased so a downbeat lands on the drop at 18.34 s ("Same footage").
RAW (0-8.6 s): dull, low-passed, quiet drone + muffled heartbeat kick.
8.62 "Now watch": riser, filter starts to open. 10.84: beat switches on, layers add per edit step
(cuts 10.84 / captions 12.34 / grade 13.84 / move 14.84 / seen 16.34), pre-drop gap 17.84, DROP 18.34,
full groove through the montage, stop 26.84, blackout, LOGO DROP 27.34, sustained pad to the end.
Output: /dev/shm/pw/audio/music.wav (48 kHz stereo float)."""
import json, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
D = 33.40
N = int(D * SR)
t = np.arange(N) / SR
rng = np.random.default_rng(2026)
BEAT = 0.5
DROP = 18.34
def beats(t0, t1, step=BEAT, phase=0.0):
    k0 = int(np.ceil((t0 - DROP - phase) / step - 1e-9)); out = []
    while True:
        b = DROP + phase + k0 * step
        if b >= t1 - 1e-9: break
        out.append(b); k0 += 1
    return out

def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x, axis=0)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], "band", fs=SR, output="sos"), x, axis=0)
def place(buf, sig, at, gain=1.0, pan=0.0):
    i = int(round(at * SR));
    if i >= len(buf): return
    n = min(len(sig), len(buf) - i)
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        buf[i:i + n, 0] += sig[:n] * gain * l * 1.414; buf[i:i + n, 1] += sig[:n] * gain * r * 1.414
    else:
        buf[i:i + n] += sig[:n] * gain
def env_ar(n, a, d):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    e *= np.exp(-np.maximum(0, np.arange(n) / SR - a) / d); return e
def ramp(t0, t1, v0, v1):  # piecewise automation helper on global t
    return np.clip((t - t0) / (t1 - t0), 0, 1) * (v1 - v0) + v0
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- drums ----------------
def kick(big=1.0):
    n = int(0.6 * SR); tt = np.arange(n) / SR
    f = 44 + 110 * np.exp(-tt * 30); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt / (0.32 * big)) + 0.25 * np.exp(-tt * 300) * rng.standard_normal(n) * 0.3
    return np.tanh(s * 1.6)
def clap():
    n = int(0.35 * SR); tt = np.arange(n) / SR; nz = rng.standard_normal(n)
    e = np.zeros(n)
    for o in (0, 0.011, 0.022): e += (tt >= o) * np.exp(-np.maximum(0, tt - o) / (0.012 if o < 0.02 else 0.14))
    return bp(nz * e, 900, 4500) * 0.9
def hat(open_=False):
    n = int((0.25 if open_ else 0.05) * SR); tt = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7000) * np.exp(-tt / (0.08 if open_ else 0.012))
def boom():
    n = int(2.6 * SR); tt = np.arange(n) / SR
    f = 30 + 60 * np.exp(-tt * 6); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt / 0.9) + lp(rng.standard_normal(n), 300) * np.exp(-tt / 0.25) * 0.6
    return np.tanh(s * 1.4)

# ---------------- tonal ----------------
def saw(f, n, det=0.0):
    ph = np.cumsum(np.full(n, f * (1 + det)) / SR); return 2 * (ph % 1.0) - 1
def chord_pad(notes, t0, t1, cutoff_dull=420, cutoff_bright=3800, bright=None, gain=0.12):
    n = int((t1 - t0) * SR); out = np.zeros((n, 2))
    for m in notes:
        for d, p in ((-0.006, -0.6), (0.0, 0.0), (0.0065, 0.6)):
            s = saw(mtof(m), n, d); place(out, s, 0, 1.0 / len(notes) / 3, p)
    dull, br = lp(out, cutoff_dull, 2), lp(out, cutoff_bright, 2)
    b = bright[int(t0 * SR):int(t0 * SR) + n, None] if bright is not None else 0.0
    y = dull * (1 - b) + br * b
    fade = np.minimum(1, np.minimum(np.arange(n) / (0.08 * SR), (n - np.arange(n)) / (0.12 * SR)))
    return y * fade[:, None] * gain
def pluck(f, dur=0.22):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = saw(f, n) * 0.6 + saw(f * 2, n, 0.003) * 0.25
    return lp(s * np.exp(-tt / 0.09), 2600)

mus = np.zeros((N, 2))
# brightness automation (0 = dull/muffled raw, 1 = open)
bright = (ramp(8.62, 10.9, 0.0, 0.35) + ramp(10.9, 18.3, 0, 0.45) + ramp(18.3, 18.35, 0, 0.2))
bright = np.clip(bright, 0, 1)
bright[int(27.0 * SR):] = np.clip(ramp(27.3, 28.4, 0.4, 0.85)[int(27.0 * SR):], 0, 1)

# progression (bars of 2 s from the drop grid): Am(add9) - F(maj7) - C - G(6)
PROG = [[45, 57, 60, 64, 71], [41, 57, 60, 64, 69], [48, 55, 60, 64, 67], [43, 55, 59, 62, 64]]
bar0 = DROP - 4 * 2.0 * 3  # 6.34: bar grid
# RAW drone 0..8.62 (Am add9, very dark)
mus += np.pad(chord_pad([45, 52, 57, 59, 64], 0.0, 8.9, 260, 600, None, 0.10), ((0, N - int(8.9 * SR)), (0, 0)))
# from 8.62: progression, filter opening
for bi in range(-1, 12):
    b0 = bar0 + bi * 2.0; b1 = b0 + 2.0
    if b1 <= 8.4 or b0 >= 27.0: continue
    s0, s1 = max(b0, 8.4), min(b1 + 0.1, 27.0)
    ch = PROG[(bi) % 4]
    g = 0.11 if s0 < 18.3 else 0.13
    place(mus, chord_pad(ch, s0, s1, 420, 4200, bright, g), s0)
# muffled heartbeat kick in RAW (every 1 s, quiet, low-passed)
for b in beats(0.84, 8.62, 1.0):
    place(mus, lp(kick(0.8), 180), b, 0.20)

# riser 8.62 -> 10.84
n = int((10.84 - 8.62) * SR); tt = np.arange(n) / SR
rz = hp(rng.standard_normal(n), 1500) * (tt / tt[-1]) ** 2.2 * 0.10
sw = np.sin(2 * np.pi * np.cumsum(200 + 900 * (tt / tt[-1]) ** 2) / SR) * (tt / tt[-1]) ** 2 * 0.05
place(mus, rz + sw, 8.62)

# groove 10.84 -> 17.84 (layers add per edit step)
for b in beats(10.84, 17.84):
    place(mus, kick(), b, 0.55 if b < 12.34 else 0.62)
for b in beats(12.34, 17.84, 0.25, 0.25 * 0):   # 8ths -> hats on offbeats
    if abs(((b - DROP) / 0.5) % 1) > 0.25: place(mus, hat(), b, 0.10, 0.25)
for b in beats(13.84, 17.84, 1.0, 0.5):
    place(mus, clap(), b, 0.28, -0.1)
ARP = [69, 72, 76, 79, 76, 72, 71, 74]
for i, b in enumerate(beats(13.84, 17.84, 0.125)):
    m = ARP[i % 8] + (0 if b < 16.34 else 12 * (i % 2))
    place(mus, pluck(mtof(m)), b, 0.07 * (0.7 + 0.3 * (i % 2)), 0.4 * np.sin(i * 0.7))
for b in beats(16.34, 17.84, 0.5, 0.25):
    place(mus, hat(True), b, 0.07, -0.3)
# bass from 10.84 (sidechained by the kick), root of the bar
bass = np.zeros(N)
for bi in range(0, 12):
    b0 = bar0 + bi * 2.0
    if b0 < 10.84 - 1e-6 or b0 >= 26.84: continue
    root = PROG[bi % 4][0] - 12 + 12
    n = int(2.0 * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * mtof(root) * tt) + 0.3 * np.sin(2 * np.pi * mtof(root) * 2 * tt)
    i0 = int(b0 * SR); bass[i0:i0 + n] += s[:max(0, min(n, N - i0))]
side = np.ones(N)
for b in beats(10.84, 26.84):
    i0 = int(b * SR); n = int(0.25 * SR); side[i0:i0 + n] = np.minimum(side[i0:i0 + n], 1 - 0.85 * np.exp(-np.arange(n) / SR / 0.07))
bass_g = ramp(10.84, 11.2, 0, 0.16) * (1 - ramp(17.8, 17.84, 0, 1)) + ramp(18.34, 18.36, 0, 0.22) * (1 - ramp(26.8, 26.84, 0, 1))
place(mus, lp(bass * side * bass_g, 400), 0)

# pre-drop: build riser 16.34 -> 17.84, then a breath (gap) with a reversed swell into the drop
n = int(1.5 * SR); tt = np.arange(n) / SR
place(mus, hp(rng.standard_normal(n), 2500) * (tt / tt[-1]) ** 2 * 0.09, 16.34)
n = int(0.5 * SR); sw = (lp(rng.standard_normal(n), 3000) * np.exp(-np.arange(n)[::-1] / SR / 0.18))[:]
place(mus, sw * 0.18, DROP - 0.5)
gap = 1 - ramp(17.80, 17.86, 0, 0.85) * (1 - ramp(18.30, 18.34, 0, 1))
mus *= gap[:, None]

# DROP 18.34 + montage groove to 26.84
place(mus, boom(), DROP, 0.75)
for b in beats(DROP, 26.84):
    place(mus, kick(1.1), b, 0.68)
for b in beats(DROP, 26.84, 1.0, 0.5):
    place(mus, clap(), b, 0.32, -0.1)
for b in beats(DROP, 26.84, 0.25):
    k = round((b - DROP) / 0.25)
    place(mus, hat(k % 4 == 2), b, 0.10 if k % 2 else 0.05, 0.3)
for i, b in enumerate(beats(DROP, 26.84, 0.125)):
    bi = int((b - bar0) // 2.0); ch = PROG[bi % 4]
    m = sorted(ch[1:])[i % 4] + 12
    place(mus, pluck(mtof(m), 0.18), b, 0.06, 0.5 * np.sin(i * 0.9))
# chord stabs on the montage cuts
for b in beats(20.34, 26.84, 1.0):
    bi = int((b - bar0) // 2.0)
    place(mus, chord_pad(PROG[bi % 4], 0, 0.28, 3000, 3000, None, 0.25) * np.exp(-np.arange(int(0.28 * SR)) / SR / 0.1)[:, None], b)
# stop + riser into blackout/logo
n = int(0.5 * SR); tt = np.arange(n) / SR
place(mus, (hp(rng.standard_normal(n), 3000) * (tt / tt[-1]) ** 3)[::1] * 0.08, 26.84)
# LOGO DROP 27.34: boom + wide sustained pad + slow pulse
place(mus, boom(), 27.34, 0.85)
lp_end = chord_pad([45, 52, 57, 60, 64, 71, 76], 27.34, D, 500, 2600, bright, 0.16)
fade = np.ones(len(lp_end)); k = int(1.6 * SR); fade[-k:] = np.linspace(1, 0, k) ** 1.5
place(mus, lp_end * fade[:, None], 27.34)
for b in beats(28.34, 31.84, 1.0):
    place(mus, lp(kick(0.9), 140), b, 0.25)
# shimmer on the domain
for i, b in enumerate(beats(29.34, 31.0, 0.25)):
    place(mus, pluck(mtof([76, 79, 83, 88][i % 4]), 0.4), b, 0.03, 0.6 * np.sin(i))

# reverb (stereo exponential noise IR), wetter on the logo
L = int(2.2 * SR); tt = np.arange(L) / SR
ir = np.stack([rng.standard_normal(L), rng.standard_normal(L)], 1) * np.exp(-tt / 0.55)[:, None]
ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum(0))
wet = np.stack([fftconvolve(mus[:, c], ir[:, c])[:N] for c in range(2)], 1)
wmix = 0.22 + 0.18 * ramp(27.0, 27.6, 0, 1)
mus = mus + wet * wmix[:, None]
# raw section overall level: quieter
lvl = 0.55 + ramp(8.62, 10.9, 0, 0.3) + ramp(10.9, 11.0, 0, 0.15)
mus *= lvl[:, None]
mus = np.tanh(mus * 1.1) / 1.1
os.makedirs("/dev/shm/pw/audio", exist_ok=True)
sf.write("/dev/shm/pw/audio/music.wav", mus.astype(np.float32), SR, subtype="FLOAT")
print("music ok", np.abs(mus).max())
