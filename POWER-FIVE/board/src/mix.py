#!/usr/bin/env python3
"""DEPARTURES soundtrack -> /dev/shm/five-board/mix.wav
Music: "Fast Talkin" from its first bar (140 BPM; the flap schedule is built on its beat grid, so cascades land on beats).
The flaps are the percussion: every single flap fall in the picture (clacks.json, dumped from film.js) triggers a short recorded slice
(stamp, mouse click, keyboard keys: trimmed to the onset, pitched, panned by the cell's position); landings are louder, with a low thud for the big title cells.
Density is levelled so a full-board refresh becomes a dense roll instead of a wall. No synthesis: every sample comes from a recorded file."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
K = json.load(open(CLACKS)); b = K['beat']; Bt = lambda k: K['ph'] + k * b; Bus_ = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3')
rng = np.random.default_rng(7)
def onset_slices(a, n, L=.05, thr=.25):                     # loudest separate onsets in a file
    m = np.abs(a).max(1); env = maximum_filter1d(m, int(.004 * SR)); pk = env.max(); out = []; i = 0
    while i < len(m) - int(L * SR) and len(out) < n:
        if m[i] > thr * pk: out.append(fade(a[max(0, i - 40):i + int(L * SR)], .0005, L * .6)); i += int(.07 * SR)
        else: i += 1
    return out
st = S('stamp'); mc = S('mouse_click'); kb = S('keyboard_typing')
bank = onset_slices(kb, 5, .045) + onset_slices(mc[int(1.55 * SR):], 2, .04) + [fade(st[int(2.165 * SR):int(2.215 * SR)], .0005, .03)]
bank = [filt(x, 'high', 500) / (np.abs(x).max() + 1e-9) for x in bank]
thud = filt(fade(st[int(2.165 * SR):int(2.30 * SR)], .001, .09), 'low', 900, 2); thud /= np.abs(thud).max()
print('clack bank:', len(bank), 'slices; flap events:', len(K['flips']))
F = np.array(K['flips']); tt = F[:, 0]
for t, x, big, last in K['flips']:
    if t < 0 or t > D - .05: continue
    n = np.searchsorted(tt, t + .03) - np.searchsorted(tt, t - .03)                       # how many flaps fall within 30 ms of this one
    g = -13 - 10 * np.log10(max(1, n / 2.5)) + (3.5 if last else 0) + (3 if big else 0) + rng.uniform(-2.5, 1.5)
    if n > 40 and rng.random() < .5 and not last: continue
    Bus_.put(pitch(bank[rng.integers(len(bank))], (0.78 if big else 1.0) * rng.uniform(.84, 1.22)), t - .001, g, pan=(x - .5) * 1.1)
    if last and (big or rng.random() < .12): Bus_.put(pitch(thud, .9 if big else rng.uniform(1.1, 1.4)), t, g - (2 if big else 8), pan=(x - .5) * .8)
clk = Bus_.x.copy(); Bus_.x[:] = 0; B = Bus_
# music, pulled down under the CANCELLED beat, back in full for the refresh
mu = load(MUSIC)[:B.N]; g = np.ones(B.N); T = np.arange(B.N) / SR
duck = np.clip((T - Bt(36.2)) / .35, 0, 1) * np.clip((Bt(44) - T) / .12, 0, 1); g *= 1 - .6 * duck
B.put(fade(mu * g[:, None], .01, 1.6), 0, -3.5)
B.put(clk, 0, 0)
# the terminal: band-limited crowd bed and room tone
sa = S('subway_ambience'); crowd = filt(filt(np.concatenate([fade(sa, .2, .2)] * 16), 'high', 200), 'low', 3000); B.put(fade(crowd[:B.N], .6, 1.2), 0, -27)
# events
B.put(fade(pitch(S('whoosh_fast'), .9), .01, .2), Bt(7.6), -13); B.put(S('impact_deep'), Bt(36), -9)
B.put(fade(mc[int(1.6 * SR):int(1.72 * SR)], .001, .04), Bt(38) - .01, -4); gr = S('glass_ring')[int(.117 * SR):]; B.put(fade(pitch(gr, .84), .002, .8), Bt(38), -15)
B.put(S('impact_punch'), Bt(40), -9); B.put(fade(pitch(gr, 1.26), .002, .9), K['PON'], -13); B.put(S('impact_deep'), K['PON'], -8)
rs = S('riser_short'); B.put(fade(rs, .05, .03)[-int(1.2 * SR):], Bt(44) - 1.2, -12); B.put(fade(S('whoosh_heavy'), .01, .3), Bt(44) - .1, -8); B.put(S('impact_deep'), Bt(44), -3)
for k in range(48, 54): B.put(pitch(S('impact_punch'), 1.0 + .03 * (k - 48)), Bt(k), -15)
for i, m in enumerate(K['MOS']): B.put(fade(pitch(S('whoosh_fast'), 1.1 + .08 * i), .01, .2), m['tin'] - .5, -14, pan=(-.5, 0, .5)[i]); B.put(S('impact_punch'), m['tin'], -11)
B.put(fade(S('whoosh_heavy'), .01, .3), Bt(72), -11); B.put(fade(pitch(S('whoosh_fast'), .9), .01, .2), Bt(79.4), -13)
for k, gdb in ((82, -9), (83, -8), (84, -4)): B.put(S('impact_deep'), Bt(k), gdb)
B.put(fade(pitch(gr, 1.0), .002, 1.5), Bt(84), -12)
x = B.x; n = int(.3 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None]
x, Lu, TP = master(x); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: departures {sg(0, Bt(36)):.1f} cancelled beat {sg(Bt(36.5), Bt(43.5)):.1f} refresh {sg(Bt(44), Bt(54)):.1f} close {sg(Bt(80), D):.1f}')
# does the picture's percussion sit on the music's grid? landing density on beats vs off beats
lands = F[F[:, 3] == 1][:, 0]; ph = ((lands - K['ph']) / b) % 1; on = np.mean((ph < .12) | (ph > .88)); hf = np.mean(np.abs(ph - .5) < .12)
print(f'flap landings within 50 ms of a beat: {on * 100:.0f}% (chance 24%), of a half-beat: {hf * 100:.0f}%')
