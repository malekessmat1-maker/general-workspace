#!/usr/bin/env python3
"""MISSION soundtrack -> /dev/shm/five-mission/mix.wav
Music: "Night Drive" by 1000 Handz (CC BY 4.0), 108 BPM. Film beat F plays source beat F+4 up to film beat 52 (the six missions sit on the full groove from source beat 28, a bar line);
at film beat 52 the edit jumps to source beat 82 so that the track's own breakdown plays under the TOO LATE -> FIRST flip and its return lands on the stats card (film beat 58). No time-stretch.
From STREAM ENDED to the call the music is crossfaded to a muffled low-pass copy of itself (and half-way during the slow-motion jump); the fail drops a low impact.
Every effect is a slice of the recorded library (POWER-MEANING/production/sfx-gen), trimmed, pitched by resampling, filtered, layered. No oscillators or noise generators."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
import analyze
C = json.load(open(CUES)); D = C['D']; b = C['b']; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3'); MS = C['MS']
F = MUSIC + '/1kh-night-drive-4.mp3'; mu = load(F); y = analyze.load(F); oe, fps = analyze.flux(y)
def T(k):                                   # measured time of source beat k (local fit of kick onsets around it)
    base = 0.5225 + k * b; best = max((np.mean([oe[int((base + j * b + s) * fps)] for j in range(-2, 6)]), s) for s in np.arange(-.07, .07, .002)); return base + best[1]
tA, tB = T(4), T(82); print(f'source beat 4 at {tA:.3f} s, beat 28 at {T(28):.3f} (expected {tA + 24 * b:.3f}), beat 82 at {tB:.3f}, beat 88 at {T(88):.3f} (expected {tB + 6 * b:.3f})')
N = int(D * SR); M = np.zeros((N, 2)); a = fade(cut(mu, tA, tA + 52 * b + .03), .02, .03); M[:len(a)] += a[:N]
i0 = int(52 * b * SR) - int(.01 * SR); a = fade(cut(mu, tB - .01, tB + 20 * b), .02, .1); n = min(len(a), N - i0); M[i0:i0 + n] += a[:n]
ML = filt(M, 'low', 330, 4); tt = np.arange(N) / SR
def env(pts): return np.interp(tt, [p[0] for p in pts], [p[1] for p in pts])
w = env([(0, 0), (C['JUMP'], 0), (C['JUMP'] + .15, .65), (C['ENDED'] - .05, .65), (C['ENDED'] + .1, 1), (C['CALL'] + 1.4 * b, 1), (MS[0] - .4, .55), (MS[0], 0), (D, 0)])
gdb = env([(0, -4), (C['STREAM'] - .1, -4), (C['STREAM'], -1), (C['ENDED'], -1), (C['ENDED'] + .2, 2), (C['FAIL'], 2), (C['FAIL'] + .1, -1), (C['CALL'], 1), (MS[0] - .05, 1), (MS[0], 0), (C['FINAL'], 0), (C['FINAL'] + .5, -1.5), (D, -1.5)])
B.x += (M * (1 - w)[:, None] + ML * w[:, None]) * db(gdb)[:, None]
# library slices
kt = S('keyboard_typing'); click = fade(cut(S('mouse_click'), 1.60, 1.72), .001, .03); stamp = fade(cut(S('stamp'), 2.16, 2.75), .002, .15); gr = S('glass_ring')[int(.117 * SR):]
punch = fade(cut(S('impact_punch'), 0, .4), .001, .15); deep = S('impact_deep'); wf = S('whoosh_fast'); wh = S('whoosh_heavy'); shut = fade(cut(S('camera_shutter'), .84, 1.1), .001, .05)
ting = lambda p, d=.5: fade(pitch(gr[:int(d * p * SR)], p), .002, d * .7)
rng = np.random.default_rng(7)
def blip(t, g=-20, p=None): B.put(pitch(click, p or rng.uniform(1.3, 2.4)), t, g, pan=rng.uniform(-.1, .6))
def sting(t, i=0, g=0):                       # MISSION PASSED: reversed whoosh in, stamp + punch, three rising glass notes
    B.put(fade(pitch(wf[:int(.35 * SR)], 1.4)[::-1], .05, .01), t - .22, -10 + g); B.put(stamp, t, -4 + g); B.put(pitch(punch, 1.1), t, -5 + g)
    for j, r in enumerate((1, 1.26, 1.5)): B.put(ting(r * 1.5 * 2 ** (i / 12), .7), t + j * b / 4, -13 + g, pan=(-.3, 0, .3)[j])
    B.put(pitch(shut, 1.3), t + .02, -12 + g, pan=.5)
# loading card
B.put(fade(pitch(wh, .8), .05, .5), 0, -10)
for k in range(1, 7): blip(k * b / 2, -22, 1.0 + .08 * k)
BG = C['BIG']; B.put(stamp, BG, -3); B.put(punch, BG, -3); B.put(fade(pitch(wf[:int(.3 * SR)], 1.2)[::-1], .05, .01), BG - .2, -9)
# the stream: engine, city, chat
cd = S('car_drift'); eng = filt(pitch(np.concatenate([fade(cd, .1, .1)] * 3), .6), 'low', 1400, 2); n = int((C['JUMP'] - C['STREAM'] + .1) * SR); B.put(fade(eng[:n], .15, .12), C['STREAM'], -15, pan=-.2)
sa = S('subway_ambience'); rum = filt(np.concatenate([fade(sa, .3, .3)] * 6), 'low', 300, 4); B.put(fade(rum[:int((C['ENDED'] - C['STREAM']) * SR)], .3, .2), C['STREAM'], -17)
B.put(fade(wh, .02, .5), C['STREAM'] - .2, -8)
t = C['STREAM'] + .1
while t < C['JUMP']: blip(t); t += rng.uniform(.1, .2)
J = C['JUMP']; B.put(fade(pitch(S('riser_short'), 1.1), .1, .02), J - .9, -12); B.put(pitch(punch, .8), J, -4); B.put(fade(pitch(wh, .5), .02, .8), J, -6); B.put(fade(filt(pitch(cd, .35), 'low', 700), .05, .5)[:int(1.3 * SR)], J + .05, -13)
t = J + .12
while t < C['ENDED']: blip(t, -17); t += rng.uniform(.04, .09)
# stream ended, the long night, the fail
EN = C['ENDED']; B.put(fade(S('power_down'), .005, .4), EN - .02, -5); B.put(fade(S('tv_off'), .002, .3), EN, -8); B.put(fade(pitch(cut(S('tape_rewind'), .3, 1.6), .7), .05, .3), EN + .3, -15)
t, k = EN + .5, 0
while t < C['FAIL'] - .05: B.put(pitch(click, .8 if k % 2 else .95), t, -15, pan=.5); t += max(.07, .3 * .9 ** k); k += 1
B.put(pitch(punch, .9), C['OBJ'], -8); B.put(fade(kt, .002, .05), C['OBJ'] + .05, -14)
FL = C['FAIL']; B.put(deep, FL, 1); B.put(fade(filt(pitch(deep, .6), 'low', 160), .002, .8), FL, 0); B.put(fade(filt(cut(S('braam'), 0, 1.6), 'low', 500), .002, 1.0), FL, -9); B.put(fade(pitch(wh, .45), .02, .9), FL - .05, -9); B.put(fade(S('heartbeat')[:int(1.5 * SR)], .01, .3), FL + .3, -10)
# the call: ring built from glass_ring slices, answer, VOD sent
CL = C['CALL']; B.put(fade(pitch(wf[:int(.3 * SR)], 1.5), .005, .1), CL, -12)
for r0 in (CL + .05, CL + .7 * b + .05):
    for j in range(7): B.put(fade(pitch(gr[:int(.09 * SR)], 2.0 if j % 2 else 1.68), .001, .03), r0 + j * .042, -9, pan=.5)
B.put(pitch(click, 1.0), CL + 1.4 * b, -8, pan=.5); B.put(ting(1.5, .5), CL + 1.4 * b + .03, -14, pan=.5); B.put(fade(pitch(S('riser_short'), 1.25), .1, .02), CL + 2.6 * b, -15); B.put(ting(2.0, .6), CL + 3.8 * b, -11); B.put(ting(3.0, .5), CL + 3.8 * b + .09, -13)
# missions
for i, m in enumerate(MS):
    B.put(fade(pitch(wf[:int(.3 * SR)], 1.3), .005, .12), m - .05, -10); B.put(pitch(punch, 1.25), m, -9); sting(m + 2 * b, i); blip(m + 2 * b + .08, -12, 1.7)
m = MS[0]; B.put(fade(pitch(S('riser_long')[:int(1.5 * SR)], 1.25), .1, .05), m, -14)
for k in range(6): B.put(pitch(stamp, 1.25 + .05 * k), m + (2.3 * (k * 62 + 38) / 434 + .05 + .38) * b, -11, pan=(-.4, .4)[k % 2])
m = MS[1]; B.put(shut, m + .05, -9); B.put(fade(pitch(wh, .6), .02, .6), m + .1, -9)
for k in range(5): B.put(pitch(punch, 1.5 + .06 * k), m + (.4 + k * .32) * b, -9); B.put(pitch(click, 1.2), m + (.4 + k * .32) * b, -11)
m = MS[2]
for k in range(6): B.put(fade(pitch(wf[:int(.25 * SR)], 1.6 + .08 * k), .005, .1), m + (.15 + k * .24) * b, -13, pan=(-.5, .5)[k % 2]); B.put(pitch(click, .9 + .05 * k), m + (.15 + k * .24 + .75) * b, -11)
m = MS[3]
for k in range(4): B.put(fade(pitch(cut(S('tape_rewind'), .4, .7), 1.2 + .15 * k), .01, .06), m + (.1 + k * .3) * b, -15, pan=-.3)
for u, p in ((.9, 1.5), (1.3, 1.0), (1.75, 1.3)): B.put(pitch(click, p), m + u * b, -9); B.put(ting(p * 2, .4), m + u * b, -15)
m = MS[4]
for k in range(7): B.put(pitch(stamp, .85 + .04 * k), m + (.2 + k * .25 + .3) * b, -9, pan=(-.3, .3)[k % 2])
m = MS[5]; B.put(fade(pitch(S('riser_short'), 1.0), .1, .02), m, -13)
for k in range(12): B.put(ting(rng.choice([2, 2.52, 3, 3.36, 4]), .35), m + (.5 + k * .11) * b, -16, pan=rng.uniform(-.7, .7)); blip(m + (.5 + k * .11) * b, -15)
B.put(fade(S('gasp'), .01, .2), m + 2 * b + .1, -13)
# six stars, the flip, stats, end card
SX = C['SIX']; B.put(deep, SX + .1, -1); B.put(fade(filt(cut(S('braam'), 0, 2.2), 'high', 60), .002, 1.4), SX + .1, -9); sting(SX + .1, 7, -2); B.put(fade(rum[:int(4 * SR)], .3, .8), SX, -16)
FP = C['FLIP']; B.put(fade(pitch(wh, .9), .02, .5), FP - .15, -9)
for k in range(9): tk = FP + (.6 + k * .34 + .25) * b; B.put(fade(pitch(cut(kt, .05, .2), .8 + .04 * k), .002, .04), tk, -7, pan=(k - 4) * .12); B.put(pitch(stamp[:int(.2 * SR)], 1.5), tk, -13, pan=(k - 4) * .12)
B.put(pitch(punch, 1.2), FP + 4.0 * b, -5); B.put(ting(2.0, .8), FP + 4.0 * b, -11); B.put(ting(3.0, .8), FP + 4.0 * b + .07, -13)
ST = C['STATS']; B.put(deep, ST, -1); B.put(stamp, ST, -3); B.put(fade(pitch(wf[:int(.35 * SR)], 1.4)[::-1], .05, .01), ST - .22, -9)
for k in range(4): B.put(pitch(stamp, 1.2), ST + (.9 + k * .8) * b, -9); B.put(pitch(click, 1.4), ST + (.9 + k * .8) * b, -10)
FN = C['FINAL']; B.put(fade(pitch(wh, 1.0), .02, .5), FN - .2, -8); B.put(punch, FN, -5); B.put(stamp, FN + .7, -2); B.put(deep, FN + .7, -3); B.put(ting(1.5, 1.2), FN + .7, -13); B.put(pitch(click, 1.2), FN + 1.1, -12)
x = B.x; x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
x, Lu, TP = master(x, ceil=-3.4); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: card {sg(0, C["STREAM"]):.1f} stream {sg(C["STREAM"], EN):.1f} ended {sg(EN, FL):.1f} fail {sg(FL, CL):.1f} call {sg(CL, MS[0]):.1f} missions {sg(MS[0], SX):.1f} six+flip {sg(SX, ST):.1f} stats {sg(ST, FN):.1f} end {sg(FN, D):.1f}')
from scipy.signal import resample_poly as rp
m = rp(x.mean(1), 22050, SR); oe2, fps2 = analyze.flux(m, 250)
best = max(((np.mean([oe2[int((t + s) * fps2)] for t in np.arange(MS[0], SX - .3, b)]), s) for s in np.arange(-.12, .12, .004))); print(f'beat check missions: kick onsets vs film beat grid, best-fit offset {best[1] * 1000:+.0f} ms')
