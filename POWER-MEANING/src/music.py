#!/usr/bin/env python3
"""Original score, numpy only, no samples. World A: a parody of stock "inspiring launch" music, cut dead with the decoy; its thin ghost
returns under the wall (same stab on every "Same") and dies before "And you felt nothing" (silence). World B: a low pulse under the waste,
a warm pad from the second take of the footage, deep hits on Curiosity / Recognition / Meaning (the pack has no hits or risers: they are
written here), a build through the claim, and a resolve on the mark. -> /dev/shm/pm/audio/music.wav"""
import os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import SHM
from times import *
SR = 48000; N = int((D + 4) * SR); rng = np.random.default_rng(5)
L = np.zeros(N); Rt = np.zeros(N); send = np.zeros((N, 2))
def add(x, t, g=1.0, pan=0.0, rev=0.25):
    i = int(t * SR); n = min(len(x), N - i)
    if n <= 0 or i < 0: return
    l = g * np.cos((pan + 1) * np.pi / 4); r = g * np.sin((pan + 1) * np.pi / 4)
    L[i:i + n] += x[:n] * l; Rt[i:i + n] += x[:n] * r; send[i:i + n, 0] += x[:n] * l * rev; send[i:i + n, 1] += x[:n] * r * rev
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def saw(m, dur, cut=2500, det=(-.09, 0, .08, .13)):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k, dt in enumerate(det): y += 2 * ((hz(m + dt) * t + .23 * k) % 1.0) - 1
    return lp(y / len(det), cut)
def env(n, a, r): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.minimum(1, (n / SR - t) / r).clip(0)
def kick(f0=120, f1=45, dur=.28):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / .035); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .09) * np.minimum(1, t / .002)
def boom(dur=2.4, f1=34):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + 70 * np.exp(-t / .05); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .55)
    return (y + .35 * lp(rng.standard_normal(n), 300) * np.exp(-t / .12)) * np.minimum(1, t / .003)
def sub(dur=1.6, f=40):
    n = int(dur * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * f * t) * np.exp(-t / (dur / 3)) * np.minimum(1, t / .006)
def impact(dur=.9):
    n = int(dur * SR); t = np.arange(n) / SR; return lp(rng.standard_normal(n), 2400) * np.exp(-t / .11) * np.minimum(1, t / .002)
def swell(m_, dur):
    n = int(dur * SR); t = np.arange(n) / SR; y = sum(saw(m_ + o, dur, 400 + 5200 * 1.0) for o in (0, 7, 12)) / 3; e = (t / dur) ** 2.5
    cut = lp(y, 900) * (1 - t / dur) + y * (t / dur); return cut * e
def riser(dur, f0=300, f1=7000):
    n = int(dur * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); y = np.zeros(n); B = 2048
    for i in range(0, n, B):
        k = i / n; fc = f0 * (f1 / f0) ** k; y[i:i + B] = sosfilt(butter(2, [fc * .7, min(fc * 1.4, 20000)], 'band', fs=SR, output='sos'), x[max(0, i - B):i + B])[-len(x[i:i + B]):]
    return y * (t / dur) ** 2
def piano(m, dur=5.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m); y = np.zeros(n)
    for h in range(1, 10): y += np.sin(2 * np.pi * f * h * np.sqrt(1 + .0004 * h * h) * t) * np.exp(-t * (.5 + .35 * h)) / h ** 1.2
    return y * np.minimum(1, t / .006)
def pluck(m, dur=.5):
    n = int(dur * SR); t = np.arange(n) / SR; return lp(saw(m, dur, 1800, (0, .07)), 1400) * np.exp(-t / .12) * np.minimum(1, t / .003)
def pad(notes, a, b, g=1.0, att=1.2, rel=2.0, cut=900):
    dur = b - a + rel; n = int(dur * SR); t = np.arange(n) / SR
    e = np.minimum(1, t / att) ** 1.5 * np.where(t > b - a, np.exp(-(t - (b - a)) / (rel / 3.2)), 1.0)
    for j, m in enumerate(notes): add(saw(m, dur, cut) * e * (1 + .05 * np.sin(2 * np.pi * .21 * t + m)), a, .05 * g, (-.5 + j / max(1, len(notes) - 1)) * .9, .5)
# ---------- WORLD A: "inspiring launch" parody, 128 bpm, I-V-vi-IV, four-on-the-floor, riser; cut dead at CUT
b = 60 / 128; A0 = len(L)
CH = [(60, 64, 67, 72), (55, 59, 62, 67), (57, 60, 64, 69), (53, 57, 60, 65)]
def worldA(t0, t1, g, thin=False):
    k = 0; t = t0
    while t < t1:
        c = CH[(k // 2) % 4]
        for m in c:
            x = saw(m + 12, b * .9, 5200) * env(int(b * .9 * SR), .01, .12); x = hp(x, 900) if thin else x
            add(x, t, .11 * g, (m % 5 - 2) * .2, .3)
        if not thin: add(kick(), t, .55 * g, 0, .02); add(saw(c[0] - 24, b * .9, 300) * env(int(b * .9 * SR), .01, .1), t, .35 * g, 0, 0)
        hh = hp(rng.standard_normal(int(.04 * SR)), 7000) * np.exp(-np.arange(int(.04 * SR)) / SR / .01); add(hh, t + b / 2, (.05 if thin else .12) * g, .3, .1)
        k += 1; t += b
worldA(0.0, CUT, 1.0); add(riser(CUT - .1), 0.05, .14, 0, .2)
iC = int(CUT * SR); 
# ---------- everything after the cut is built on separate buses so the cut can be absolute
LA, RA, SA = L.copy(), Rt.copy(), send.copy(); f = 96
for z in (LA, RA): z[iC - f:iC] *= np.linspace(1, 0, f); z[iC:] = 0
SA[iC - f:iC] *= np.linspace(1, 0, f)[:, None]; SA[iC:] = 0
L[:] = 0; Rt[:] = 0; send[:] = 0
# the ghost of the same track under the wall, thin, growing; the identical stab on each "Same"; dead before "And you felt nothing"
G0, G1 = WALL0, P(6)['s'] - .12
worldA(G0, G1 - .05, .42, thin=True)
for s in SAME:
    for m in CH[0]: add(saw(m + 12, .3, 5200) * env(int(.3 * SR), .004, .2), s, .13, (m % 5 - 2) * .2, .2)
    add(kick(), s, .5, 0, .02)
i0, i1 = int(G0 * SR), int(G1 * SR); rampg = np.linspace(.35, 1, i1 - i0)
for z in (L, Rt): z[i0:i1] *= rampg; z[i1 - 96:i1] *= np.linspace(1, 0, 96); z[i1:] = 0
send[i0:i1] *= rampg[:, None]; send[i1 - 96:i1] *= np.linspace(1, 0, 96)[:, None]; send[i1:] = 0
# ---------- WORLD B
# waste: low drone + a dry pulse; a falling tone as most of it disappears
pad((26, 38), P(7)['s'], TA + .2, 1.3, att=.8, rel=1.5, cut=260)
t = P(7)['s'] + .1
while t < on(10, 4): add(kick(70, 42, .2), t, .16, 0, .05); add(pluck(62, .3), t + .25, .05, .3, .5); t += .5
n = int(1.2 * SR); tt = np.arange(n) / SR; add(np.sin(2 * np.pi * np.cumsum(hz(74) * 2 ** (-tt * 1.2)) / SR) * np.exp(-tt / .5) * np.minimum(1, tt / .02), on(10, 4), .07, .2, .8)
# the turn: take A is dry (one held note); take B opens the warm pad, with a deep hit as it arrives
pad((38, 45), TA, X0, .8, att=.6, rel=.6, cut=500)
# the experiment: the score holds its breath. One thin high note, and a single soft heartbeat on each of the hard cuts
pad((74,), X0, TB, .5, att=.4, rel=.5, cut=700)
for tc in [E1] + SH: add(kick(64, 40, .26), tc, .26, 0, .05); add(kick(58, 38, .22), tc + .24, .15, 0, .05)
add(boom(2.6), TB + .28, .5, 0, .15); add(boom(2.0, 36), LBEND, .6, 0, .15); add(impact(.5), LBEND, .12, 0, .4); add(piano(38), TB + .28, .10, 0, .6); add(piano(62), TB + .3, .06, .2, .8)
pad((38, 45, 54, 57, 64), TB + .1, R0, 1.25, att=1.0, rel=.5, cut=1100)
t = P(14)['s']; k = 0
while t < R0 - .1: add(pluck((62, 69, 66, 69, 64, 69, 66, 73)[k % 8] , .4), t, .05 + .03 * (t - P(14)['s']) / (R0 - P(14)['s']), (-.3, .3)[k % 2], .6); t += .2; k += 1
# the rewind: the score runs backwards too (a reversed riser and a falling tone), then lands softly on the opening shot
RW = R1 - R0; add(riser(RW, 300, 9000)[::-1].copy(), R0, .16, 0, .3); n = int(RW * SR); tt = np.arange(n) / SR
add(np.sin(2 * np.pi * np.cumsum(880 * 2 ** (-tt * 3.0)) / SR) * np.minimum(1, tt / .03) * np.minimum(1, (RW - tt) / .08), R0, .09, 0, .3)
add(boom(2.0, 34), R1, .5, 0, .15); add(piano(50, 3), R1, .08, 0, .7); pad((38, 45, 57, 62), R1, KIN, .9, att=.3, rel=.8, cut=900)
add(riser(1.6, 400, 6000), KIN - 1.6, .07, 0, .5)
# the claim: one deep hit per word, the pulse keeps building, chords climb
for i, (n_, ch) in enumerate(((16, (35, 47, 54, 59, 62)), (17, (31, 43, 50, 55, 59)), (18, (38, 45, 50, 57, 66)))):
    tw = on(n_, 0); add(boom(2.6, 34 - i), tw, .95, 0, .15); add(sub(1.6, 41 - 2 * i), tw, .5, 0, 0); add(impact(), tw, .22, 0, .5); add(piano(ch[0], 3.5), tw, .16, 0, .5); add(piano(ch[0] + 24, 3), tw, .07, .2, .7)
    pad(ch, tw, (on(n_ + 1, 0) if i < 2 else P(19)['s']), 1.2, att=.05, rel=1.2, cut=1500)
pad((33, 45, 52, 57, 61), P(19)['s'], P(20)['s'], 1.0, att=.15, rel=.8, cut=1300); pad((31, 43, 50, 55, 62), P(20)['s'], P(21)['s'], 1.1, att=.1, rel=.8, cut=1500)
add(boom(1.8), on(20, 2), .8, 0, .15); add(impact(.6), on(20, 2), .16, 0, .4)
t = P(19)['s']; k = 0
while t < LOGO - .05: add(pluck((62, 66, 69, 74)[k % 4] + (12 if t > P(21)['s'] else 0), .35), t, .06 + .05 * (t - P(19)['s']) / (LOGO - P(19)['s']), (-.35, .35)[k % 2], .6); add(kick(80, 44, .18), t, .10 if k % 2 == 0 else 0, 0, .03); t += .175; k += 1
for i, n_ in enumerate((21, 22, 23)):
    tw = P(n_)['s']; ch = ((35, 47, 54, 62, 66), (36 + 1, 49, 56, 61, 64), (33, 45, 52, 61, 64, 69))[i]
    add(boom(1.6, 38 + 2 * i), tw, .5 + .08 * i, 0, .15); pad(ch, tw, (P(n_ + 1)['s'] if i < 2 else LOGO), 1.2 + .2 * i, att=.04, rel=.6, cut=1600 + 400 * i)
RZ = LOGO - P(22)['s']; add(riser(RZ, 300, 11000), P(22)['s'], .19, 0, .45); add(swell(50, RZ), P(22)['s'], .16, 0, .5)
n = int(.9 * SR); tt = np.arange(n) / SR; add(np.sin(2 * np.pi * np.cumsum(60 * 2 ** (tt * 1.6)) / SR) * (tt / .9) ** 3, LOGO - .9, .30, 0, .1)
# the close: resolve to D on the mark
add(boom(4.0, 29), LOGO, 1.25, 0, .2); add(sub(2.6, 36.7), LOGO, .7, 0, 0); add(impact(1.4), LOGO, .42, 0, .7); add(piano(26, 7), LOGO, .17, 0, .5); add(piano(38, 7), LOGO, .16, 0, .6)
for j, m in enumerate((62, 69, 74, 78, 81)): add(piano(m, 5), LOGO + .12 * j, .055, -.4 + .2 * j, .9)
pad((26, 38, 45, 54, 57, 62), LOGO, D + 1, 1.25, att=.3, rel=2, cut=1200)
add(piano(74, 4), P(27)['s'], .05, .2, .9); add(piano(81, 4), P(27)['words'][1]['show'], .04, -.2, .9)
add(piano(86, 3), HOOK, .05, .15, .9); add(piano(38, 4), HOOK, .09, 0, .6)                       # the callback: one last note on "hook"
# ---------- room
def room(sd):
    n = int(2.4 * SR); t = np.arange(n) / SR
    ir = np.stack([lp(rng.standard_normal(n), 5200) * np.exp(-t / .5) for _ in range(2)], 1); ir[:int(.012 * SR)] *= .2; ir /= np.sqrt((ir ** 2).sum(0))
    return np.stack([fftconvolve(sd[:, c], ir[:, c])[:N] for c in range(2)], 1)
wetB = room(send); wetA = room(SA); wetA[iC:] = 0                     # the decoy's reverb tail is cut too: hard silence
outB = np.stack([L, Rt], 1) + wetB * .5; outA = np.stack([LA, RA], 1) + wetA * .3
iG = int(G1 * SR); 
out = outA * 1.0 + outB
# nothing rings through "And you felt nothing": fade any tail to zero by its first word, until the waste begins
g = np.ones(N); a0 = int((P(6)['s'] - .1) * SR); a1 = int(P(6)['s'] * SR); a2 = int((P(7)['s'] - .05) * SR)
g[a0:a1] = np.linspace(1, 0, a1 - a0); g[a1:a2] = 0; out *= g[:, None]
g = np.ones(N); g[iC:int((T0 + .2) * SR)] = 0; g[iC - 96:iC] = np.linspace(1, 0, 96); out *= g[:, None]
out = hp(out.T, 28).T[:int(D * SR)]
f = int(1.0 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
out /= max(1e-9, np.abs(out).max()) / .7
sf.write(SHM + '/audio/music.wav', out.astype(np.float32), SR, subtype='PCM_24'); print('music', D)
