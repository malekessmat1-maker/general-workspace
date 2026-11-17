#!/usr/bin/env python3
"""FLATLINE soundtrack -> /dev/shm/five-flatline/mix.wav
Beeps and the flatline tone are cut from the recorded glass_ring (its 498 Hz partial, band-passed, pitched by resampling): no oscillator anywhere.
Music: "Unseen Horrors" (sparse bed for the decline, cut dead at the flatline), "Voltaic" (120 BPM, enters on the shock; the beeps sit on its beats).
Every cue time comes from production/cues.json, the same file the picture reads."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(R + '/production/cues.json')); B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3')
# ---- tone material from the glass ring ----
ring = load(SFX + '/glass_ring.mp3', mono=True); tone = filt(filt(ring, 'high', 430, 4), 'low', 570, 4)          # isolate the 498 Hz partial
core = cut(tone, .62, 1.02); core = core / (np.abs(hilbert(core)) + 1e-4); core = core[int(.05 * SR):-int(.05 * SR)]   # flatten the envelope -> a steady, real tone (0.3 s)
F0 = 498.0
def beep(freq, dur=.085, g=0):
    a = pitch(core, freq / F0)[:int(dur * SR)]; return fade(a, .004, .03) * .5 * db(g)
def steady(freq, dur):
    a = pitch(core, freq / F0); n = len(a); x = int(.02 * SR); out = np.zeros(int(dur * SR) + n); w = np.ones(n); w[:x] = np.linspace(0, 1, x); w[-x:] = np.linspace(1, 0, x); i = 0
    while i < int(dur * SR): out[i:i + n] += a * w; i += n - x
    return out[:int(dur * SR)] * .5
# ---- room + power on ----
rt = S('room_tone'); rt = np.concatenate([fade(rt, .1, .1)] * 40); B.put(fade(rt[:int(27.5 * SR)], .5, .8), 0.1, -30)
B.put(fade(S('power_down')[::-1], .05, .01), 0.12 - .6, -17); B.put(cut(S('mouse_click'), .27, .40), .12, -8)
# ---- decline bed ----
uh = load(MUSIC + '/Unseen_Horrors.mp3'); bed = cut(uh, 20.0, 20.0 + C['FLAT'] - .3); B.put(fade(bed, 1.2, .012), .3, +5)
# ---- heartbeats: one beep per beat ----
kick = cut(S('heartbeat'), 0, .22)
for b in C['B']:
    t, a = b['t'], b['a']
    if t < C['SHOCK']: B.put(beep(880 * (.76 + .24 * a), .09), t, -12 + 12 * (a - 1) * .5); B.put(fade(kick, .002, .05), t - .01, -20 + 6 * (a - 1))
    elif b['k'] == 'tick': B.put(beep(1480, .04), t, -24)
    elif b['k'] != 'shock': B.put(beep(740, .08), t, -13.5); B.put(beep(1480, .05), t, -24)
for q in np.arange(26.0, 27.0, .5): B.put(beep(740, .08), q, -13.5)                                          # the P beat keeps the pulse
# ---- ticks, tiles, warning ----
clk = fade(cut(S('mouse_click'), .27, .40), .001, .02); key = fade(cut(S('keyboard_typing'), .0, .16), .001, .03)
for _, t in C['TAGS']: B.put(clk, t, -6); B.put(beep(1320, .05), t + .02, -22)
for L in (C['T1'], C['T2'], C['T3'], C['READ']):
    for e in L[1:]: B.put(key, e[0], -15)
for k in range(3):
    q = C['WARN'] + k * .6; B.put(beep(587, .11), q, -10); B.put(beep(587, .11), q + .16, -10)
# ---- flatline: the continuous tone, everything else gone ----
FL, SH = C['FLAT'], C['SHOCK']; tn = steady(880, SH - FL); env = np.ones(len(tn)); n1 = int((C['CAUSE'] - FL) * SR); env[n1:] = np.linspace(1, .42, len(env) - n1) ** 1
B.put(fade(tn * env, .004, .004), FL, -16.5); B.put(fade(S('tv_off'), .002, .1), FL, -6); B.put(fade(cut(S('stamp'), 2.15, 2.6), .002, .1), C['TOS'], -12)
txt = 'Cause: nothing to feel.'
for i, ch in enumerate(txt):
    if ch != ' ': B.put(pitch(key, 1 + .12 * ((i * 7) % 5 - 2) / 2), C['CAUSE'] + i * .05, -13 - (i % 3))
# ---- charge, clear, shock ----
rl = S('riser_long'); B.put(fade(cut(rl, 0, 1.62), .05, .05), C['CLEAR'] - 1.54, -9); B.put(clk, C['CLEAR'], -4); B.put(fade(S('impact_punch'), .001, .2), C['CLEAR'], -12)
B.put(S('impact_deep'), SH, +2); B.put(fade(filt(cut(S('braam'), 0, 2.6), 'high', 60), .002, 1.6), SH, -9); B.put(S('whoosh_heavy'), SH - .1, -10); B.put(fade(S('impact_punch'), .001, .2), SH, -2)
# ---- music: Voltaic, downbeats at 0.024 + 2 s * k ----
vo = load(MUSIC + '/Voltaic.mp3'); V0 = 16.024; CL = C['CLOSE']
B.put(fade(cut(vo, V0 - .012, V0 + (CL - SH)), .004, .03), SH - .012, -1.0)
B.put(fade(cut(vo, 48.024 - .012, 48.024 + (D - CL)), .01, 1.3), CL - .012, -1.5)                              # close: the track's lighter section, spliced on a bar line
# ---- treatments ----
gr = fade(pitch(S('glass_ring')[int(.117 * SR):], 740 / F0), .002, .4)
for s, t in C['TREAT']: B.put(fade(S('impact_punch'), .001, .2), t, -9); B.put(gr[:int(.7 * SR)], t, -20)
B.put(gr, C['P0'] + .42, -11)
# ---- close ----
B.put(S('whoosh_heavy'), CL - .08, -9); B.put(fade(S('power_down'), .002, .3), CL, -15)
B.put(fade(cut(S('heartbeat'), 0, .5), .002, .1), C['CBEAT'] - .01, -5); B.put(beep(740, .1), C['CBEAT'], -9)
B.put(S('impact_deep'), C['CBEAT'] + .5, -3); B.put(gr, C['CBEAT'] + .5, -14)
for q in np.arange(C['L1'], D - .6, 1.0): B.put(beep(740, .08), q, -17); B.put(fade(kick, .002, .05), q - .01, -13)
B.put(fade(S('impact_punch'), .001, .2), C['L2'], -7); B.put(S('impact_deep'), C['URL'], -4); B.put(clk, C['URL'], -8); B.put(clk, C['SMALL'], -12)
x = B.x; x[-int(.3 * SR):] *= np.linspace(1, 0, int(.3 * SR))[:, None]
x, L, TP = master(x); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
m = pyln.Meter(SR)
def seg(a, b): return 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {L:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: boot {seg(0, 3):.1f} decline {seg(3, 9.5):.1f} flatline {seg(9.5, 13):.1f} charge {seg(13, 15):.1f} alive {seg(15, 27):.1f} close {seg(27, 34):.1f}')
