#!/usr/bin/env python3
"""day24 v2 soundtrack -> /dev/shm/five-day24b/mix.wav. Adds the recorded library in POWER-FIVE/sfx2 (looped with crossfades where the files are short): a clock tick as the pulse, night room, birds, a cafe at midday, keys and mouse in the suite, upload whoosh, lid close, notification chime.
v1 notes: The client's voice forward; the score under it on a per-phrase fader (voice >= 12 dB over music while speaking);
effects are recorded sounds only (trimmed, pitched, filtered): soft ticks on the hour snaps, quiet interface sounds."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *; from cues import vo_track
from scipy.ndimage import uniform_filter1d
N = int(D * SR); S = lambda n: load(f'{SFX}/{n}.mp3'); S2 = lambda n: load(f'{SFX2}/{n}.mp3'); C = json.load(open(CUES)); rng2 = np.random.default_rng(5)
norm = lambda x, lv=-20: x * db(lv - 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9))
def loop(clip, dur, xf=.18):
    out = np.zeros((int(dur * SR) + SR * 4, 2)); t = 0
    while t < dur:
        c = pitch(clip, float(rng2.uniform(.95, 1.05))); k = int(rng2.uniform(0, .25) * len(c)); c = fade(np.concatenate([c[k:], c[:k]]) if k else c, xf, xf); i = int(t * SR); out[i:i + len(c)] += c; t += len(c) / SR - xf
    return out[:int(dur * SR)]
def bed(B, clip, t0, t1, g, fin=.4, fout=.5, pan=0): B.put(fade(loop(clip, t1 - t0), fin, fout), t0, g, pan)
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
vo = filt(vo_track(), 'high', 70, 2)[:N]
mu = load(MUSIC); mb = Bus(D); mb.put(cut(mu, MUS0, MUS0 + D + .1), 0); mus = mb.x
VL = np.median([rms(vo, at, at + b - a) for a, b, at, _ in VOSEG]); OPEN = VL - 9 - rms(mus, 28.9, 34.4); gdb = np.full(N, OPEN)
segs = [(at - .05, at + b - a + .1) for a, b, at, _ in VOSEG]
for a, b in segs:
    v = rms(vo, a, b); m = rms(mus, a - .3, b + .3); gph = min(OPEN - 1.5, v - 13.5 - m); i, j = int((a - .2) * SR), int((b + .3) * SR); gdb[i:j] = np.minimum(gdb[i:j], gph)
gdb[int(37.9 * SR):] = OPEN + 2
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.4 * SR)), int(.2 * SR)); mus = mus * db(gdb)[:, None]
B = Bus(D); B.x += vo + mus
mc = S('mouse_click'); click = fade(mc[int(1.6 * SR):int(1.72 * SR)], .0005, .06)
tick = lambda p=1.0, lp=5000: filt(pitch(click, p), 'low', lp)
wf = fade(S('whoosh_fast')[:int(.6 * SR)], .01, .3); st = S('stamp'); stamp = filt(fade(st[int(2.15 * SR):int(2.55 * SR)], .002, .25), 'low', 3000); thud = filt(fade(S('impact_punch')[:int(.5 * SR)], .003, .35), 'low', 220)
kt = S('keyboard_typing'); gr = S('glass_ring'); ding = fade(pitch(gr[:int(1.6 * SR)], 1.5), .003, .7)
for t, h in C['HOURS']: B.put(tick(.8, 3800), t - .005, -11); B.put(tick(.5, 1800), t - .005, -13); B.put(tick(1.25, 7000), t + .09, -22)
up = fade(S2('upload_whoosh'), .01, .25); B.put(up, 2.42, -24, -.3); B.put(thud, 3.36, -17); B.put(stamp, 3.82, -19, .2)
lid = S2('laptop_lid_close'); lid = fade(lid[int(.74 * SR):int(1.5 * SR)], .002, .3); B.put(lid, 4.95, -12, -.5)      # the laptop shuts
rng = np.random.default_rng(4)
for t0, t1 in [(6.5, 7.12), (7.4, 8.02), (8.3, 8.92)]:
    t = t0
    while t < t1: B.put(filt(pitch(fade(kt, .002, .05), float(rng.uniform(.85, 1.2))), 'high', 400), t, -27 + float(rng.uniform(-2, 1)), float(rng.uniform(-.2, .5))); t += float(rng.uniform(.3, .42))
B.put(tick(1.1, 6000), 9.12, -12, .2); B.put(tick(.6, 2500), 9.12, -14, .2)
for i in range(5): B.put(tick(1.35 + .05 * i, 7000), 11.52 + .2 + i * .24, -15, -.3 + .15 * i)
B.put(filt(pitch(wf, .7), 'high', 250), 15.4, -22); B.put(tick(1.2), 16.95, -19, .2); B.put(tick(1.3), 17.5, -19, .25)
for i in range(5): B.put(tick([.7, .9, 1.1, .8, 1.0][i], 4000), 18.36 + i * .24, -15, -.5 + .25 * i); B.put(thud, 18.36 + i * .24, -27)
B.put(filt(wf, 'high', 300), 21.1, -20, -.2); B.put(filt(fade(S('whoosh_heavy')[:int(1.1 * SR)], .02, .6), 'high', 150), 22.4, -23)
for i in range(4): B.put(tick(1.2 + .08 * i, 7000), (54 + i) * BEAT, -14, .45)
B.put(thud, 28.8, -15); B.put(filt(wf, 'high', 300), 30.3, -20, .2); chime = fade(S2('notification_chime')[:int(1.7 * SR)], .002, .8); B.put(chime, 30.99, -19, -.5)
B.put(up, 33.12, -24, -.3); B.put(thud, 34.08, -17); B.put(stamp, 34.54, -20, .2)
B.put(filt(fade(S('impact_deep'), .01, .8), 'low', 140, 2), 35.03, -13)
# the real day and the real suite (sfx2)
birds = norm(S2('morning_birds')); cafe = norm(S2('cafe_chatter')); fan = norm(S2('computer_fan_night')); keys = norm(S2('keyboard_typing_long')); night = norm(S2('night_room')); park = norm(S2('park_walk'))
tk = S2('clock_tick'); tk = norm(fade(tk[int(.6 * SR):int(.95 * SR)], .002, .12), -26); mcl = S2('mouse_clicks'); mclk = norm(fade(mcl[int(.55 * SR):int(.75 * SR)], .001, .08), -24)
for k in range(1, 36): B.put(tk if k % 2 else filt(pitch(tk, .84), 'low', 3000), k * 2 * BEAT - .012, -9 if k % 2 else -12, -.75)       # the film's pulse: one tick every two beats, from the dial's side
bed(B, night, 6.24, 10.1, -16, .5, .5, -.4); bed(B, birds, 10.08, 13.9, -22, .3, .5, -.5); bed(B, park, 13.92, 19.6, -24, .3, .5, -.5); bed(B, cafe, 13.92, 19.6, -25, .5, .6, -.5); bed(B, night, 24.0, 28.8, -16, .5, .4, -.4)
for t0 in (6.24, 13.92, 24.0): bed(B, fan, t0, t0 + 1.44, -24, .1, .2, .4)
bed(B, keys, 10.08, 11.5, -18, .05, .15, .4); B.put(mclk, 19.9, -12, .4); B.put(mclk, 20.55, -13, .4); B.put(mclk, 6.9, -14, .4); B.put(mclk, 24.7, -14, .4)
x = B.x; n = int(.7 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
x, Lu, TP = master(x); os.makedirs(SHM, exist_ok=True); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pyln.Meter(SR).integrated_loudness(B.x)
out = [f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP', f'{"phrase":42s} voice  music  margin (dB RMS over the phrase, after the fader)']; mn = 99
for (a, b, at, txt), (s0, s1) in zip(VOSEG, segs): v, m = rms(vo, s0, s1), rms(mus, s0, s1); mn = min(mn, v - m); out.append(f'{txt[:40]:42s} {v + k:5.1f}  {m + k:5.1f}  {v - m:5.1f}')
out.append(f'smallest margin {mn:.1f} dB | music alone 37.9-38.6 s: {rms(mus, 37.9, 38.6) + k:.1f} dBFS')
open(R + '/production/mix-report-v2.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
