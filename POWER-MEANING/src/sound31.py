#!/usr/bin/env python3
"""v3.1 soundtrack. Nothing here comes from an oscillator or a noise generator.
Main vocabulary: the generated, recorded-style library in production/sfx-gen/ (impacts, risers, tape rewind, stamp, shutter, ambiences...),
trimmed to the true onset of each sound. Secondary layer: the client's own 16 pack recordings (UI popups, click, typing, correct / wrong).
Score: production/sfx-gen/music_score.mp3, cut and aligned to the film (sparse part under the waste and the turn, the built part from
"Curiosity.", its last big downbeat on the logo), muted for the dead stop, "And you felt nothing." and the experiment, riding under the voice.
Processing is limited to trim, fade, layer, pitch by resampling, granular stretch, reverse, filters and convolution reverb (the reverb's
impulse response is the only generated signal). Hand-placed on picture keyframes (src/times.py mirrors src/film.js).
Outputs (RAM disk): /dev/shm/pm/audio/fx_h.wav, fx_v.wav (effects + ambience + music, no voice), mix_h.wav, mix_v.wav (mastered),
production/sfx_report.md, production/sfx_placements_v31.json."""
import json, math, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample, butter, sosfilt, fftconvolve, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM, PACK, FPS
from times import *
SR = 48000; N = int(D * SR); rng = np.random.default_rng(31); AUD = SHM + '/audio/'
import subprocess
GDIR = R + '/production/sfx-gen/'
def gen(name, a=0.0, b=None):                    # a generated library file, decoded to 48 kHz stereo and trimmed to the stated window
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', GDIR + name + '.mp3', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return x[int(a * SR):(None if b is None else int(b * SR))].copy()
RAW = {}; PACKSUB = {}
if os.path.isdir(PACK + '/assets/ready'):
    for cat in sorted(os.listdir(PACK + '/assets/ready')):
        for f in sorted(os.listdir(f'{PACK}/assets/ready/{cat}')):
            x, sr = sf.read(f'{PACK}/assets/ready/{cat}/{f}', always_2d=True); assert sr == SR; RAW[f[:-4]] = x.astype(np.float64)
else:
    # rebuild (container reset): the client's 16-sound pack is lost. Each pack sound is replaced by the nearest sound of the generated library
    # (a trimmed window of one recording, no synthesis). Only popup_01-04, multi_popup_01, click_01, caption_01, digital_typing_01, correct_01
    # and wrong_01 are placed in v3.1; the zooms and transitions are loaded but never placed.
    def _f(x, fo=.02): x = x.copy(); n = int(.002 * SR); m = int(fo * SR); x[:n] *= np.linspace(0, 1, n)[:, None]; x[-m:] *= np.linspace(1, 0, m)[:, None]; return x
    S = {'popup_01': ('mouse_click', .25, .42), 'popup_02': ('mouse_click', .25, .42), 'popup_03': ('whoosh_fast', .125, .21), 'popup_04': ('camera_shutter', .770, 1.165),
         'multi_popup_01': ('keyboard_typing', 0, .32), 'click_01': ('mouse_click', .258, .315), 'caption_01': ('stamp', .498, .70), 'digital_typing_01': ('keyboard_typing', 0, .52),
         'correct_01': ('glass_ring', 0, .8), 'wrong_01': ('tv_off', 0, .56), 'zoom_01': ('whoosh_heavy', 0, .4), 'zoom_02': ('riser_short', .545, .87), 'zoom_03': ('whoosh_fast', .654, .76),
         'fire_transition_01': ('braam', 0, 1.2), 'camera_transition_01': ('camera_shutter', .770, 1.165), 'glitch_transition_01': ('channel_surfing', .07, .6)}
    for k, (g, a, b) in S.items(): RAW[k] = _f(gen(g, a, b)); PACKSUB[k] = f'{g} {a:.2f}-{b:.2f} s'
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
EV = []
def E(t, label, x, desc, db, fmt='hv', pan=0.0):
    db = db + float(rng.uniform(-.7, .7)); x = norm(x, db); l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    for k, v in PACKSUB.items(): desc = desc.replace(f'P {k}', f'G {v} (replaces lost pack {k})')
    EV.append(dict(t=fr(t), event=round(t, 4), label=label, src=desc, db=round(db, 1), fmt=fmt, dur=round(len(x) / SR, 2), x=x * np.array([l, r])))
# ================================================================ the library, trimmed to true onsets (measured on the files)
SPLASH = fade(gen('liquid_splash', 0, .78), .002, .1); DRIFT = lp(np.tanh(gen('car_drift', 0, 1.77) * .5), 9000);     # car_drift is clipped at source: attenuated, soft-limited, top rolled off
CLICKG = fade(gen('mouse_click', .258, .315), .001, .01)
TVOFF = gen('tv_off', 0, .56); SUBWAY = gen('subway_ambience', 0, 1.96); SURF = gen('channel_surfing', .07, 4.97); ROOM = gen('room_tone', 0, 1.0)
STAMP = [fade(gen('stamp', .498, .70), .001, .03), fade(gen('stamp', 2.106, 2.31), .001, .03)]
PDOWN = gen('power_down', 0, .96); GUST = gen('dust_gust', .05, 1.67); KEYS = gen('keyboard_typing', 0, .32); MARK = gen('marker_strike_write', 0, 1.92)
HEART = gen('heartbeat', 0, 1.9); SHUT = fade(gen('camera_shutter', .770, 1.165), .001, .01); REW = gen('tape_rewind', 0, 1.9)
PUNCH = fade(gen('impact_punch', 0, .45), .001, .08); DEEP = fade(gen('impact_deep', 0, .85), .001, .1); BRAAM = fade(gen('braam', 0, 2.4), .002, .2)
RLONG = gen('riser_long', .02, 2.42); RSHORT = fade(gen('riser_short', .545, .87), .005, .01); RING = fade(gen('glass_ring', 0, 1.91), .002, .2)
WHEAVY = fade(gen('whoosh_heavy', 0, .40), .002, .05); THUMP = [fade(gen('whoosh_fast', a, b), .001, .02) for a, b in ((.125, .21), (.654, .76), (1.10, 1.18), (1.448, 1.53))]
MUSIC = gen('music_score')
P1, P2, P3, P4, MP = RAW['popup_01'], RAW['popup_02'], RAW['popup_03'], RAW['popup_04'], RAW['multi_popup_01']
CLK, CAP, TYP, OK, NO = RAW['click_01'], RAW['caption_01'], RAW['digital_typing_01'], RAW['correct_01'], RAW['wrong_01']
def loop(x, d, xf=.03):                           # a short recording repeated to a length, each repeat re-pitched a little and crossfaded (never a machine-gun copy)
    out = np.zeros((int(d * SR) + len(x) * 2, 2)); t = 0; k = 0; f = int(xf * SR)
    while t < d * SR:
        g = fade(pitch(x, float(rng.uniform(-1.6, 1.6))), xf, xf) * float(rng.uniform(.7, 1.0)); out[t:t + len(g)] += g; t += len(g) - f - int(rng.uniform(0, .04) * SR); k += 1
    return cut(out, d, .04)
def airy(a=.25, b=.75): return fade(hp(seg(GUST, a, b), 500), .02, .12)                       # the gust as an airy whoosh
def whip(st=0): return mixl(pitch(WHEAVY, st), .6 * airy(.2, .65))
EV = []
def E(t, label, x, desc, db, fmt='hv', pan=0.0):
    db = db + float(rng.uniform(-.7, .7)); x = norm(x, db); l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    EV.append(dict(t=fr(t), event=round(t, 4), label=label, src=desc, db=round(db, 1), fmt=fmt, dur=round(len(x) / SR, 2), x=x * np.array([l, r])))
# ================================================================ placements (G = generated library, P = client pack)
# ---- the decoy (0-3 s): the fake ad sounds like an ad, then the skip kills it
E(.267, 'decoy: gold erupts around the bottle', SPLASH, 'G liquid_splash', -12.5)
E(.80, 'decoy: flash cut', THUMP[0], 'G whoosh_fast (burst 1)', -15, pan=-.3)
E(1.14, 'decoy: the car drifts through spray', cut(DRIFT, .82, .06), 'G car_drift (soft-limited, low-pass 9 kHz), trimmed to the 0.82 s shot', -15)
E(1.96, 'decoy: flash cut', THUMP[2], 'G whoosh_fast (burst 3)', -15, pan=.3)
E(2.44, 'decoy: back to the bottle in the splash', pitch(SPLASH, -3), 'G liquid_splash (-3 st)', -14)
E(CLICK, 'idea 1: the cursor presses Skip ad', mixl(CLICKG, .6 * CLK), 'G mouse_click (button down) + P click_01', -7, 'h')
E(CLICK, 'idea 1: the ad dies', cut(pitch(TVOFF, 12), CUT + .016 - CLICK, .012), 'G tv_off (+12 st), cut off at the black', -10, 'h')
E(CUT - .24, 'idea 1 (9:16): the thumb swipes the ad off the frame', cut(airy(.3, .62), .25, .012), 'G dust_gust 0.30-0.62 s as a swipe (high-pass 500 Hz), ending on the black. G phone_swipe was not usable (see notes)', -9, 'v')
E(CUT - .07, 'idea 1 (9:16): the ad dies', cut(pitch(TVOFF, 12), .086, .012), 'G tv_off (+12 st), cut off at the black', -10, 'v')
# ---- the mirror
E(WALL0, 'mirror: inside the subway carriage', fade(cut(SUBWAY, W0 - WALL0, .1), .15, .1), 'G subway_ambience, trimmed to the shot', -20)
E(W0, 'mirror: whip into the wall of ads', whip(), 'G whoosh_heavy + G dust_gust 0.20-0.65 s (high-pass)', -11)
E(W0, 'mirror: a wall of ads all talking at once', fade(hp(cut(SURF, P(6)['s'] - .04 - W0, .2), 200), .25, .2), 'G channel_surfing (high-pass 200 Hz), under the wall until it collapses; ducked 10 dB under the voice', -19)
E(W0 + .09, 'mirror: the wall multiplies', MP, 'P multi_popup_01', -15, pan=-.3)
for i, s in enumerate(SAME):
    E(s, f'idea 4: Same is stamped ({i + 1} of 3) and every tile re-cuts', mixl(pitch(STAMP[i % 2], (0, -1.5, 1)[i]), .5 * (PUNCH if i == 2 else pitch(THUMP[1], -4))), f"G stamp (take {i % 2 + 1}, {(0, -1.5, 1)[i]:+} st) + {'G impact_punch' if i == 2 else 'G whoosh_fast burst 2 (-4 st)'}", (-10, -9.5, -8.5)[i])
NF0 = P(6)['s'] - .04
E(NF0, 'mirror: the grey wall collapses into her phone', cut(rev(airy(.1, .7)), .38, .01), 'G dust_gust 0.10-0.70 s reversed (a suck-in), cut at the end of the collapse', -13)
E(P(6)['s'] + .36, 'nothing: the room she is sitting in', fade(loop(ROOM, P(7)['s'] - P(6)['s'] - .4, .15), .3, .3), 'G room_tone, looped with crossfades: room air instead of digital silence', -44)
# ---- the waste
E(P(7)['s'] + .04, 'waste: the budget beams extend', MP, 'P multi_popup_01', -17, pan=-.3)
E(on(7, 2), 'waste: the yellow MORE EFFECTS beam shoots past camera', mixl(pitch(WHEAVY, 3), .5 * P3), 'G whoosh_heavy (+3 st) + P popup_03', -11)
E(P(8)['s'] - .25, 'waste: whip to the wall of screens', whip(-2), 'G whoosh_heavy (-2 st) + G dust_gust 0.20-0.65 s (high-pass)', -12)
E(P(9)['s'], 'waste: the screens start going dark', PDOWN, 'G power_down', -13)
E(P(9)['e'] + .05, 'waste: the rest of the wall dies', fade(pitch(PDOWN, -5), .01, .3), 'G power_down (-5 st, longer and lower)', -12)
E(on(10, 4) + .3, 'idea 4: disappears. turns to dust', GUST, 'G dust_gust', -15)
E(TF0, 'waste to turn: the camera flies into the last lit screen', stretch(RSHORT, 1.5, .05), 'G riser_short, stretched 1.5x to the 0.5 s move', -12)
E(TA + .06, 'turn: the screen lands as the footage', PUNCH, 'G impact_punch', -10)
# ---- take A
E(TA + .45, 'turn: the generic first line types on (0.90 s)', mixl(loop(KEYS, .90), .35 * cut(TYP, .90)), 'G keyboard_typing looped to 0.90 s + P digital_typing_01 (low, same length)', -15)
TSK = on(11, 3) + .22
E(TSK, 'idea 4: footage is struck out and feeling is written by hand', cut(seg(MARK, .05), .62, .05), 'G marker_strike_write 0.05-0.67 s (strike, then the writing)', -14)
E(TA + 1.4, 'turn: the generic line dies, attention drops', NO, 'P wrong_01', -13)
E(TS, 'turn: swiped away', cut(airy(.25, .7), .4, .08), 'G dust_gust 0.25-0.70 s as a swipe (high-pass)', -12)
E(TWR, 'turn: cut to the writer', pitch(THUMP[3], -3), 'G whoosh_fast burst 4 (-3 st)', -16)
E(TWR + .2, 'turn: hands on the keyboard', fade(loop(KEYS, TE - TWR - .3), .08, .15), 'G keyboard_typing looped under the shot', -18)
E(TE, 'turn: cut to the eye', fade(pitch(WHEAVY, -7), .005, .2), 'G whoosh_heavy (-7 st)', -14)
E(TGO, 'turn: goosebumps rise', verb(fade(rev(hp(seg(GUST, .1, .9), 1500)), .05, .02), .4, 1.1), 'G dust_gust 0.10-0.90 s reversed, high-pass 1.5 kHz, reverb (a rising shiver)', -17)
# ---- the experiment: no music, a heartbeat far down, one shutter per cut
E(X0, 'idea 2: cut to the flat face (Watch.)', pitch(THUMP[1], -5), 'G whoosh_fast burst 2 (-5 st)', -15)
E(X0 + .1, 'idea 2: a heartbeat under the whole experiment', fade(lp(np.tile(HEART, (4, 1))[:int((TB - X0 - .2) * SR)], 300), .4, .5), 'G heartbeat, repeated for the length of the experiment, low-pass 300 Hz', -21)
E(E1, 'idea 2: the three identical takes pop in', MP, 'P multi_popup_01', -15)
for i, s in enumerate(SH):
    E(s, f'idea 2: hard cut, first line {i + 1} of 3 on the identical shot', pitch(SHUT, (0, -1, 1)[i]), f"G camera_shutter ({(0, -1, 1)[i]:+d} st)", -11.5)
# ---- take B
E(TB, 'turn: the same footage slides in', RSHORT, 'G riser_short (peaks as the card lands)', -13)
E(TB + .30, 'turn: SAME FOOTAGE. pops in', P4, 'P popup_04', -14, pan=-.2)
E(TB + .42, 'turn: the strong first line lands word by word (1.02 s)', mixl(cut(pitch(TYP, -2), 1.02), .7 * loop(KEYS, 1.02)), 'P digital_typing_01 (-2 st) trimmed to 1.02 s + G keyboard_typing looped', -16)
E(TB + .62, 'turn: DIFFERENT FIRST LINE. pops in', pitch(P2, 2), 'P popup_02 (+2 st)', -14, pan=.2)
E(LBEND, 'turn: the line has landed, the card kicks', mixl(OK, .8 * pitch(PUNCH, 2)), 'P correct_01 + G impact_punch (+2 st)', -10)
# ---- the rewind and the rewrite
E(R0, 'idea 3: the film scrubs backwards', cut(pitch(REW, 6), R1 - R0, .03), 'G tape_rewind (+6 st: faster), trimmed to the 0.90 s rewind', -14)
E(R1, 'idea 3: it lands on the opening shot', mixl(pitch(PUNCH, -2), .5 * pitch(SPLASH, -5)), 'G impact_punch (-2 st) + G liquid_splash (-5 st): the bottle shot again', -13)
E(R1 + .1, 'idea 3: INTRODUCING is crossed out', cut(seg(MARK, .05), .22, .04), 'G marker_strike_write 0.05-0.27 s (one stroke)', -14)
E(R1 + .62, 'idea 3: the new first line types on (0.93 s)', mixl(loop(KEYS, .93), .35 * cut(TYP, .93)), 'G keyboard_typing looped to 0.93 s + P digital_typing_01 (low)', -15)
# ---- the claim
E(on(16, 0), 'claim: Curiosity. hits', mixl(PUNCH, .4 * CAP), 'G impact_punch + P caption_01', -8.5)
E(on(17, 0), 'claim: Recognition. hits', mixl(pitch(PUNCH, -2), .4 * pitch(CAP, -3)), 'G impact_punch (-2 st) + P caption_01 (-3 st)', -8.5)
E(on(18, 0), 'claim: Meaning. hits', mixl(DEEP, .7 * BRAAM), 'G impact_deep + G braam', -8)
E(P(19)['s'] - .05, 'claim: cut to the edit (That is not decoration.)', pitch(WHEAVY, 2), 'G whoosh_heavy (+2 st)', -14)
E(on(19, 2) + .3, 'claim: decoration is struck out', cut(seg(MARK, 1.3), .2, .04), 'G marker_strike_write 1.30-1.50 s (one stroke)', -15)
E(P(20)['s'] - .05, 'claim: first panel of work', THUMP[0], 'G whoosh_fast (burst 1)', -15, pan=-.3)
E(on(20, 2), 'claim: four panels, WORK.', mixl(pitch(PUNCH, 3), .6 * MP), 'G impact_punch (+3 st) + P multi_popup_01', -10)
for i, n_ in enumerate((21, 22, 23)):
    E(P(n_)['s'] - .03, f'claim: new set of work panels ({i + 1} of 3)', mixl(pitch(THUMP[(1, 2, 3)[i]], (0, 2, -2)[i]), .5 * (P4, P2, P1)[i]), f"G whoosh_fast burst {(2, 3, 4)[i]} ({(0, 2, -2)[i]:+d} st) + P {('popup_04', 'popup_02', 'popup_01')[i]}", -13, pan=(-.2, .2, 0)[i])
    for j in range(2): E(on(n_, j), f"idea 4: the cursor locks {P(n_)['words'][j]['w']} into place", pitch(CLK if (i * 2 + j) % 2 == 0 else CLICKG, (0, -2, 3, -4, 2, -1)[i * 2 + j]), f"{'P click_01' if (i * 2 + j) % 2 == 0 else 'G mouse_click'} ({(0, -2, 3, -4, 2, -1)[i * 2 + j]:+d} st)", -13.5, pan=(-.25, .25)[j])
RT0 = P(23)['s'] - .03; RZ = LOGO - RT0
E(RT0, 'claim: the last mosaic pushes in toward the logo', fade(seg(RLONG, 1.51 - RZ, 1.56), .15, .03), f'G riser_long, its last {RZ:.2f} s of rise, peaking on the logo', -11)
# ---- the close and the callback
E(LOGO, 'close: the glass mark forms and lands', mixl(RING, .9 * DEEP, .5 * pitch(BRAAM, -3)), 'G glass_ring + G impact_deep + G braam (-3 st)', -8)
E(on(24, 1), 'close: the POWER wordmark sets', mixl(P2, .5 * pitch(THUMP[1], -6)), 'P popup_02 + G whoosh_fast burst 2 (-6 st)', -13)
E(on(26, 2), 'close: psychological lights up', pitch(CAP, 2), 'P caption_01 (+2 st)', -17)
E(on(27, 0), 'close: the address lands', P3, 'P popup_03', -15)
E(BT0, 'idea 5: the Skip button is back; the room again', fade(loop(ROOM, D - BT0 - .2, .15), .4, .4), 'G room_tone, looped with crossfades under the callback', -44)
E(BT0, 'idea 5: the Skip button fades back in', pitch(P4, -2), 'P popup_04 (-2 st)', -16, pan=.5)
E(HOOK, 'idea 5: the address pulses on hook.', mixl(verb(OK, .35, 1.4), .3 * pitch(RING, 5)), 'P correct_01 with reverb + G glass_ring (+5 st, low)', -15)
# ================================================================ the score: music_score.mp3 cut to the film
def put(buf, x, t, g=1.0):
    i = int(round(t * SR)); n = min(len(x), len(buf) - i)
    if n > 0 and i >= 0: buf[i:i + n] += x[:n] * g
def lufs_to(x, target): return x * 10 ** ((target - pyln.Meter(SR).integrated_loudness(x)) / 20)
mus = np.zeros((N, 2)); jing = np.zeros((N, 2))
# The track (90 bpm, bar 2.667 s): sparse intro 0-21.33 s, beat enters at 21.33 s, final chord at 53.33 s. Edited to the film:
#  - the sparse intro carries the waste and take A; its last two-bar unit (16.00-21.33 s) is laid so that it ends exactly on "Curiosity."
#  - the beat entry (21.33 s) lands on "Curiosity."; 14 beats of it run to the logo (resampled by under 2 % to fit, pitch change under 0.4 st)
#  - the final chord (53.33 s) lands on the logo and rings out; nothing under the dead stop, "And you felt nothing.", the experiment or the callback
UNIT = 16 / 3; BEATS = 14 * 60 / 90; MUSLOG = []
def mseg(a0, m0, d, lu, fi, fo, fit_to=None):
    x = seg(MUSIC, m0, m0 + d)
    if fit_to: x = resample(x, int(fit_to * SR), axis=0)
    put(mus, lufs_to(fade(x, fi, fo), lu), a0); MUSLOG.append(f'film {a0:.2f}-{a0 + (fit_to or d):.2f} s = track {m0:.2f}-{m0 + d:.2f} s at {lu} LUFS before the master')
mseg(P(7)['s'], 0.0, X0 - .25 - P(7)['s'], -30.0, .6, .8)
mseg(KIN - UNIT, 16.0, UNIT, -30.0, .5, .01)
mseg(KIN, 16.0 + UNIT, BEATS, -26.5, .004, .03, fit_to=LOGO - KIN)
mseg(LOGO, 53.333, 59.4 - 53.333, -22.0, .004, .4)
put(jing, lufs_to(cut(seg(MUSIC, 31.97, 31.97 + CUT + .02), CUT + .016, .012), -23.5), 0.0)       # the fake ad's music: 3 s of the built section, loud, cut dead by the skip
bed = mus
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
gbed = follow(9.0, .35); gfx = follow(2.5, .15); gsurf = follow(10.0, .25)                          # the score rides 9 dB down under speech, the effects 2.5 dB, the wall's babble 10 dB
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
iG = int((CUT - .004) * SR); gate = np.ones(N); gate[iG - 144:iG] = np.linspace(1, 0, 144); gate[iG:int((T0 - .035) * SR)] = 0   # the dead stop: everything is out 4 ms before the cut (AAC smears a late tail into the black), silent until the first real word
bare = np.ones(N)                                     # (v3.1: "And you felt nothing." is carried by room tone, placed above)
report = {}; rows = {}
for F in ('h', 'v'):
    fx = np.zeros((N, 2)); placed = [ev for ev in EV if F in ev['fmt']]
    for ev in placed: put(fx, ev['x'] * (gsurf[int(ev['t'] * SR):int(ev['t'] * SR) + len(ev['x']), None] / np.maximum(gfx[int(ev['t'] * SR):int(ev['t'] * SR) + len(ev['x']), None], 1e-6) if 'channel_surfing' in ev['src'] else 1.0)[:len(ev['x'])] if 'channel_surfing' in ev['src'] else ev['x'], ev['t'])
    stem = (fx * gfx[:, None] + bed * gbed[:, None] + jing * follow(4.0, .2)[:, None]) * (gate * bare)[:, None]
    v = np.abs(sp).max(1) > 1e-3; sec = np.ones(N); marg = {}; trims = {}
    for name, a0, a1 in SECS:                                      # every section: voice at least 9 dB over effects + bed while speaking
        i0, i1 = int(a0 * SR), int(a1 * SR); vv = v[i0:i1]
        if vv.sum() < SR * .2: continue
        m = db(sp[i0:i1][vv]) - db(stem[i0:i1][vv] + 1e-9)
        raw = m
        if m < 10.0: sec[i0:i1] = 10 ** (-(10.0 - m) / 20); m = 10.0
        marg[name] = round(float(m), 1); trims[name] = round(float(min(0, raw - 10.0)), 1)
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
     'G = generated recorded-style library (production/sfx-gen/, ElevenLabs sound effects), P = the client\'s own pack (WAV (ready)). Nothing is made with an oscillator or a noise generator. Processing: trim to the true onset, fade, layer, pitch by resampling, granular stretch, reverse, filters, convolution reverb.', '',
     'The pack planner (engine/plan_and_render.py) is not used for this mix: it forbids layers, processing and overlaps, fixes one gain per category and only knows the 16 pack sounds. Kept from its rules: every sound sits on a verified picture keyframe and never before it, no variant repeats back to back, and speech is never masked (effects ride 2.5 dB down under speech, the wall babble 10 dB, the score 9 dB, and every section keeps the voice at least 10 dB over everything else while speaking).', '',
     f"Placed sounds: 16:9 = {report['h']['n']}, 9:16 = {report['v']['n']} (they differ only at the skip: mouse click in 16:9, a swipe in 9:16). Start = first video frame at or after the picture event; peak = level of the sound before the master (dBFS).", '',
     '| start (s) | picture event (s) | formats | what happens on screen | source and processing | length (s) | peak (dBFS) |', '|---:|---:|---|---|---|---:|---:|']
for ev in sorted(EV, key=lambda e: (e['t'], e['fmt'])):
    L.append(f"| {ev['t']:.3f} | {ev['event']:.3f} | {'both' if ev['fmt'] == 'hv' else ('16:9' if ev['fmt'] == 'h' else '9:16')} | {ev['label']} | {ev['src']} | {ev['dur']} | {ev['db']} |")
L += ['', '## Score (not counted as placed sounds)', '', 'G music_score.mp3 (90 bpm), edited to the film: ' + '; '.join(MUSLOG) + '. The beat entry (track 21.33 s) is on "Curiosity." and the final chord (track 53.33 s) is on the logo; the 14 beats between them are resampled by under 2 % to fit. No music under the dead stop, "And you felt nothing.", the experiment or the callback. The fake ad plays track 31.97-34.99 s at -23.5 LUFS, cut dead by the skip.', '',
      '## Library files not used, or used differently', '',
      '- G phone_swipe: 8 s of low-frequency thumps (all energy below 150 Hz, no airy swipe in it); the 9:16 swipe uses a slice of G dust_gust instead.',
      '- G whoosh_fast: four 70-100 ms low bursts rather than an airy whoosh; used as cut thumps. Airy whooshes come from G dust_gust.',
      '- G gasp: not used; a breath sound under a line read cannot be judged without listening.',
      '- G car_drift: clipped at source (+1.9 dBFS true peak); attenuated, soft-limited and low-passed at 9 kHz before use.',
      '- G tv_off: a quiet low thump of 0.56 s; pitched up an octave and cut off at the black so that the silence after the stop stays true.', '',
      '## Measured', '']
for F, nm in (('h', '16:9'), ('v', '9:16')):
    r_ = report[F]; L.append(f"- {nm}: {r_['lufs']} LUFS integrated, {r_['tp']} dBTP (4x oversampled, before AAC), peak in the black after the decoy {r_['black']} dBFS, effects + bed stem alone {r_['stem_lufs']} LUFS; voice over effects + bed while speaking: " + ', '.join(f'{k} {v_} dB' for k, v_ in r_['marg'].items()))
open(R + '/production/sfx_report.md', 'w').write('\n'.join(L) + '\n')
json.dump([{k: v_ for k, v_ in ev.items() if k != 'x'} for ev in sorted(EV, key=lambda e: e['t'])], open(R + '/production/sfx_placements_v31.json', 'w'), indent=1)
print('placed', report['h']['n'], report['v']['n'], '| wrote production/sfx_report.md')
