#!/usr/bin/env python3
"""v2 trailer score + cinematic sound design, synthesised in numpy (no samples). 120 BPM, A minor -> C major on the title.
  cold open   room tone, chalk ticks as the two lines write on, a low piano note; sub hit on "A business equals risk", hard cut
  syllabus    single piano motif + clock tick; the tick doubles and a riser builds as the exam paper fills
  cards       sub boom + taiko on every card, braam on the last one
  lessons     pulsing string ostinato, drums added lesson by lesson, tom fill + boom into every lesson card
  the drop    hard cut to digital silence; one piano note after "heart"; reverse swell under "gave up"
  montage     slam: full-size ostinato, drums, high strings; reverse swell into the title hit (C major), ring
  button      cut to a tick; final stab after "That's it."; piano + pad under the end card
Hits, risers and swells are part of the score (the client SFX pack has none); pack cues are placed separately by sfx.py.
-> /dev/shm/btb/a2/music.wav"""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
C = json.load(open(os.path.join(PROD, 'cues.json'))); K = C['clips']; SR = 48000; D = C['D']; N = int((D + 4) * SR); rng = np.random.default_rng(5)
BEAT = 0.5; E8 = BEAT / 2
bus = {k: np.zeros((N, 2)) for k in ('mel', 'str', 'drm', 'low', 'fx', 'dry')}
def put(b, x, t, pan=0.0, g=1.0):
    s = int(round(t * SR))
    if s < 0: x = x[-s:]; s = 0
    if s >= N: return
    n = min(len(x), N - s); l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); bus[b][s:s + n, 0] += x[:n] * g * l; bus[b][s:s + n, 1] += x[:n] * g * r
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def piano(m, dur=4.0, soft=1.0):
    f = mtof(m); t = tt(dur); x = sum(np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t) * (0.55 ** (k - 1)) * np.exp(-t * (0.7 + 0.55 * k) / soft) for k in range(1, 8) if f * k < 9000)
    a = int(0.008 * SR); x[:a] *= np.linspace(0, 1, a) ** 2; return x
def boom(g=1.0, dur=2.6, f0=38):
    t = tt(dur); f = f0 + 60 * np.exp(-t * 26); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.9) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * np.exp(-t * 5)
    return (x + 0.35 * lp(rng.normal(0, 1, len(t)), 900) * np.exp(-t * 9)) * np.minimum(1, t / 0.004) * g
def taiko(g=1.0, f0=72):
    t = tt(0.7); f = f0 + 55 * np.exp(-t * 30); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + 0.5 * bp(rng.normal(0, 1, len(t)), 150, 1800) * np.exp(-t * 28)) * g
def kick(g=1.0):
    t = tt(0.3); f = 48 + 80 * np.exp(-t * 40); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 13) + 0.1 * rng.normal(0, 1, len(t)) * np.exp(-t * 300)) * g
def snare(g=1.0):
    t = tt(0.3); return (bp(rng.normal(0, 1, len(t)), 900, 6000) * np.exp(-t * 22) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)) * g
def hat(g=1.0): t = tt(0.06); return bp(rng.normal(0, 1, len(t)), 7000, 13000) * np.exp(-t * 90) * g
def tick(g=1.0, hi=True):
    t = tt(0.05); return (bp(rng.normal(0, 1, len(t)), 2400 if hi else 1700, 5200 if hi else 3600) * np.exp(-t * 150) + 0.4 * np.sin(2 * np.pi * (2100 if hi else 1500) * t) * np.exp(-t * 220)) * g
def chalk(dur, g=1.0):
    """chalk on a board: scratchy band noise in short irregular strokes"""
    n = int(dur * SR); x = bp(rng.normal(0, 1, n), 2600, 7500); env = np.zeros(n); p = 0
    while p < n:
        L = int(rng.uniform(0.035, 0.11) * SR); s = np.hanning(L) ** 0.6 * rng.uniform(0.5, 1.0); env[p:p + L] += s[:max(0, min(L, n - p))]; p += L + int(rng.uniform(0.01, 0.07) * SR)
    return x * env * g
def stac(m, dur=0.2, bright=2600):
    f = mtof(m); t = tt(dur + 0.12); x = sum((np.sin(2 * np.pi * f * (1 + d) * k * t + rng.uniform(0, 6)) / k) for k in range(1, 9) for d in (-0.004, 0.004) if f * k < 7000)
    env = np.minimum(1, t / 0.012) * np.exp(-np.maximum(0, t - dur * 0.55) * 22); return lp(x, bright) * env
def sus(notes, dur, bright=1500, att=0.4, rel=0.6, vib=0.0):
    t = tt(dur); x = np.zeros(len(t))
    for m in notes:
        for d in (-0.07, 0.06):
            f = mtof(m + d) * (1 + vib * 0.004 * np.sin(2 * np.pi * 5.2 * t)); ph = 2 * np.pi * np.cumsum(f) / SR; x += sum(np.sin(k * ph + rng.uniform(0, 6)) / k ** 1.25 for k in range(1, 7))
    return lp(x, bright) * np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel) / len(notes)
def braam(dur=2.4, root=33, g=1.0):
    t = tt(dur); x = np.zeros(len(t))
    for m in (root, root + 12, root + 19, root + 24):
        for d in (-0.12, 0.0, 0.11):
            ph = 2 * np.pi * np.cumsum(np.full(len(t), mtof(m + d))) / SR; x += sum(np.sin(k * ph + rng.uniform(0, 6)) / k for k in range(1, 14))
    env = np.minimum(1, t / 0.05) * np.exp(-t * 1.3); return np.tanh(lp(x, 1100) * env * 0.5) * g
def riser(dur, g=1.0):
    n = int(dur * SR); u = np.arange(n) / n; x = rng.normal(0, 1, n + 600); y = np.zeros(n); B = 2400
    for i in range(0, n, B):
        fc = 400 * (22 ** u[i]); seg = bp(x[i:i + B + 600], fc * 0.7, min(fc * 1.6, 18000)); y[i:i + B] = seg[:len(y[i:i + B])]
    tone = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (u * 2)) / SR) * 0.25; return (y + tone) * u ** 2.4 * g
def swell(dur, notes=(45, 52, 57, 60, 64), g=1.0):
    """reverse swell: a decaying chord + noise, reversed"""
    t = tt(dur); x = sus(notes, dur, 2200, 0.01, 0.01) * np.exp(-t * 3.2) + 0.25 * bp(rng.normal(0, 1, len(t)), 500, 6000) * np.exp(-t * 4.5); return x[::-1] * g
CH = {'Am': [45, 57, 60, 64], 'F': [41, 57, 60, 65], 'C': [48, 55, 60, 64], 'G': [43, 55, 59, 62], 'Em': [40, 55, 59, 64]}
# ---------- 1. cold open
rt = lp(rng.normal(0, 1, int(6.6 * SR)), 380) * 0.5; rt *= np.minimum(1, tt(6.6) / 0.6); put('dry', rt, 0.0, g=0.10)
for i, t0 in enumerate(C['open']):
    put('dry', chalk(1.25 if i == 0 else 0.95, 0.5), t0, pan=-0.2 + 0.3 * i); put('dry', tick(0.5), t0 + (1.3 if i == 0 else 1.0), pan=0.2)
put('mel', piano(45, 5, 1.4) * 0.5 + piano(57, 5, 1.4) * 0.25, C['open'][0] - 0.1); put('mel', piano(52, 4, 1.4) * 0.4, C['open'][1] - 0.05)
put('fx', riser(0.9, 0.5), K['risk']['t'] - 0.9)
put('low', boom(1.0), K['risk']['t']); put('drm', taiko(0.9, 60), K['risk']['t']); put('mel', piano(33, 4) * 0.6 + piano(45, 4) * 0.4, K['risk']['t'])
# ---------- 2. syllabus: piano motif + clock
MOT = [(0, 76), (1, 72), (2, 69), (3, 71), (4, 72), (6, 69)]           # E5 C5 A4 B4 C5 . A4 (beats)
t0 = C['syl']; nb = int((C['exam'] - t0) / (4 * BEAT)) + 1
for b in range(nb):
    bt = t0 + b * 4 * BEAT; ch = ['Am', 'F', 'C', 'G'][b % 4]
    if b % 2 == 0:
        for (o, m) in MOT:
            if bt + o * BEAT < C['exam']: put('mel', piano(m, 3.0, 1.2) * 0.34, bt + o * BEAT, pan=0.15)
    put('mel', piano(CH[ch][0], 4.0, 1.5) * 0.3, bt, pan=-0.2); put('str', sus([CH[ch][0], CH[ch][0] + 12], 4 * BEAT + 0.5, 600) * (0.10 + 0.02 * b), bt - 0.2)
    for i in range(4):
        if bt + i * BEAT < C['exam']: put('dry', tick(0.16, i % 2 == 0), bt + i * BEAT, pan=0.3 if i % 2 else -0.3)
t = C['exam']; i = 0; step = BEAT / 2
while t < C['exam_end'] - 0.02:                                          # the clock doubles, then doubles again
    u = (t - C['exam']) / (C['exam_end'] - C['exam']); put('dry', tick(0.2 + 0.22 * u, i % 2 == 0), t, pan=0.3 if i % 2 else -0.3); t += step if u < 0.5 else step / 2; i += 1
put('fx', riser(C['exam_end'] - C['exam'] - 0.1, 0.75), C['exam'] + 0.1); put('str', sus([45, 52, 57], C['exam_end'] - C['exam'], 900, 1.6, 0.05) * 0.3, C['exam'])
# ---------- 3. trailer cards
for i, cd in enumerate(C['cards']):
    big = i == 3; put('low', boom(1.0 if big else 0.85, 3.2 if big else 1.6), cd['t']); put('drm', taiko(1.0, 66 - 4 * i), cd['t']); put('drm', snare(0.25), cd['t'])
    if big: put('str', braam(2.6, 33, 0.9), cd['t']); put('mel', piano(33, 4) * 0.5, cd['t'])
    else: put('str', braam(0.9, 33 + [0, 3, 5][i], 0.42), cd['t'])
c3 = C['cards'][3]['t']; w0 = K['why']['t']
for j in range(int((c3 - w0) / E8)): put('str', stac(45 if j % 2 == 0 else 57, 0.13, 1500) * (0.10 + 0.012 * j), w0 + j * E8)        # the ostinato wakes up under Jana
put('fx', riser(1.5, 0.7), c3 - 1.5)
for j in range(4): put('drm', taiko(0.4 + 0.15 * j, 80 - 6 * j), c3 - (4 - j) * E8 / 1)
# ---------- 4. lessons: ostinato + drums, building
PAT = [0, 0, 1, 0, 2, 0, 1, 0]; PROG = ['Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'Em']
g0 = C['g_less']; g1 = C['lessons'][3]['t']; Ls = C['lessons']
def level(t): return sum(1 for l in Ls[:3] if t >= l['t'])                   # 1..3
nb = int(round((g1 - g0) / (4 * BEAT)))
for b in range(nb + 1):
    bt = g0 + b * 4 * BEAT; ch = PROG[b % 8]; tones = CH[ch][1:]
    if bt >= g1: break
    put('str', sus([CH[ch][0], CH[ch][0] + 12], min(4 * BEAT, g1 - bt) + 0.1, 700, 0.15, 0.15) * 0.34, bt)
    for i in range(8):
        t = bt + i * E8
        if t >= g1 - 0.01: break
        L = level(t); acc = 1.0 if i % 4 == 0 else 0.75
        put('str', stac(tones[PAT[i]] - 12, 0.14, 2000 + 500 * L) * 0.30 * acc, t, pan=-0.3)
        if L >= 2: put('str', stac(tones[PAT[i]], 0.12, 3000) * 0.20 * acc, t, pan=0.3)
        if L >= 3: put('str', stac(tones[PAT[(i + 2) % 8]] + 12, 0.1, 3600) * 0.13 * acc, t, pan=0.1)
        if i % 2 == 0 and (L >= 2 or i % 4 == 0): put('drm', kick(0.8), t)
        if L >= 2: put('drm', hat(0.22 if i % 2 else 0.1), t, pan=0.25)
        if L >= 3 and i in (2, 6): put('drm', snare(0.4), t, pan=-0.1)
for li, l in enumerate(Ls[:4]):
    put('low', boom(0.8 + 0.06 * li, 1.8), l['t']); put('drm', taiko(0.9, 62), l['t']); put('dry', tick(0.5), l['t'] + 0.02)
    if li > 0:
        for j in range(3): put('drm', taiko(0.45 + 0.15 * j, 92 - 10 * j), l['t'] - (3 - j) * E8 / 2, pan=(-0.3, 0.0, 0.3)[j])
        put('fx', swell(0.5, g=0.5), l['t'] - 0.5)
# ---------- 5. the drop (digital silence is enforced after the bus mix), one piano note
put('mel', piano(69, 5.0, 1.6) * 0.5 + piano(76, 5.0, 1.6) * 0.22 + piano(57, 5.0, 1.6) * 0.2, C['note'])
put('fx', swell(1.5, g=0.9), C['slam'] - 1.5)
# ---------- 6. montage at full size
s0 = C['slam']; s1 = C['title']; put('low', boom(1.0, 3.0), s0); put('drm', taiko(1.0, 58), s0); put('str', braam(1.6, 33, 0.6), s0)
PM = ['Am', 'F', 'C', 'G']; nb = int((s1 - s0) / (4 * BEAT)) + 1
for b in range(nb):
    bt = s0 + b * 4 * BEAT; ch = PM[b % 4]; tones = CH[ch][1:]
    if bt >= s1: break
    dur = min(4 * BEAT, s1 - bt)
    put('str', sus([CH[ch][0], CH[ch][0] + 12], dur + 0.1, 800, 0.05, 0.1) * 0.42, bt); put('str', sus([tones[0] + 12, tones[1] + 12, tones[2] + 12], dur + 0.1, 2600, 0.2, 0.1, vib=1) * (0.24 + 0.05 * b), bt, pan=0.2)
    for i in range(8):
        t = bt + i * E8
        if t >= s1 - 0.01: break
        acc = 1.0 if i % 4 == 0 else 0.78
        put('str', stac(tones[PAT[i]] - 12, 0.14, 3200) * 0.34 * acc, t, pan=-0.3); put('str', stac(tones[PAT[i]], 0.12, 3600) * 0.24 * acc, t, pan=0.3); put('str', stac(tones[PAT[(i + 2) % 8]] + 12, 0.1, 4200) * 0.15 * acc, t)
        if i % 2 == 0: put('drm', kick(0.95), t)
        if i in (2, 6): put('drm', snare(0.55), t, pan=-0.1)
        put('drm', hat(0.26 if i % 2 else 0.12), t, pan=0.25); put('drm', hat(0.1), t + E8 / 2, pan=0.3)
    put('mel', piano([76, 77, 79, 79][b % 4], 2.5) * 0.3, bt, pan=0.1); put('mel', piano([72, 72, 76, 74][b % 4], 2.5) * 0.24, bt + 2 * BEAT, pan=-0.1)
put('fx', swell(1.6, (48, 55, 60, 64, 67), 1.0), s1 - 1.6); put('fx', riser(2.0, 0.6), s1 - 2.0)
for j in range(6): put('drm', taiko(0.4 + 0.1 * j, 96 - 7 * j), s1 - (6 - j) * E8 / 2, pan=(-0.3, 0.3)[j % 2])
# ---------- title hit: C major, ring
te = C['title_end']; put('low', boom(1.1, 4.0, 34), s1); put('drm', taiko(1.0, 55), s1); put('drm', snare(0.4), s1); put('str', braam(3.4, 36, 1.0), s1)
put('str', sus([36, 48, 55, 60, 64, 67, 72], te - s1 + 0.6, 2400, 0.03, 1.0, vib=1) * 0.75, s1); put('fx', bp(rng.normal(0, 1, int(2.5 * SR)), 2500, 11000) * np.exp(-tt(2.5) * 2.2) * 0.3, s1)
for o, m in ((0, 84), (1, 79), (2, 76), (3, 79), (4, 84)): put('mel', piano(m, 3.5) * 0.3, s1 + 0.5 + o * BEAT, pan=0.2 - 0.1 * o)
# ---------- 7. button + v3 ending: stab after "That's it." -> piano under the tagline -> the score resolves on the BTB logo
#              -> glassy shimmer / chimes as the POWER mark forms -> pad + slow bells to the end
def bell(m, dur=3.5, g=1.0):
    f = mtof(m); t = tt(dur); x = sum(a * np.sin(2 * np.pi * f * r * t + ph) * np.exp(-t * d) for r, a, d, ph in ((1.0, 1.0, 1.6, 0), (2.76, 0.42, 2.6, 1.0), (5.40, 0.22, 4.2, 2.0), (8.93, 0.10, 6.5, 0.5)) if f * r < 16000)
    return x * np.minimum(1, t / 0.003) * g
def shimmer(dur, g=1.0):
    t = tt(dur); x = bp(rng.normal(0, 1, len(t)), 5000, 13000) * (0.5 + 0.5 * np.sin(2 * np.pi * 7.0 * t)) ; env = np.minimum(1, t / (dur * 0.55)) * np.minimum(1, (dur - t) / (dur * 0.4)); return x * env * g
l5 = Ls[4]['t']; put('low', boom(0.7, 1.2), l5); put('dry', tick(0.6), l5 + 0.02)
e0 = K['start']['end'] + 0.06; LA = C['logoA']; LK = C['lock']; G = C['glass']
put('low', boom(0.9, 2.4, 34), e0); put('drm', taiko(0.9, 58), e0); put('str', braam(1.2, 31, 0.45), e0)            # stab (on G: leaves the door open)
put('str', sus([43, 55, 59, 62], LA - e0 + 0.2, 1300, 0.2, 0.5) * 0.42, e0 + 0.05)                                   # G pedal under the tagline
for o, m in ((0, 74), (1, 71), (2, 67), (3, 71)):
    if e0 + 0.45 + o * BEAT < LA - 0.2: put('mel', piano(m, 2.5, 1.2) * 0.32, e0 + 0.45 + o * BEAT, pan=0.15)
put('fx', swell(0.9, (48, 55, 60, 64, 67), 0.6), LA - 0.9)
put('low', boom(0.95, 3.2, 33), LA); put('drm', taiko(0.7, 55), LA)                                                    # resolution: C major on the BTB logo
put('str', sus([36, 48, 55, 60, 64, 67], D - LA + 0.3, 1700, 0.05, 2.2, vib=1) * 0.62, LA)
for o, m in ((0, 84), (1, 79), (2, 76), (3, 72), (4, 76), (5, 79)):
    if LA + 0.1 + o * BEAT < LK: put('mel', piano(m, 3.5, 1.2) * 0.34, LA + 0.1 + o * BEAT, pan=0.2 - 0.08 * o)
g0 = LK + G['form0']; g1 = LK + G['form1']                                                                              # the glass forms: shimmer + rising chimes
put('fx', shimmer(g1 - g0 + 0.5, 0.16), g0 - 0.1)
for i, m in enumerate((84, 88, 91, 95, 96)): put('mel', bell(m, 3.2, 0.11 + 0.012 * i), g0 + 0.1 + i * (g1 - g0 - 0.2) / 5, pan=(-0.4, 0.3, -0.2, 0.4, 0.0)[i])
put('mel', bell(96, 4.5, 0.2) + bell(100, 4.5, 0.12) + bell(103, 4.5, 0.09), g1 + 0.02); put('mel', piano(72, 4.0, 1.4) * 0.3 + piano(60, 4.0, 1.4) * 0.25, g1 + 0.02)   # the bead drops in
t = LK + G['sw1']; i = 0
while t < D - 0.8: put('mel', bell((91, 96, 88, 95)[i % 4], 3.0, 0.07), t, pan=(-0.3, 0.3)[i % 2]); put('fx', shimmer(0.9, 0.05), t - 0.1); t += G['loop']; i += 1   # one soft bell per light sweep
# ---------- bus mix
ir_t = tt(2.8); ir = rng.normal(0, 1, (len(ir_t), 2)) * np.exp(-ir_t * 2.6)[:, None]; ir = sosfilt(butter(2, [200, 7000], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
send = bus['mel'] + 0.5 * bus['str'] + 0.35 * bus['drm'] + 0.6 * bus['fx']
wet = np.stack([fftconvolve(send[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
mix = bus['mel'] * 0.9 + bus['str'] * 0.8 + bus['drm'] * 0.85 + bus['low'] * 0.9 + bus['fx'] * 0.7 + bus['dry'] * 0.9 + wet * 0.30
mix = sosfilt(butter(2, 24, 'high', fs=SR, output='sos'), mix, axis=0)
def gate(t_off, t_on, fo=0.04, fi=0.004, keep=None):
    """hard cut to digital silence between t_off and t_on (optionally re-adding a dry element afterwards)"""
    a, b = int(t_off * SR), int(t_on * SR); f = int(fo * SR); mix[a:a + f] *= np.linspace(1, 0, f)[:, None]; mix[a + f:b] = 0
gate(C['black1'] + 0.02, C['syl'] - 0.02)                                  # cut to black after the cold-open line
gate(C['drop'], C['note'] - 0.01)                                           # the drop: nothing under the two emotional lines
# the piano note and the reverse swell live after the gate; rebuild them cleanly on top of silence
tail = np.zeros((N, 2)); bus2 = {'mel': np.zeros((N, 2)), 'fx': np.zeros((N, 2))}
gate(l5 + 0.9, e0 - 0.02, fo=0.25)                                          # button: Anna's line is dry
mix = np.tanh(mix * 0.9) / 0.9; mix = mix[:int(D * SR)]; fo = int(1.6 * SR); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.3)[:, None]
mix /= np.abs(mix).max() / 0.85
sf.write(A2 + 'music.wav', mix.astype(np.float32), SR, subtype='PCM_24'); print('music3 ok, D =', D)
