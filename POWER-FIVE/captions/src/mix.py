#!/usr/bin/env python3
"""[VIEWER THINKING] soundtrack -> /dev/shm/five-captions/mix.wav
Part 1 is deliberately almost silent: room tone, a soft tick on each caption change, the swipe, then a cricket (short slices of the recorded glass ring, pitched up and repeated: no oscillator).
The raw clip on disk has no audio track, so there is no production sound under part 1. Music ("Rollin at 5") enters at the turn, filtered, and opens fully on the first cut of the edit;
impacts sit on the cuts, a recorded gasp on "wait, what?", the tape rewind plus one beat of the music reversed on the rewind, three clicks for the three friends."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(CUES)); b = BEAT; Bt = lambda k: T2 + k * b; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3')
rt = S('room_tone'); n = len(rt); x = int(.25 * SR); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); room = np.zeros((int((D + 2) * SR), 2)); i = 0
while i + n < len(room): room[i:i + n] += rt * w[:, None]; i += n - x
g = np.ones(B.N); T = np.arange(B.N) / SR; g *= 1 - .75 * np.clip((T - TT) / 2.2, 0, 1); B.put(fade(room[:B.N] * g[:, None], .6, .5), 0, +4)
mc = S('mouse_click'); kb = S('keyboard_typing'); tick = filt(fade(mc[int(1.605 * SR):int(1.66 * SR)], .0005, .03), 'low', 3500)
for t, s in C['P1']: B.put(tick, t - .005, -17)
for k, s in C['P2']: B.put(tick, Bt(k) - .005, -12)
B.put(fade(pitch(S('whoosh_fast'), 1.15)[:int(.45 * SR)], .01, .2), C['SWIPE'] - .08, -12)
gr = S('glass_ring')[int(.117 * SR):]; hi = filt(pitch(gr, 3.6), 'high', 2500); pulse = fade(hi[:int(.013 * SR)], .002, .006)
for c0 in (13.78, 14.2, 14.55):
    for j in range(8): B.put(pulse, c0 + j * .024, -27 + (j % 2), pan=.55)
# the turn: typed caption, slate, music enters filtered and opens
keys = [fade(kb[int(a * SR):int((a + .05) * SR)], .001, .03) for a in (.02, .13, .25, .37)]
for j in range(12): B.put(pitch(keys[j % 4], 1 + .06 * ((j * 7) % 5 - 2)), TT + .12 + j * (1.0 / 12), -15)
st = S('stamp'); B.put(fade(st[int(2.165 * SR):int(2.5 * SR)], .001, .15), TT + 1.15, -7); B.put(fade(S('camera_shutter')[int(.85 * SR):int(1.1 * SR)], .001, .05), TT + 1.13, -10)
mu = load(MUSIC); m0 = TT - PH
intro = cut(mu, 0, PH + 4 * b); lp = filt(intro, 'low', 700, 2); r = np.linspace(0, 1, len(intro))[:, None] ** 2; B.put(fade(lp * (1 - .55 * r) + intro * .55 * r, .05, .005), m0, -8)
body = cut(mu, PH + 4 * b, PH + 4 * b + (D - T2) + .1); gb = np.ones(len(body)); Tb = np.arange(len(body)) / SR + T2
i0, i1 = int(13 * b * SR), int(14 * b * SR); body[i0:i1] = body[i0 - (i1 - i0):i0][::-1] * .7                # the rewind: the previous beat of music, backwards
gb *= 1 - .62 * np.clip((Tb - TC) / .05, 0, 1) * np.clip((Bt(27) - Tb) / .05, 0, 1)                      # "[it was us]": music held back, returns with the mark
close_lp = filt(body, 'low', 900, 2); mixk = (np.clip((Tb - TC) / .05, 0, 1) * np.clip((Bt(27) - Tb) / .05, 0, 1))[:, None]; body = body * (1 - mixk) + close_lp * mixk
B.put(fade(body * gb[:, None], .004, 1.8)[:int((D - T2) * SR)], T2, -2.5)
B.put(S('impact_deep'), T2, -2); B.put(fade(filt(cut(S('braam'), 0, 1.4), 'high', 70), .002, 1.0), T2, -13); B.put(fade(S('riser_short'), .05, .02)[-int(1.0 * SR):], T2 - 1.0, -13)
for k in (3.5, 6.5, 10, 17, 20.5): B.put(S('impact_punch'), Bt(k), -9); B.put(fade(pitch(S('whoosh_fast'), 1.1)[:int(.4 * SR)], .01, .15), Bt(k) - .28, -15)
B.put(fade(S('gasp'), .01, .1), Bt(10) + .12, -11)
tr = S('tape_rewind'); B.put(fade(tr[:int(b * SR)], .01, .04), Bt(13), -7); B.put(S('impact_punch'), Bt(14), -8)
for j in range(3): B.put(fade(mc[int(1.6 * SR):int(1.7 * SR)], .001, .03), Bt(17.5 + j * .5), -8, pan=(-.4, 0, .4)[j])
B.put(fade(S('tv_off'), .005, .2), TC, -12); B.put(tick, TC + .1, -10)
B.put(S('impact_deep'), Bt(27), -4); B.put(S('impact_punch'), Bt(28), -6); B.put(tick, Bt(30), -10); B.put(tick, Bt(33), -8); B.put(fade(pitch(gr, 1.26), .002, 1.2), Bt(33), -14)
x = B.x; n = int(.3 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None]
x, Lu, TP = master(x); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: part 1 {sg(0, C["SWIPE"]):.1f} empty frame {sg(11.5, 13.6):.1f} turn {sg(TT, T2):.1f} part 2 {sg(T2, TC):.1f} close {sg(TC, D):.1f}')
from analyze import flux; from scipy.signal import resample_poly as rp
m = rp(x.mean(1), 22050, SR); oe, fps = flux(m, 250)
best = max(((np.mean([oe[int((t + s) * fps)] for t in np.arange(T2 + b, TC - 1, b) if not Bt(12.5) < t < Bt(14.5)]), s) for s in np.arange(-.12, .12, .004)))
print(f'cut grid vs music beats in part 2: best-fit offset {best[1] * 1000:+.0f} ms')
