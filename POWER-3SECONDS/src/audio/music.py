#!/usr/bin/env python3
"""POWER "THREE SECONDS": original cinematic score, synthesised in numpy (no samples, no loops).
Keyed to production/cues.json (video seconds):
  0 .. One      a ticking clock IS the rhythm (tick/tock every 0.5 s, 120 BPM), sub drone, tension riser
  One/Two/Three three huge hits (sub drop + crack + metal + long tail) exactly on the count words
  Gone          hard cut to dead silence (nothing until the swell)
  Unless        reverse swell into it, then a frozen shimmer (time stopped) + low pulse
  build         snare roll + riser + rising filter into "At POWER"
  At POWER      drop: 128 BPM drive (kick, sub bass, clap, hats, dark stabs); accents on HOOKS / MOVES / COMPOUNDS
  For creators  second drop, fuller
  Stop          drive cuts; the clock returns, slowed, under the flip; ticking restarts with the sand
  end card      final hit + warm resolving chord, tail to silence
-> assets/audio/music.wav (48 kHz stereo)."""
import json, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = json.load(open(os.path.join(R, 'production/cues.json')))['cues']
SR, DUR = 48000, C['duration']
N = int(DUR * SR)
L = np.zeros(N); Rt = np.zeros(N)
rng = np.random.default_rng(3)
S = lambda t: int(round(t * SR))

def add(x, at, gl=1.0, gr=None, end=None):
    gr = gl if gr is None else gr
    a = S(at); b = min(N, a + len(x))
    if end is not None: b = min(b, S(end))
    if a >= N or b <= a: return
    L[a:b] += x[:b - a] * gl; Rt[a:b] += x[:b - a] * gr
def lp(x, fc, o=2): return sosfilt(butter(o, min(fc, SR * 0.45) / (SR / 2), 'low', output='sos'), x)
def hp(x, fc, o=2): return sosfilt(butter(o, fc / (SR / 2), 'high', output='sos'), x)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)
def T(d): return np.arange(int(d * SR)) / SR
def rev_ir(d=2.6, decay=2.2, seed=1):
    r = np.random.default_rng(seed); t = T(d)
    return (r.standard_normal(len(t)) * np.exp(-t * decay)) * 0.02
IR_L, IR_R = rev_ir(seed=1), rev_ir(seed=2)
def verb(x, wet=0.35):
    return x * (1 - wet) + fftconvolve(x, IR_L)[:len(x)] * wet, x * (1 - wet) + fftconvolve(x, IR_R)[:len(x)] * wet

# ---------- instruments ----------
def tick(hi=True):
    t = T(0.09)
    f = 3200 if hi else 2400
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 90) + bp(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 160) * 0.8
    w = np.sin(2 * np.pi * (900 if hi else 700) * t) * np.exp(-t * 60) * 0.5  # woody body
    return (x + w) * 0.32
def hit(scale=1.0):
    t = T(3.2)
    f = 34 + 48 * np.exp(-t * 9)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    crack = hp(rng.standard_normal(len(t)), 900) * np.exp(-t * 24)
    metal = sum(np.sin(2 * np.pi * fr * t + k) * np.exp(-t * (3 + k)) for k, fr in enumerate([181, 347, 523, 811, 1163])) * 0.12
    body = lp(rng.standard_normal(len(t)), 260) * np.exp(-t * 5) * 1.6
    x = np.tanh((sub * 1.5 + crack * 0.5 + metal + body) * 1.3) * scale
    return x
def kick():
    t = T(0.45); f = 44 + 120 * np.exp(-t * 30)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + hp(rng.standard_normal(len(t)) * np.exp(-t * 350), 2500) * 0.25
    return np.tanh(x * 1.7) * 0.9
def clap():
    t = T(0.35); n = bp(rng.standard_normal(len(t)), 900, 7000)
    e = sum(np.exp(-np.maximum(0, t - d) * 60) * (t >= d) for d in (0, 0.009, 0.019)) + np.exp(-t * 14) * 0.6
    return np.tanh(n * e * 1.2) * 0.42
def hat(open_=False):
    t = T(0.25 if open_ else 0.06); return hp(rng.standard_normal(len(t)), 7000) * np.exp(-t * (14 if open_ else 70)) * 0.22
def saw(f, d, det=0.006, voices=5):
    t = T(d); x = np.zeros(len(t))
    for v in range(voices):
        ff = f * (1 + det * (v - (voices - 1) / 2))
        x += 2 * ((t * ff + v * 0.13) % 1) - 1
    return x / voices
def pad(freqs, d, cutoff=900, att=1.5, rel=1.5):
    x = sum(saw(f, d, 0.004, 4) for f in freqs) / len(freqs)
    x = lp(x, cutoff, 2)
    t = T(d); e = np.minimum(1, t / att) * np.minimum(1, (d - t) / rel)
    return x * e
def noise_riser(d, f0=400, f1=9000, p=2.0):
    t = T(d); n = rng.standard_normal(len(t)); out = np.zeros(len(t)); seg = int(0.05 * SR)
    for i in range(0, len(t), seg):
        u = i / len(t); fc = f0 * (f1 / f0) ** u
        out[i:i + seg] = bp(n[max(0, i - 2048):i + seg], fc * 0.7, min(fc * 1.4, 20000))[-len(n[i:i + seg]):]
    return out * (t / d) ** p * 0.5
def midi(m): return 440 * 2 ** ((m - 69) / 12)

one, two, three, gone, unless, at = C['one'], C['two'], C['three_count'], C['gone'], C['unless'], C['at_power']
stop, back_end, end, dur = C['stop'], C['power_end'] - 0.31, C['power_end'] - 0.31, DUR
back = stop - 0.13

# ---------- 1. hook: the clock is the rhythm ----------
t0 = 0.30
k = 0
while t0 + k * 0.5 < one - 0.05:
    tt = t0 + k * 0.5
    g = 0.65 + 0.35 * min(1, tt / 3)
    add(tick(k % 2 == 0), tt, g * 0.95, g * 0.8)
    k += 1
# heartbeat sub pulse on every second beat once the VO starts
for tt in np.arange(1.30, one - 0.3, 1.0):
    t = T(0.5); x = np.sin(2 * np.pi * np.cumsum(38 + 30 * np.exp(-t * 20)) / SR) * np.exp(-t * 9) * 0.55
    add(x, tt)
drone = pad([midi(33), midi(40), midi(45)], one - 0.2, cutoff=420, att=2.0, rel=0.2) * 0.55
add(drone, 0.2, 0.9, 0.85)
add(noise_riser(2.0, 300, 6000, 2.5) * 0.7, one - 2.0, 0.8, 0.9)
# three huge hits (stereo verb); each cut so nothing rings into "Gone"
for i, h in enumerate([one, two, three]):
    x = hit(1.0 + 0.12 * i)
    l, r = verb(x, 0.3)
    nxt = [two, three, gone][i]
    add(l, h - 0.004, 1.0, 0, end=nxt - 0.012); add(r, h - 0.004, 0, 1.0, end=nxt - 0.012)
    # rising tone between counts (tension)
    d = nxt - h
    t = T(d); f = midi(45 + 3 * i) * (1 + 0.06 * t / d)
    add(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.2) * 0.09, h, end=nxt - 0.012)
# "Gone": dead silence: hard gate everything from gone-0.012 until the swell
gate_a, gate_b = S(gone - 0.012), S(unless - 1.1)
L[gate_a:gate_b] = 0; Rt[gate_a:gate_b] = 0

# ---------- 2. reverse swell into "Unless" + frozen shimmer ----------
sw = hit(0.9)[:S(1.1)][::-1]
sw = sw * np.linspace(0, 1, len(sw)) ** 2
l, r = verb(sw, 0.5)
add(l, unless - 1.1, 0.9, 0); add(r, unless - 1.1, 0, 0.9)
add(noise_riser(1.1, 2000, 12000, 3.0) * 0.6, unless - 1.1, 0.5, 0.7)
t = T(at - unless)
shim = sum(np.sin(2 * np.pi * f * t + i) * (0.6 + 0.4 * np.sin(t * (1.3 + i * 0.4))) for i, f in enumerate([midi(81), midi(84), midi(88), midi(93)])) / 4
add(shim * np.minimum(1, t / 0.05) * 0.10, unless, 0.8, 1.0)
t = T(0.6); add(np.sin(2 * np.pi * np.cumsum(30 + 40 * np.exp(-t * 12)) / SR) * np.exp(-t * 4) * 0.8, unless)
add(pad([midi(33), midi(45), midi(52)], at - unless, cutoff=600, att=0.4, rel=0.05) * 0.35, unless)
# low pulse while frozen (half-time, every 0.9375 s), then build: snare roll accelerating into the drop
for tt in np.arange(unless + 0.47, C['its'] + 0.3, 0.9375):
    add(kick() * 0.45, tt)
roll_a = C['its'] + 0.45
k, tt = 0, roll_a
while tt < at - 0.03:
    p = (tt - roll_a) / (at - roll_a)
    add(clap() * (0.15 + 0.5 * p), tt, 0.9, 1.0)
    tt += 0.235 * (1 - p) ** 1.3 + 0.03
add(noise_riser(at - roll_a, 300, 11000, 2.2), roll_a, 0.9, 1.0, end=at)
t = T(at - roll_a); f = midi(45) * 2 ** (t / (at - roll_a) * 1.0)
add(np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / (at - roll_a)) ** 2 * 0.12, roll_a, end=at)

# ---------- 3. the drive (128 BPM from "At POWER") ----------
B = 60 / 128
prog_chords = [(57, 60, 64), (53, 57, 60), (55, 59, 62), (52, 55, 59)]   # Am  F  G  Em
bass_roots = [45, 41, 43, 40]
drop2 = C['for'] - 0.0
def drive(a, b, full):
    nb = int((b - a) / B + 1e-6)
    for i in range(nb):
        tt = a + i * B
        if tt >= b - 0.01: break
        bar = i // 4
        add(kick(), tt)
        if i % 4 in (1, 3): add(clap() * (1.0 if full else 0.85), tt, 0.95, 1.0)
        for j in range(2 if not full else 4):
            th = tt + j * B / (2 if not full else 4)
            if th < b: add(hat(j % 2 == 1 and full) * (0.8 if j % 2 else 0.5), th, 0.7, 1.0)
        # sub bass on 8ths, sidechain-ish envelope
        root = midi(bass_roots[bar % 4] - 12)
        for j in range(2):
            ts = tt + j * B / 2
            if ts >= b: break
            t = T(B / 2); e = np.minimum(1, t / 0.06) * np.exp(-t * 3)
            x = np.tanh((np.sin(2 * np.pi * root * t) + 0.3 * np.sin(4 * np.pi * root * t)) * 1.6) * e * 0.42
            add(x, ts)
        if i % 4 == 0:
            ch = prog_chords[bar % 4]
            d = min(4 * B, b - tt)
            st = lp(sum(saw(midi(m), d, 0.008, 5) for m in ch) / 3, 1400 if full else 900) * np.exp(-T(d) * 1.8) * (0.22 if full else 0.18)
            l, r = verb(st, 0.35)
            add(l, tt, 1, 0); add(r, tt, 0, 1)
drive(at, drop2, False)
drive(drop2, back - 0.02, True)
# downbeat booms on the drops and accents on the keywords
for tt, g in [(at, 1.0), (drop2, 0.8)]:
    l, r = verb(hit(0.75), 0.3); add(l[:S(1.6)], tt, 1, 0); add(r[:S(1.6)], tt, 0, 1)
for kw in ['hooks', 'moves', 'compounds']:
    t = T(0.9); x = hp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 6) * 0.18 + np.sin(2 * np.pi * midi(81) * t) * np.exp(-t * 5) * 0.08
    add(x, C[kw] - 0.02, 0.8, 1.0)
add(noise_riser(1.2, 500, 9000, 2.4) * 0.8, drop2 - 1.2, 0.9, 1.0, end=drop2)
# hard stop on "Stop": cut everything at the cut back to the hourglass
L[S(back - 0.01):] = 0; Rt[S(back - 0.01):] = 0

# ---------- 4. the flip: low drone, clock returns slowed, ticking restarts with the sand ----------
add(pad([midi(33), midi(40)], end - back + 0.3, cutoff=350, att=0.3, rel=0.4) * 0.5, back)
t = T(0.8); add(np.sin(2 * np.pi * np.cumsum(32 + 30 * np.exp(-t * 10)) / SR) * np.exp(-t * 3) * 0.7, back)
for k, tt in enumerate(np.arange(back + 0.25, back + 1.7, 0.75)):   # slowed clock during the slow-motion flip
    add(lp(tick(k % 2 == 0), 2500) * 0.8, tt, 0.8, 0.7)
restart = back + 1.85
for k, tt in enumerate(np.arange(restart, end - 0.05, 0.25)):         # time restarts: ticking, double speed
    add(tick(k % 2 == 0) * 0.9, tt, 0.9, 0.8)

# ---------- 5. end card: final hit + resolving chord ----------
l, r = verb(hit(1.05), 0.4); add(l, end, 1, 0); add(r, end, 0, 1)
d = dur - end
for m, g in [(45, 0.2), (52, 0.16), (57, 0.16), (60, 0.12), (64, 0.12), (69, 0.08)]:
    x = lp(saw(midi(m), d, 0.005, 4), 1600) * g
    t = T(d); x *= np.minimum(1, t / 0.4) * np.clip((dur - 0.3 - (end + t)) / 2.5, 0, 1)
    l, r = verb(x, 0.45); add(l, end, 0.9, 0.2); add(r, end, 0.2, 0.9)
t = T(d); add(np.sin(2 * np.pi * midi(33) * t) * np.minimum(1, t / 0.3) * np.clip((dur - 0.3 - (end + t)) / 2.5, 0, 1) * 0.3, end)

out = np.stack([L, Rt], 1)
out /= np.max(np.abs(out)) + 1e-9
out *= 0.8
os.makedirs(os.path.join(R, 'assets/audio'), exist_ok=True)
sf.write(os.path.join(R, 'assets/audio/music.wav'), out.astype(np.float32), SR)
print('music ok', out.shape[0] / SR, 's')
