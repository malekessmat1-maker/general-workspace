#!/usr/bin/env python3
"""BLUEPRINT soundtrack -> /dev/shm/five-blueprint/mix.wav
Music: "Plucky Daisy" (Kevin MacLeod), 96.46 BPM; its beats sit at 0.549 + 0.622 k in the source, so the film starts 0.549 s into the track and every film beat is a source beat. No time-stretch.
Everything else is the recorded library: pen on paper = slices of marker_strike_write (pitched, band-limited), mechanism clicks and ratchets = mouse_click / keyboard_typing / camera_shutter slices,
the collapse clunk = impact_punch + stamp body, GRANTED = the recorded stamp with impact_deep and a liquid_splash tail. No oscillators or noise generators."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(CUES)); D = C['D']; b = C['b']; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3'); rng = np.random.default_rng(7)
mu = load(MUSIC + '/Plucky_Daisy.mp3'); OFF = 0.549 + .006; m = cut(mu, OFF, OFF + D); g = np.ones(len(m)); i0 = int((C['END'] - .2) * SR); g[i0:] = np.linspace(1, 0, len(m) - i0) ** 1.5; B.put(fade(m * g[:, None], .05, .02), 0, 0)
mk = S('marker_strike_write'); click = fade(cut(S('mouse_click'), 1.60, 1.72), .001, .03); kt = S('keyboard_typing'); punch = fade(cut(S('impact_punch'), 0, .35), .001, .12); wf = S('whoosh_fast'); gr = S('glass_ring')[int(.117 * SR):]
shut = fade(cut(S('camera_shutter'), .75, .9), .001, .03); stamp = fade(cut(S('stamp'), 2.16, 2.95), .002, .2)
def scratch(t0, dur, g=-15, dens=1.0, hi=False):          # pen on paper: short strokes, each a different slice and pitch
    t = t0
    while t < t0 + dur:
        L = rng.uniform(.10, .32); o = rng.uniform(.05, 1.6); s = filt(pitch(cut(mk, o, o + L), rng.uniform(1.25, 1.6) if hi else rng.uniform(.85, 1.2)), 'high', 700 if hi else 350)
        B.put(fade(s, .01, .05), t, g + rng.uniform(-3, 1), pan=rng.uniform(-.35, .35)); t += L * rng.uniform(.75, 1.5) / dens
def tick(t, g=-14, p=1.0, pan=0): B.put(pitch(click, p), t, g, pan=pan)
def ratchet(t, n=3, g=-13, p=.8, step=.055):
    for i in range(n): o = rng.uniform(0, .3); B.put(fade(pitch(cut(kt, o, o + .07), p * (1 + .05 * i)), .001, .02), t + i * step, g)
def whip(t, g=-17): B.put(fade(pitch(wf[:int(.7 * SR)], 1.35), .03, .3), t, g)
# title block and FIG. 1
scratch(.1, .6, -14); scratch(.25, 2.5, -17, .9, True); scratch(1.3, 2.2, -15); scratch(3.3, .5, -17, 1, True)
# six parts on the beat: whip in, balloon pop, the part draws, the label is lettered, the mechanism is tried once
for i, t0 in enumerate(C['PARTS']):
    whip(t0 - .62 * b); tick(t0, -8, 1.4); B.put(fade(pitch(gr[:int(.5 * SR)], (1.0, 1.122, 1.26, 1.335, 1.498, 1.682)[i]), .002, .3), t0, -19)
    scratch(t0 - .38, 1.5, -14); scratch(t0 + .05, .9, -18, 1, True); ratchet(t0 + 1.45, 3 + i % 2, -12, (.8, .7, 1.1, .9, 1.0, 1.2)[i])
    if i == 1: B.put(shut, t0 + 1.6, -12)
# overview, the body draws, the collapse (ratchets closing in), the clunk
whip(C['OVER'] - .9 * b, -15); scratch(C['OVER'] + .1, 1.0, -13)
n = 14
for i in range(n): u = i / (n - 1); ratchet(C['COLL'] + (C['CLUNK'] - C['COLL']) * (1 - (1 - u) ** 1.6) * .96, 2, -15 + 5 * u, .7 + .5 * u)
B.put(fade(pitch(wf[:int(.9 * SR)], .9), .3, .1), C['CLUNK'] - .75, -15); B.put(punch, C['CLUNK'], -4); B.put(fade(filt(stamp[:int(.4 * SR)], 'low', 900), .002, .2), C['CLUNK'], -7); tick(C['CLUNK'] + .02, -8, .7)
scratch(C['CLUNK'] + .1, .4, -18, 1, True)
# the machine runs: clockwork ticks on the half-beats, the cutter chops on the beat
t = C['CLUNK'] + b / 2; k = 0
while t < C['STAMP'] + 1.2 * b: tick(t, -19 if k % 2 == 0 else -16, 1.5 if k % 2 == 0 else 1.15, pan=(-.3, .3)[k % 2]); B.put(shut, t, -22) if k % 2 else None; t += b / 2; k += 1
B.put(fade(pitch(gr, 1.0), .01, 1.0), C['FIG3'], -17); scratch(C['FIG3'] + .1, .45, -18, 1, True); scratch(C['FIG3'] + .5, .4, -16)
B.put(fade(pitch(wf[:int(.8 * SR)], 1.1), .3, .1), C['STOP'] - .8, -16); scratch(C['THUMB'] - .1, .3, -16); B.put(pitch(punch, 1.35), C['STOP'], -8); tick(C['STOP'], -8, .9); scratch(C['STOP'] + .12, .4, -18, 1, True)
scratch(C['SIGHT'], .35, -15); B.put(fade(pitch(gr[:int(.8 * SR)], 1.498), .002, .5), C['SIGHT'] + .33, -15)
# GRANTED
B.put(fade(pitch(wf[:int(.5 * SR)], 1.2), .15, .03), C['STAMP'] - .32, -12); B.put(stamp, C['STAMP'], +1); B.put(S('impact_deep'), C['STAMP'], -3); B.put(fade(cut(S('liquid_splash'), 0, .45), .002, .2), C['STAMP'] + .06, -13)
whip(C['STATUS'] - .9 * b, -15); scratch(C['STATUS'], .3, -9, 1.4); scratch(C['STATUS'] + .3, .7, -13, 1, True)
# final plate
whip(C['PLATE'] - .8 * b, -15); scratch(C['PLATE'] - .15, 1.7, -14); B.put(pitch(punch, 1.1), C['FILL'], -9); B.put(fade(pitch(gr, .75), .002, 1.0), C['FILL'], -16); scratch(C['L1'], .7, -17, 1, True)
B.put(pitch(punch, .9), C['L2'], -7); scratch(C['L2'], .5, -15); scratch(C['L2'] + .4, .45, -10, 1.3); scratch(C['L3'], .45, -17, 1, True); scratch(C['L3'] + .5, .4, -15); tick(C['L3'] + .9, -10, 1.4)
x = B.x; x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
x, Lu, TP = master(x, ceil=-3.5); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: title {sg(0, C["PARTS"][0]):.1f} parts {sg(C["PARTS"][0], C["OVER"]):.1f} assembly {sg(C["OVER"], C["FIG3"]):.1f} in operation {sg(C["FIG3"], C["STAMP"]):.1f} stamp {sg(C["STAMP"], C["STAMP"] + 1):.1f} plate {sg(C["PLATE"], C["END"]):.1f}')
from analyze import flux; from scipy.signal import resample_poly as rp
mm = rp(m.mean(1), 22050, SR); oe, fps = flux(mm, 4000)
best = max(((np.mean([oe[int((t + s) * fps)] for t in np.arange(b, C['END'] - 1, b)]), s) for s in np.arange(-.15, .15, .004))); print(f'beat check: plucked-note onsets in the music vs film beat grid, best-fit offset {best[1] * 1000:+.0f} ms')
