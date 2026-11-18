#!/usr/bin/env python3
"""ALGO soundtrack -> /dev/shm/five-algo/mix.wav
Music: "EDM Detection Mode" (Kevin MacLeod), beats at 0.469 k in the source. Film beat 0 = source beat 24 (the intro, so the track's own drop lands when the eye opens at film beat 8);
at film beat 32 (the machine stutters) the music is cut, and the source's own breakdown and build (source beats 282 to 288) play under the stutter so that the track's return (source beat 288)
lands on film beat 38, full level. The sorting section sits 2.5 dB under the return. No time-stretch anywhere.
Machine sounds are all slices of the recorded library, pitched / filtered: servo = tape_rewind, pneumatic arm = impact_punch + dust_gust air + whoosh, belt = subway_ambience low-passed,
scanner chirps = glass_ring and mouse_click slices. No oscillators or noise generators."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
C = json.load(open(CUES)); D = C['D']; b = C['b']; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3')
mu = load(MUSIC + '/EDM_Detection_Mode.mp3')
a = cut(mu, 24 * b, 56 * b + .02); g = np.full(len(a), db(-2.5)); g[:int(8 * b * SR)] = db(-1.0); B.put(fade(a * g[:, None], .02, .03), 0, 0)
OFF2 = 282 * b - .045      # the source runs at 128.0 BPM (0.46875 s): by its return the 0.469 grid is 45 ms late, measured on the kick onsets
m2 = cut(mu, OFF2, OFF2 + 48 * b + .01); g = np.ones(len(m2)); n6 = int(6 * b * SR); g[:n6] = db(-3.0); g[n6:] = db(0.5); B.put(fade(m2 * g[:, None], .01, .05), C['HERO'], 0)
# library slices
kt = S('keyboard_typing'); click = fade(cut(S('mouse_click'), 1.60, 1.72), .001, .03); stamp = fade(cut(S('stamp'), 2.16, 2.75), .002, .15); gr = S('glass_ring')[int(.117 * SR):]
chirp = fade(filt(pitch(gr[:int(.5 * SR)], 2.4), 'high', 1500), .001, .08)[:int(.11 * SR)]; chirp = fade(chirp, .001, .04)
servo = filt(filt(pitch(cut(S('tape_rewind'), .4, 1.3), .62), 'high', 300), 'low', 3800)
punch = fade(cut(S('impact_punch'), 0, .35), .001, .12); air = fade(filt(cut(S('dust_gust'), .5, .85), 'high', 2200), .004, .22); wf = S('whoosh_fast'); wh = S('whoosh_heavy')
def typing(t, dur, g=-13):
    i = 0; rng = np.random.default_rng(int(t * 100))
    while i * .13 < dur: o = rng.uniform(0, .35); B.put(fade(pitch(cut(kt, o, o + .12), rng.uniform(.9, 1.25)), .002, .03), t + i * .13 * rng.uniform(.9, 1.1), g + rng.uniform(-2, 1), pan=rng.uniform(-.2, .2)); i += 1
# boot
for t0, n in ((.12, 24), (1.0, 31), (1.9, 17)): typing(t0, n / 60)
B.put(fade(pitch(S('riser_short'), .9), .2, .05), C['EYE'] - 1.5 * b - .6, -14); B.put(fade(wh, .01, .4), C['EYE'] - b, -7); B.put(fade(servo[:int(.55 * SR)], .02, .2), C['EYE'] - b, -12)
# belt rumble while it sorts
sa = S('subway_ambience'); rum = filt(np.concatenate([fade(sa, .2, .2)] * 8), 'low', 260, 4); n = int((C['HOOK'] - C['EYE'] + 1) * SR); gg = np.ones(n); i0 = int((C['HERO'] - C['EYE'] + 1) * SR); gg[i0:] = np.linspace(1, .25, n - i0); B.put(fade(rum[:n] * gg[:, None], .6, .8), C['EYE'] - 1, -15)
# each rejected video: servo in, chirp, reject thud, pneumatic hit
for k, (A, dn, hit) in enumerate(zip(C['A'], C['DN'], C['HIT'])):
    slow = dn > .6; fastg = 0 if dn > .9 else (-3 if slow else -7); m = min(.42, dn * .5)
    B.put(fade(pitch(servo[:int(m * 1.4 * SR)], 1 + .06 * (k % 3)), .01, .08), A - m, -17 + fastg / 2, pan=-.1)
    B.put(pitch(chirp, 1 + .12 * (k % 4)), A, -15 + fastg / 2, pan=.15)
    if dn > .9: B.put(pitch(chirp, 1.5), A + .08, -18, pan=.15)
    rj = A + .45 * dn
    if slow: B.put(fade(filt(pitch(stamp[:int(.3 * SR)], .8), 'low', 2500), .002, .1), rj, -9 + fastg)
    B.put(pitch(punch, 1.05 + .05 * (k % 2)), hit, -6 + fastg, pan=-.3); B.put(pitch(air, 1 + .1 * (k % 3)), hit - .03, -11 + fastg, pan=-.35); B.put(fade(pitch(wf[:int(.3 * SR)], 1.5), .005, .1), hit, -13 + fastg, pan=.3)
    B.put(fade(filt(pitch(cut(S('impact_deep'), 0, .5), 1.3), 'low', 300), .002, .2), hit + .22, -14 + fastg, pan=.5)        # it lands in the chute
# the machine stutters
H0 = C['HERO']; B.put(fade(S('power_down'), .005, .4), H0 - .02, -5); B.put(pitch(chirp, 1.0), H0, -12)
for dt, p in ((.5, 1.0), (.75, 1.0), (1.45, 1.26), (1.62, 1.26), (2.2, .8)): B.put(pitch(chirp, p), H0 + dt * b * 2, -17, pan=.15)
typing(H0 + 1.5 * b, .42, -15); typing(H0 + 3.3 * b, .16, -15); typing(H0 + 4.4 * b, .28, -15)
B.put(fade(servo[:int(.4 * SR)], .02, .1), H0 + 2.3 * b, -12, pan=-.4); B.put(fade(pitch(servo[:int(.2 * SR)], 1.3), .01, .08), H0 + 3.2 * b, -13, pan=-.4); B.put(fade(pitch(servo[:int(.55 * SR)], .8), .02, .25), H0 + 4.3 * b, -13, pan=-.4)
hb = S('heartbeat'); B.put(fade(hb[:int(1.6 * SR)], .01, .3), H0 + 3.6 * b, -11)
# hooked
HK = C['HOOK']; B.put(fade(wh, .02, .5), HK - .2, -7); B.put(S('impact_deep'), HK, -3)
for i, t0 in enumerate(C['TAGS']): B.put(pitch(click, 1.2), t0, -9, pan=(-.4, .4)[i % 2]); B.put(fade(pitch(gr[:int(.9 * SR)], (1.0, 1.122, 1.26, 1.335, 1.498)[i]), .002, .5), t0, -17, pan=(-.4, .4)[i % 2])
for i in range(4): B.put(fade(pitch(gr[:int(.12 * SR)], 1.78), .002, .04), C['WARN'] + i * b / 4, -10)
for i in range(2): B.put(fade(pitch(gr[:int(.12 * SR)], 1.78), .002, .04), C['WARN'] + b + i * b / 2, -13)
typing(C['IGN'] + .05, .3, -12); B.put(fade(S('tv_off')[:int(.5 * SR)], .002, .2), C['IGN'] + .4, -13)
tr = S('tape_rewind'); B.put(fade(pitch(cut(tr, .3, .8), 1.9), .005, .03), C['REPLAY'] - .26, -6)
PRm = C['PROMO']; B.put(stamp, PRm, -1); B.put(S('impact_deep'), PRm, -1); B.put(fade(filt(cut(S('braam'), 0, 1.8), 'high', 70), .002, 1.2), PRm, -11); B.put(fade(pitch(S('riser_short'), 1.0), .1, .03), PRm - 1.0, -13)
# the branching belts
WD = C['WIDE']; B.put(fade(wh, .02, .5), WD - .22, -6); B.put(punch, WD, -5)
k = 0; t0 = WD + b
while t0 < C['COLL'] - .1: B.put(pitch(punch, 1.1), t0, -13, pan=(-.5, .5)[k % 2]); B.put(pitch(air, 1.15), t0 - .03, -17, pan=(-.5, .5)[k % 2]); t0 += b; k += 1
n = int((C['COLL'] - WD + .5) * SR); B.put(fade(rum[:n], .3, .5), WD, -18)
typing(C['LOG1'], .62, -11); typing(C['LOG2'], .74, -11)
# collapse into the mark, end card
B.put(fade(pitch(wf, 1.2), .005, .2), C['COLL'], -9); B.put(fade(S('tv_off'), .002, .3), C['COLL'] + .05, -10); B.put(S('impact_deep'), C['CARD'] - .08, -5); B.put(fade(pitch(gr, .75), .002, 1.2), C['CARD'] - .08, -15)
typing(C['L1'], .45, -13); B.put(pitch(punch, .9), C['L2'], -6); B.put(pitch(click, 1.0), C['L2'], -8); B.put(pitch(chirp, 1.26), C['L2'] + .25, -14); typing(C['L3'], .45, -13)
B.put(fade(S('power_down'), .005, .5)[:int(.58 * SR)], C['END'], -9); B.put(S('impact_deep')[:int(.58 * SR)], C['END'], -6)
x = B.x; x[-int(.2 * SR):] *= np.linspace(1, 0, int(.2 * SR))[:, None]
x, Lu, TP = master(x, ceil=-4.4); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: boot {sg(0, C["EYE"]):.1f} sorting {sg(C["EYE"], H0):.1f} stutter {sg(H0 + .3, HK - .2):.1f} hooked {sg(HK, WD):.1f} wide {sg(WD, C["COLL"]):.1f} card {sg(C["CARD"], C["END"]):.1f}')
from analyze import flux; from scipy.signal import resample_poly as rp
m = rp(x.mean(1), 22050, SR); oe, fps = flux(m, 250)
for nm, t0, t1 in (('sorting', C['EYE'], H0), ('hooked to end', HK, C['END'])):
    best = max(((np.mean([oe[int((t + s) * fps)] for t in np.arange(t0 + b, t1 - .3, b)]), s) for s in np.arange(-.12, .12, .004))); print(f'beat check {nm}: kick onsets vs film beat grid, best-fit offset {best[1] * 1000:+.0f} ms')
