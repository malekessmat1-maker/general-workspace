#!/usr/bin/env python3
"""FLATLINE v2 soundtrack -> /dev/shm/five-flatline2/mix.wav
One music arc: a thin, uneasy bed before the flatline (the high band of "Unseen Horrors" plus reversed, pitched-down glass-ring swells), dead air, the tone
(3 s at full level, then ducked), then "Voltaic" from the shock to its last downbeat with NO splice: the track simply plays through and is stopped on a bar line under a ring-out.
Beeps and the flatline tone are a band-passed, envelope-flattened, resampled slice of the recorded glass_ring. No oscillator anywhere.
Prints a beat check: onset strength of the finished mix on the film's 0.5 s grid vs off it."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(CUES)); B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3')
ring = load(SFX + '/glass_ring.mp3', mono=True); tone = filt(filt(ring, 'high', 430, 4), 'low', 570, 4)
core = cut(tone, .62, 1.02); core = core / (np.abs(hilbert(core)) + 1e-4); core = core[int(.05 * SR):-int(.05 * SR)]; F0 = 498.0
def beep(freq, dur=.085, g=0): return fade(pitch(core, freq / F0)[:int(dur * SR)], .004, .03) * .5 * db(g)
def steady(freq, dur):
    a = pitch(core, freq / F0); n = len(a); x = int(.02 * SR); out = np.zeros(int(dur * SR) + n); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); i = 0
    while i < int(dur * SR): out[i:i + n] += a * w; i += n - x
    return out[:int(dur * SR)] * .5
FL, SH, CL = C['FLAT'], C['SHOCK'], C['CLOSE']
# room tone all the way (the "silence" is a room, not digital black)
rt = S('room_tone'); n = len(rt); x = int(.2 * SR); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); room = np.zeros((int((D + 2) * SR), 2)); i = 0
while i + n < len(room): room[i:i + n] += rt * w[:, None]; i += n - x
B.put(fade(room[:int(D * SR)], .4, .5), 0, -31)
# thin, unsettling bed: only the top of "Unseen Horrors", and slowed reversed ring swells that end on each weaker beat
uh = filt(cut(load(MUSIC + '/Unseen_Horrors.mp3'), 20.0, 20.0 + 8.6), 'high', 700, 4); B.put(fade(uh, 1.5, .25), .2, +6)
sw = pitch(S('glass_ring')[int(.117 * SR):], .5)[::-1]
for t, g in ((4.8, -24), (7.2, -21), (8.6, -19)): B.put(fade(sw, .8, .02), t - len(sw) / SR, g)
kick = cut(S('heartbeat'), 0, .22)
for b in C['B']:
    t, a = b['t'], b['a']
    if t < SH: B.put(beep(880 * (.76 + .24 * a), .09), t, -12 + 6 * (a - 1)); B.put(fade(kick, .002, .05), t - .01, -20 + 6 * (a - 1))
    elif b['k'] == 'cut': B.put(beep(1480 if round((t - 17) * 4) % 2 else 740, .04), t, -17)
    elif b['k'] != 'shock': B.put(beep(740, .08), t, -13.5); B.put(beep(1480, .05), t, -24)
clk = fade(cut(S('mouse_click'), .27, .40), .001, .02); key = fade(cut(S('keyboard_typing'), .0, .16), .001, .03)
for _, t in C['TAGS']: B.put(clk, t, -6); B.put(beep(1320, .05), t + .02, -22)
for Lst in (C['T1'], C['T2'], C['T3'], C['READ']):
    for e in Lst[1:]: B.put(key, e[0], -15)
for k in range(1):
    q = C['WARN'] + k * .55; B.put(beep(587, .11), q, -10); B.put(beep(587, .11), q + .16, -10)
# flatline: half a second of room first, then the tone: 3 s at full level, then ducked 14 dB under the cause line and the charge
tn = steady(880, SH - FL); env = np.ones(len(tn)); a, b2 = int(3.0 * SR), int(3.6 * SR); env[a:b2] = np.linspace(1, .2, b2 - a); env[b2:] = .2
B.put(fade(tn * env, .004, .004), FL, -16); B.put(fade(pitch(S('whoosh_heavy'), 1.5), .005, .2), FL + .14, -12); B.put(fade(cut(S('stamp'), 2.15, 2.6), .002, .1), C['TOS'], -13)
for i, ch in enumerate('Cause: nothing to feel.'):
    if ch != ' ': B.put(pitch(key, 1 + .12 * ((i * 7) % 5 - 2) / 2), C['CAUSE'] + i * .045, -13 - (i % 3))
rl = S('riser_long'); B.put(fade(cut(rl, .35, 1.62), .05, .05), C['CLEAR'] - 1.19, -9); B.put(clk, C['CLEAR'], -4); B.put(fade(S('impact_punch'), .001, .2), C['CLEAR'], -12)
# shock: impact, lights flicker (clicks), curtain gust
B.put(S('impact_deep'), SH, +2); B.put(fade(filt(cut(S('braam'), 0, 2.6), 'high', 60), .002, 1.6), SH, -9); B.put(S('whoosh_heavy'), SH - .1, -10); B.put(fade(S('impact_punch'), .001, .2), SH, -2)
for dt in (.07, .13, .27, .43, .57): B.put(pitch(clk, 1.6), SH + dt, -14)
B.put(fade(S('dust_gust'), .05, .6), SH + .1, -15)
# Voltaic: downbeats at 0.024 + 2 s * k; plays unbroken from the shock to the last downbeat (MEND), ducked a little under the closing lines
vo = load(MUSIC + '/Voltaic.mp3'); V0 = 16.024; ME = C['MEND']; mus = cut(vo, V0 - .012, V0 + (ME - SH) + .06); g = np.ones(len(mus)); i0, i1 = int((C['L1'] - .3 - SH) * SR), int((C['L1'] + .3 - SH) * SR); g[i0:i1] = np.linspace(1, .7, i1 - i0); g[i1:] = .7
B.put(fade(mus * g[:, None], .004, .05), SH - .012, -1.0)
gr = fade(pitch(S('glass_ring')[int(.117 * SR):], 740 / F0), .002, .4)
for s, t in C['TREAT']: B.put(fade(S('impact_punch'), .001, .2), t, -9); B.put(gr[:int(.7 * SR)], t, -20)
# the P, the mark, the lines, the card
B.put(S('whoosh_heavy'), CL - .08, -10); B.put(fade(pitch(S('riser_short'), .9), .02, .02), C['P1'] - .95, -16); B.put(gr, C['P1'], -9); B.put(S('impact_deep'), C['LOGO'], -3); B.put(fade(S('impact_punch'), .001, .2), C['L1'], -9); B.put(S('impact_deep'), C['L2'], -4)
B.put(fade(S('camera_shutter')[int(.85 * SR):int(1.1 * SR)], .001, .05), C['CARD'], -6); B.put(S('whoosh_fast')[:int(.4 * SR)], C['CARD'] - .1, -12)
for i in range(15): B.put(pitch(key, 1 + .1 * ((i * 5) % 4 - 1.5)), C['CH'] + i / 60 * 1.6, -15)
for i in range(18): B.put(pitch(key, 1 + .1 * ((i * 3) % 4 - 1.5)), C['C1'] + i / 44, -15)
for i in range(18): B.put(pitch(key, 1 + .1 * ((i * 7) % 4 - 1.5)), C['C2'] + .15 + i / 44, -15)
B.put(fade(cut(S('stamp'), 2.15, 2.7), .002, .1), C['CURL'], -3); B.put(S('impact_deep'), C['CURL'], -5); B.put(clk, C['CSM'], -9)
for q in np.arange(C['LOGO'] + .5, D - .4, 1.0): B.put(beep(740, .08), q, -19)
B.put(S('impact_deep'), ME, -2); B.put(fade(pitch(S('glass_ring')[int(.117 * SR):], 740 / F0 / 2), .002, .6), ME, -8)       # the button: music stops on the bar, a ring hangs over the end card
x = B.x; x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
x, Lu, TP = master(x); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
seg = lambda a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: open {seg(0, 3):.1f} decline {seg(3, 9):.1f} dead air {seg(9.0, 9.5):.1f} tone full {seg(9.5, 12.5):.1f} ducked {seg(13.1, 14.3):.1f} alive {seg(15, 27):.1f} close {seg(27, 31.5):.1f} card {seg(31.5, 35.5):.1f} tail {seg(35.6, 36.4):.1f}')
# beat check on the finished mix: low-band spectral flux on the film grid (15.0 + 0.5 k) against the mid-points between beats
from analyze import flux
m = x.mean(1); from scipy.signal import resample_poly as rp; m = rp(m, 22050, SR); oe, fps = flux(m, 250)
on = [oe[int(t * fps) - 2:int(t * fps) + 4].max() for t in np.arange(15.5, ME - .1, .5)]; off = [oe[int((t + .25) * fps) - 2:int((t + .25) * fps) + 4].max() for t in np.arange(15.5, ME - .6, .5)]
best = max(((np.mean([oe[int((t + s) * fps)] for t in np.arange(16, ME - 1, .5)]), s) for s in np.arange(-.12, .12, .004)))
print(f'beat check 15.5-{ME:.1f} s: on-grid flux {np.mean(on):.1f}, off-grid {np.mean(off):.1f}, ratio {np.mean(on) / np.mean(off):.2f}; best-fit grid offset {best[1] * 1000:+.0f} ms')
