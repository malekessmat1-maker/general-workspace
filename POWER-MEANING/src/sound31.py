#!/usr/bin/env python3
"""v3.1 soundtrack: every effect is one of the client's 16 recordings (POWER_SFX_Pack "WAV (ready)"), used as recorded or
processed from them (trim, layer, pitch by resampling, granular time-stretch, reverse, filter, convolution reverb). No oscillators,
no generated noise, no synthesized tones: the only generated signal anywhere is the reverb impulse response.
Hand-placed on picture keyframes (src/times.py mirrors src/film.js); the pack's planner is not used here (see production/sfx_report.md).
The decoy's fake-ad jingle and the quiet bed are cut / stretched from the same recordings.
Outputs (RAM disk): /dev/shm/pm/audio/fx_h.wav, fx_v.wav (effects + bed + jingle, no voice), mix_h.wav, mix_v.wav (mastered),
production/sfx_report.md, production/sfx_placements_v31.json."""
import json, math, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample, butter, sosfilt, fftconvolve, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM, PACK, FPS
from times import *
SR = 48000; N = int(D * SR); rng = np.random.default_rng(31); AUD = SHM + '/audio/'
RAW = {}
for cat in sorted(os.listdir(PACK + '/assets/ready')):
    for f in sorted(os.listdir(f'{PACK}/assets/ready/{cat}')):
        x, sr = sf.read(f'{PACK}/assets/ready/{cat}/{f}', always_2d=True); assert sr == SR; RAW[f[:-4]] = x.astype(np.float64)
assert len(RAW) == 16
# ---------------------------------------------------------------- processing (all of it acts on the recordings)
def pitch(x, st): return resample(x, max(8, int(len(x) / 2 ** (st / 12))), axis=0)            # resampling: pitch and length change together
def seg(x, a=0.0, b=None): return x[int(a * SR):(None if b is None else int(b * SR))].copy()
def fade(x, fin=.003, fout=.03):
    x = x.copy(); a, b = min(len(x) // 2, int(fin * SR)), min(len(x) // 2, int(fout * SR))
    if a: x[:a] *= np.linspace(0, 1, a)[:, None]
    if b: x[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5
    return x
def cut(x, d, fout=.02): return fade(x[:max(8, int(d * SR))], .002, fout)                      # trimmed to an exact duration
def rev(x): return x[::-1].copy()
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def stretch(x, f, grain=.09):                                                                  # granular time-stretch (overlap-add of windowed grains of the recording)
    g = int(grain * SR); hop = g // 4; nout = int(len(x) * f); y = np.zeros((nout + g, 2)); w = np.hanning(g)[:, None]; norm = np.zeros(nout + g)
    for o in range(0, nout, hop):
        i = int(o / f + rng.uniform(-.25, .25) * g); i = min(max(0, i), max(0, len(x) - g)); gr = x[i:i + g]
        y[o:o + len(gr)] += gr * w[:len(gr)]; norm[o:o + len(gr)] += w[:len(gr), 0]
    return (y / np.maximum(norm, .3)[:, None])[:nout]
_ir = {}
def verb(x, wet=.3, t60=1.1, tail=None):                                                       # convolution reverb (decaying filtered-noise impulse response)
    if t60 not in _ir:
        n = int(t60 * 1.3 * SR); t = np.arange(n) / SR; g = np.random.default_rng(7)
        ir = np.stack([lp(g.standard_normal((n, 1)), 5200)[:, 0] * np.exp(-6.9 * t / t60) for _ in range(2)], 1); ir[:int(.01 * SR)] *= .2; _ir[t60] = ir / np.sqrt((ir ** 2).sum(0))
    y = np.zeros((len(x) + int((tail or t60) * SR), 2)); y[:len(x)] = x
    w = np.stack([fftconvolve(x[:, c], _ir[t60][:, c])[:len(y)] for c in range(2)], 1); return y + wet * w
def mixl(*xs):
    y = np.zeros((max(len(x) for x in xs), 2))
    for x in xs: y[:len(x)] += x
    return y
def norm(x, db): return x * 10 ** (db / 20) / max(1e-9, np.abs(x).max())                       # peak level of one placed sound, dBFS before the master
fr = lambda t: math.ceil(t * FPS - 1e-6) / FPS                                                 # first frame at or after the picture event: a sound is never early
# ---------------------------------------------------------------- vocabulary built from the recordings
Z1, Z2, Z3, FIRE, CAM, GL = RAW['zoom_01'], RAW['zoom_02'], RAW['zoom_03'], RAW['fire_transition_01'], RAW['camera_transition_01'], RAW['glitch_transition_01']
P1, P2, P3, P4, MP = RAW['popup_01'], RAW['popup_02'], RAW['popup_03'], RAW['popup_04'], RAW['multi_popup_01']
CLK, CAP, TYP, OK, NO = RAW['click_01'], RAW['caption_01'], RAW['digital_typing_01'], RAW['correct_01'], RAW['wrong_01']
def impact(kind=0):                                                                           # a hit: the pack's sub "zoom" with its soft attack trimmed, the camera thump, a popup transient
    if kind == 0: return verb(mixl(fade(seg(Z2, .09), .004, .2), .5 * lp(CAM, 900), .35 * P1), .22, 1.1), 'zoom_02 (attack trimmed 90 ms) + camera_transition_01 (low-pass 900 Hz) + popup_01, reverb'
    if kind == 1: return verb(mixl(fade(seg(pitch(Z2, -5), .12), .004, .25), .5 * pitch(lp(CAM, 900), -4), .3 * P4), .22, 1.1), 'zoom_02 (-5 st, attack trimmed) + camera_transition_01 (-4 st, low-pass) + popup_04, reverb'
    if kind == 2: return verb(mixl(fade(seg(pitch(Z2, 3), .07), .004, .2), .45 * seg(pitch(FIRE, -7), .5, 1.6), .3 * P2), .25, 1.4), 'zoom_02 (+3 st, attack trimmed) + fire_transition_01 (-7 st, from its peak) + popup_02, reverb'
    return verb(mixl(fade(seg(pitch(Z2, -12), .2), .006, .4), .6 * fade(seg(pitch(FIRE, -12), 1.0), .01, .5)), .3, 1.4), 'zoom_02 (-12 st, attack trimmed) + fire_transition_01 (-12 st, from its peak), reverb'
def thud(p, st=-19): return lp(pitch(p, st), 420)                                              # heartbeat-like pulse: a popup pitched far down and low-passed
EV = []
def E(t, label, x, desc, db, fmt='hv', pan=0.0):
    db = db + float(rng.uniform(-.7, .7)); x = norm(x, db); l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    EV.append(dict(t=fr(t), event=round(t, 4), label=label, src=desc, db=round(db, 1), fmt=fmt, dur=round(len(x) / SR, 2), x=x * np.array([l, r])))
# ================================================================ placements
# ---- the decoy (0-3 s): cuts of the fake ad, the skip
E(0.0, 'decoy: the ad opens on the bottle, gold erupts', fade(seg(Z1, .25, 1.25), .01, .1), 'zoom_01, 0.25-1.25 s (whoosh, as recorded)', -13)
for t, p, d in ((.80, P3, 'popup_03'), (1.96, P4, 'popup_04'), (2.28, P1, 'popup_01 (+2 st)')):
    E(t, 'decoy: flash cut', cut(pitch(p, -2 if '-2' in d else (2 if '+2' in d else 0)), .16), d + ', trimmed to the 0.16 s flash', -16, pan=float(rng.uniform(-.4, .4)))
E(1.14, 'decoy: cut to the car drifting', CAM, 'camera_transition_01 (as recorded)', -12)
E(2.44, 'decoy: back to the bottle, the cursor closes in on Skip ad', cut(seg(Z3, .1), CUT - 2.44 - .01, .01), 'zoom_03 (swell), trimmed to end on the cut', -13, 'h')
E(CLICK, 'idea 1: the cursor presses Skip ad', CLK, 'click_01 (as recorded)', -7, 'h')
E(CLICK, 'idea 1: the picture tears for two frames', cut(hp(GL, 300), CUT - CLICK - .004, .004), 'glitch_transition_01 (high-pass 300 Hz), cut dead at the black', -11, 'h')
E(CUT - .24, 'idea 1 (9:16): the thumb swipes the ad off the frame', cut(hp(seg(Z1, .3), 180), .236, .004), 'zoom_01 from 0.3 s (whoosh, high-pass 180 Hz), cut dead at the black', -9, 'v')
# ---- the mirror
E(WALL0, 'mirror: the subway carriage', lp(pitch(Z1, -12), 700), 'zoom_01 (-12 st, low-pass 700 Hz): a low room swell', -20)
E(W0, 'mirror: whip into the wall of ads', CAM, 'camera_transition_01 (as recorded)', -11)
E(W0 + .09, 'mirror: the wall multiplies', MP, 'multi_popup_01 (as recorded)', -14, pan=-.3)
for i, (s, p, d) in enumerate(zip(SAME, (P2, P4, P1), ('popup_02', 'popup_04', 'popup_01'))):
    E(s, f'idea 4: Same is stamped ({i + 1} of 3) and every tile re-cuts', mixl(p, .8 * thud(P1, -17 - i)), f'{d} + popup_01 pitched {-17 - i} st and low-passed (the stamp hitting)', -9.5)
NF0 = P(6)['s'] - .04
E(NF0, 'mirror: the grey wall collapses into her phone', cut(rev(seg(Z1, .2, .9)), .38, .01), 'zoom_01 0.2-0.9 s reversed (a suck-in), cut at the end of the collapse', -14)
# ---- the waste
E(P(7)['s'] + .04, 'waste: the budget beams extend', MP, 'multi_popup_01 (as recorded)', -16, pan=-.3)
E(on(7, 2), 'waste: the yellow MORE EFFECTS beam shoots past camera', mixl(fade(seg(Z3, .25), .01, .2), .5 * P3), 'zoom_03 from 0.25 s + popup_03', -11)
E(P(8)['s'] - .25, 'waste: whip to the wall of screens', pitch(CAM, -3), 'camera_transition_01 (-3 st)', -12)
for i, k in enumerate((.12, .45, .8)):
    t = P(9)['s'] + k * (on(10, 4) - P(9)['s']); E(t, 'waste: screens switch off', pitch(CLK, (-5, 2, -3, 4, -7)[i]), f"click_01 ({(-5, 2, -3, 4, -7)[i]:+d} st)", -19 - i * .6, pan=(-.6, .5, -.2, .7, 0)[i])
E(on(10, 4) + .3, 'idea 4: disappears. turns to dust', verb(hp(rev(seg(Z1, .3, 1.2)), 1200), .4, 1.1), 'zoom_01 0.3-1.2 s reversed, high-pass 1.2 kHz, reverb (airy)', -19)
E(TF0, 'waste to turn: the camera flies into the last lit screen', fade(seg(FIRE, .12), .01, .25), 'fire_transition_01 (as recorded, from 0.12 s)', -9.5)
# ---- take A
E(TA + .06, 'turn: the screen lands as the footage', impact(1)[0], impact(1)[1], -12)
E(TA + .45, 'turn: the generic first line types on (0.90 s)', cut(TYP, .90), 'digital_typing_01 trimmed to the 0.90 s of typing', -15)
TSK = on(11, 3) + .22
E(TSK, 'idea 4: footage is struck out by hand', cut(hp(rev(seg(CAM, 0, .3)), 900), .2), 'camera_transition_01 first 0.3 s reversed, high-pass 900 Hz (a pen stroke)', -17)
E(TSK + .08, 'idea 4: feeling is handwritten above it', cut(pitch(TYP, -9), .44), 'digital_typing_01 (-9 st), trimmed to the 0.44 s of writing', -18)
E(TA + 1.4, 'turn: the generic line dies, attention drops', NO, 'wrong_01 (as recorded)', -12)
E(TS, 'turn: swiped away', cut(hp(seg(Z1, .35), 150), .42, .08), 'zoom_01 from 0.35 s (whoosh), trimmed to the swipe', -12)
E(TWR, 'turn: cut to the writer', lp(pitch(CAM, 2), 3000), 'camera_transition_01 (+2 st, low-pass 3 kHz)', -15)
E(TWR + .28, 'turn: hands on the keyboard', fade(pitch(TYP, -4), .05, .2), 'digital_typing_01 (-4 st): the keys under the shot', -20)
E(TE, 'turn: cut to the eye', fade(seg(pitch(Z3, -5), .2), .02, .4), 'zoom_03 (-5 st, from 0.2 s): a low swell', -14)
E(TGO, 'turn: goosebumps rise', verb(hp(stretch(rev(seg(Z1, .2, .8)), 1.5), 700), .4, 1.1), 'zoom_01 0.2-0.8 s reversed, stretched 1.5x, high-pass 700 Hz, reverb (a rising shiver)', -15)
# ---- the experiment: bare, one pulse and one tick per hard cut
E(X0, 'idea 2: cut to the flat face (Watch.)', thud(P4, -19), 'popup_04 (-19 st, low-pass 420 Hz): a single pulse', -11)
E(E1, 'idea 2: the three identical takes pop in', MP, 'multi_popup_01 (as recorded)', -14)
for i, (s, p, d) in enumerate(zip(SH, (P3, P4, P1), ('popup_03', 'popup_04', 'popup_01'))):
    E(s, f'idea 2: first line {i + 1} of 3 lands on the identical shot', mixl(.8 * CAP, thud(p, -19 - i)), f'caption_01 + {d} ({-19 - i} st, low-pass 420 Hz)', -11)
# ---- take B
E(TB, 'turn: the same footage slides in', cut(hp(seg(Z1, .3), 150), .4, .1), 'zoom_01 from 0.3 s (whoosh), trimmed to the slide', -13)
E(TB + .30, 'turn: SAME FOOTAGE. pops in', P4, 'popup_04 (as recorded)', -13, pan=-.2)
E(TB + .42, 'turn: the strong first line lands word by word (1.02 s)', cut(pitch(TYP, -2), 1.02), 'digital_typing_01 (-2 st), trimmed to the 1.02 s of the line', -16)
E(TB + .62, 'turn: DIFFERENT FIRST LINE. pops in', pitch(P2, 2), 'popup_02 (+2 st)', -13, pan=.2)
E(LBEND, 'turn: the line has landed, the card kicks', mixl(OK, .7 * impact(0)[0]), 'correct_01 + ' + impact(0)[1], -9.5)
# ---- the rewind and the rewrite
RW = R1 - R0; g = rev(mixl(GL, .7 * seg(CAM, 0, .6))); n = len(g); k = np.linspace(0, 1, int(RW * SR)); src = np.cumsum(1.6 * 2 ** (-1.1 * k)); src = src / src[-1] * (n - 2)
ramp = np.stack([np.interp(src, np.arange(n), g[:, c]) for c in range(2)], 1)
E(R0, 'idea 3: the film scrubs backwards', fade(ramp, .01, .03), 'glitch_transition_01 + camera_transition_01 reversed, resampled with a falling pitch ramp over the 0.90 s rewind', -10)
E(R1, 'idea 3: it lands on the opening shot', impact(2)[0], impact(2)[1], -11)
E(R1 + .1, 'idea 3: INTRODUCING is crossed out', pitch(NO, -3), 'wrong_01 (-3 st)', -13)
E(R1 + .62, 'idea 3: the new first line types on (0.93 s)', cut(TYP, .93), 'digital_typing_01 trimmed to the 0.93 s of typing', -15)
# ---- the claim
for i, n_ in enumerate((16, 17, 18)):
    x, d = impact((0, 1, 2)[i]); E(on(n_, 0), f"claim: {('Curiosity.', 'Recognition.', 'Meaning.')[i]} hits", mixl(x, .55 * pitch(CAP, (0, -3, 4)[i])), d + f" + caption_01 ({(0, -3, 4)[i]:+d} st)", -8.5)
E(P(19)['s'] - .05, 'claim: cut to the edit (That is not decoration.)', pitch(CAM, 3), 'camera_transition_01 (+3 st)', -14)
E(on(19, 2) + .3, 'claim: decoration is struck out', cut(pitch(NO, 2), .3), 'wrong_01 (+2 st), trimmed', -15)
E(P(20)['s'] - .05, 'claim: first panel of work', P1, 'popup_01 (as recorded)', -15, pan=-.3)
E(on(20, 2), 'claim: four panels, WORK.', mixl(impact(1)[0], .6 * MP), impact(1)[1] + ' + multi_popup_01', -10)
for i, (n_, p, d) in enumerate(((21, P4, 'popup_04'), (22, P2, 'popup_02'), (23, P1, 'popup_01'))):
    E(P(n_)['s'] - .03, f'claim: new set of work panels ({i + 1} of 3)', mixl(p, .5 * lp(pitch(CAM, -2 + 2 * i), 1500)), f'{d} + camera_transition_01 ({-2 + 2 * i:+d} st, low-pass 1.5 kHz)', -13, pan=(-.2, .2, 0)[i])
    for j in range(2): E(on(n_, j), f"idea 4: the cursor locks {P(n_)['words'][j]['w']} into place", pitch(CLK, (0, -2, 3, -4, 2, -1)[i * 2 + j]), f"click_01 ({(0, -2, 3, -4, 2, -1)[i * 2 + j]:+d} st)", -13.5, pan=(-.25, .25)[j])
RZ = LOGO - (P(23)['s'] - .03) - .02
E(P(23)['s'] - .03 + .02, 'claim: the last mosaic pushes in toward the logo', fade(stretch(rev(seg(Z1, .1, 1.3)), RZ / 1.2), .1, .02), f'zoom_01 0.1-1.3 s reversed and time-stretched to {RZ:.2f} s (the rise into the logo)', -13)
# ---- the close and the callback
E(LOGO, 'close: the glass mark forms', mixl(fade(FIRE, .005, .4), .8 * impact(3)[0]), 'fire_transition_01 (as recorded) + ' + impact(3)[1], -8)
E(on(24, 1), 'close: the POWER wordmark sets', mixl(P2, .5 * thud(P1, -12)), 'popup_02 + popup_01 (-12 st, low-pass)', -13)
E(on(26, 2), 'close: psychological lights up', pitch(CAP, 2), 'caption_01 (+2 st)', -17)
E(on(27, 0), 'close: the address lands', P3, 'popup_03 (as recorded)', -15)
E(BT0, 'idea 5: the Skip button is back', pitch(P4, -2), 'popup_04 (-2 st)', -16, pan=.5)
E(HOOK, 'idea 5: the address pulses on hook.', verb(OK, .35, 1.4), 'correct_01, reverb', -15)
# ================================================================ the decoy jingle and the bed, both cut from the recordings
jing = np.zeros((N, 2)); b = 60 / 128
def put(buf, x, t, g=1.0):
    i = int(round(t * SR)); n = min(len(x), len(buf) - i)
    if n > 0 and i >= 0: buf[i:i + n] += x[:n] * g
kick = norm(fade(seg(pitch(Z2, 5), .06, .3), .002, .08), -12); hat = norm(pitch(CLK, 9), -24); chime = lambda st: norm(cut(pitch(OK, st), b * .95, .12), -17)
t = 0.0; k = 0
while t < CUT:
    put(jing, kick, t); put(jing, hat, t + b / 2, 1.0); put(jing, chime((0, 0, -5, -5, -3, -3, 2, 2)[k % 8]), t); put(jing, norm(pitch(P4, (7, 12)[k % 2]), -22), t + b * .75)
    if k % 2: put(jing, norm(pitch(CAP, 5), -24), t)
    k += 1; t += b
bed = np.zeros((N, 2))
tail = lp(mixl(seg(FIRE, .55, 1.6), .7 * seg(Z1, .5, 1.5)), 2500)
dr = stretch(tail, 58, .35); dr = lp(mixl(dr, .7 * pitch(dr, -12)[:len(dr)], .5 * pitch(dr, -5)[:len(dr)]), 600, 4); dr = hp(dr, 45)   # the fire/zoom tail stretched 58x: a low room drone
dr = dr[int(.5 * SR):]; dr = np.tile(dr, (int(np.ceil(N / len(dr))) + 1, 1))[:N] / np.sqrt((dr ** 2).mean())
env = np.zeros(N)
for a0, a1, g in ((P(7)['s'], TA - .3, 1.0), (TA + .2, X0 - .5, .7), (TB + .2, KIN, 1.0), (KIN, LOGO, 1.15), (LOGO + .2, D - .2, 1.3)):
    i0, i1 = int(a0 * SR), int(a1 * SR); f = int(.6 * SR); e = np.ones(i1 - i0); e[:f] = np.linspace(0, 1, f); e[-f:] = np.linspace(1, 0, f); env[i0:i1] = np.maximum(env[i0:i1], e * g)
bed = dr * env[:, None] * 10 ** (-41 / 20)
# ================================================================ stems, mix, master
def fit(x):
    if x.ndim == 1: x = np.stack([x, x], 1)
    y = np.zeros((N, 2)); n = min(N, len(x)); y[:n] = x[:n]; return y
vo = fit(sf.read(AUD + 'vo_placed.wav')[0]); dec = fit(sf.read(AUD + 'decoy_placed.wav')[0])
vo = sosfilt(butter(2, 70, 'high', fs=SR, output='sos'), vo, axis=0); dec = sosfilt(butter(2, 90, 'high', fs=SR, output='sos'), dec, axis=0)
meter = pyln.Meter(SR); iC = int(CUT * SR); iT = int(T0 * SR)
vo *= 10 ** ((-17.0 - meter.integrated_loudness(vo[np.abs(vo).max(1) > 1e-4])) / 20); dec *= 10 ** ((-16.0 - meter.integrated_loudness(dec[np.abs(dec).max(1) > 1e-4])) / 20)
sp = vo + dec
e = np.sqrt(np.maximum(0, uniform_filter1d((sp ** 2).mean(1), int(.05 * SR)))); act = (20 * np.log10(e + 1e-9) > -44).astype(float)
def follow(depth_db, rel):
    tgt = 1 - act * (1 - 10 ** (-depth_db / 20)); g = np.empty(N); cur = 1.0; a, r = np.exp(-1 / (.03 * SR)), np.exp(-1 / (rel * SR))
    for i in range(N):
        x = tgt[i]; c = a if x < cur else r; cur = x + (cur - x) * c; g[i] = cur
    return g
gbed = follow(6.0, .30); gfx = follow(2.5, .15)                                                 # the bed ducks 6 dB under speech, the effects only 2.5 dB
SECS = (('decoy', 0, CUT), ('seen', T0, WALL0), ('mirror', WALL0, P(6)['s']), ('nothing', P(6)['s'], P(7)['s']), ('waste', P(7)['s'], TA), ('take A', TA, X0), ('experiment', X0, TB), ('take B', TB, R0), ('rewrite', R0, KIN), ('claim', KIN, LOGO), ('close', LOGO, BT0), ('callback', BT0, D))
def db(x): return 10 * np.log10((x ** 2).mean() + 1e-12)
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.5, look=.002, rel=.09):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]; gg = t if t < gg else t + (gg - t) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
gate = np.ones(N); gate[iC - 96:iC] = np.linspace(1, 0, 96); gate[iC:int((T0 - .035) * SR)] = 0                 # the dead stop: digital silence until the first real word
bare = np.ones(N); i0, i1 = int((P(6)['s'] + .36) * SR), int((P(7)['s'] - .05) * SR); bare[i0 - 2400:i0] = np.linspace(1, 0, 2400); bare[i0:i1] = 0   # "And you felt nothing.": nothing but the voice
report = {}; rows = {}
for F in ('h', 'v'):
    fx = np.zeros((N, 2)); placed = [ev for ev in EV if F in ev['fmt']]
    for ev in placed: put(fx, ev['x'], ev['t'])
    stem = (fx * gfx[:, None] + bed * gbed[:, None] + jing * follow(3.0, .2)[:, None] * 10 ** (-1.5 / 20)) * (gate * bare)[:, None]
    v = np.abs(sp).max(1) > 1e-3; sec = np.ones(N); marg = {}; trims = {}
    for name, a0, a1 in SECS:                                      # every section: voice at least 9 dB over effects + bed while speaking
        i0, i1 = int(a0 * SR), int(a1 * SR); vv = v[i0:i1]
        if vv.sum() < SR * .2: continue
        m = db(sp[i0:i1][vv]) - db(stem[i0:i1][vv] + 1e-9)
        raw = m
        if m < 9.0: sec[i0:i1] = 10 ** (-(9.0 - m) / 20); m = 9.0
        marg[name] = round(float(m), 1); trims[name] = round(float(min(0, raw - 9.0)), 1)
    stem = stem * uniform_filter1d(sec, int(.15 * SR))[:, None]
    out = sp + stem
    for it in range(8):
        out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
        if abs(meter.integrated_loudness(out) + 14) < .1 and tp(out) <= -1.0: break
    nf = int(.25 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2; out *= gate[:, None]
    sf.write(AUD + f'mix_{F}.wav', out.astype(np.float32), SR, subtype='PCM_24'); sf.write(AUD + f'fx_{F}.wav', stem.astype(np.float32), SR, subtype='PCM_24')
    i0, i1 = int((CUT + .005) * SR), int((T0 - .04) * SR)
    report[F] = dict(n=len(placed), lufs=round(meter.integrated_loudness(out), 2), tp=round(tp(out), 2), marg=marg, black=round(20 * np.log10(np.abs(out[i0:i1]).max() + 1e-12), 1), stem_lufs=round(meter.integrated_loudness(stem), 1))
    rows[F] = placed; print(F, report[F]); print('  section trims applied (dB):', {k: v_ for k, v_ in trims.items() if v_ < 0})
early = [ev for ev in EV if ev['t'] < ev['event'] - 1e-6]; assert not early, early
# ================================================================ the report
L = ['# v3.1 sound: placement report', '',
     'Every effect is one of the 16 recordings in the client pack (WAV (ready)), as recorded or processed from them. The pack planner (engine/plan_and_render.py) is not used for this mix: it forbids layers, processing and overlaps, fixes one gain per category and reserves each sound for one meaning, and the brief for v3.1 asks for layered, pitched, reversed and stretched uses on most cuts. Its rules that still hold here: only pack audio, every sound sits on a verified picture keyframe and never before it, popup variants never repeat back to back, speech is never masked (effects duck 2.5 dB and every section keeps the voice at least 9 dB over effects + bed).', '',
     f"Placed sounds: 16:9 = {report['h']['n']}, 9:16 = {report['v']['n']} (they differ only at the skip: cursor click + tear in 16:9, a swipe whoosh in 9:16). Start = first video frame at or after the picture event; peak = level of the sound before the master (dBFS).", '',
     '| start (s) | picture event (s) | formats | what happens on screen | source recording(s) and processing | length (s) | peak (dBFS) |', '|---:|---:|---|---|---|---:|---:|']
for ev in sorted(EV, key=lambda e: (e['t'], e['fmt'])):
    L.append(f"| {ev['t']:.3f} | {ev['event']:.3f} | {'both' if ev['fmt'] == 'hv' else ('16:9' if ev['fmt'] == 'h' else '9:16')} | {ev['label']} | {ev['src']} | {ev['dur']} | {ev['db']} |")
L += ['', '## Beds (not counted as placed sounds)', '',
      f"- Decoy jingle, 0.00-{CUT:.2f} s, 128 bpm, cut dead with the ad: zoom_02 (+5 st, 0.06-0.30 s) as the kick, click_01 (+9 st) as the off-beat hat, correct_01 pitched 0 / -5 / -3 / +2 st as the chord stabs, popup_04 (+7 / +12 st) and caption_01 (+5 st) as ornaments.",
      '- Room bed under the waste, the turn, the claim and the close (none under the dead stop, "And you felt nothing." or the experiment): the tails of fire_transition_01 (0.55-1.6 s) and zoom_01 (0.5-1.5 s), granular time-stretched 58x, layered with copies 5 and 12 semitones down, band-limited 45-600 Hz, about 41 dB below full scale before the master and ducked a further 6 dB under speech.',
      '- Reverb: convolution with a decaying filtered-noise impulse response. This impulse response is the only generated signal in the soundtrack; it is never heard on its own.', '',
      '## Measured', '']
for F, nm in (('h', '16:9'), ('v', '9:16')):
    r_ = report[F]; L.append(f"- {nm}: {r_['lufs']} LUFS integrated, {r_['tp']} dBTP (4x oversampled, before AAC), peak in the black after the decoy {r_['black']} dBFS, effects + bed stem alone {r_['stem_lufs']} LUFS; voice over effects + bed while speaking: " + ', '.join(f'{k} {v_} dB' for k, v_ in r_['marg'].items()))
open(R + '/production/sfx_report.md', 'w').write('\n'.join(L) + '\n')
json.dump([{k: v_ for k, v_ in ev.items() if k != 'x'} for ev in sorted(EV, key=lambda e: e['t'])], open(R + '/production/sfx_placements_v31.json', 'w'), indent=1)
print('placed', report['h']['n'], report['v']['n'], '| wrote production/sfx_report.md')
