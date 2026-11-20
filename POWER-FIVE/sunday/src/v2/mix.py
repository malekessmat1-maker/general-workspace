#!/usr/bin/env python3
"""sunday v2 soundtrack -> /dev/shm/five-sunday2/mix.wav. The client's voice forward; the guitar full for the good Sunday, band-limited and low while editing takes the day, full again on "take your Sunday back".
Under the picture: recorded ambiences and foley from POWER-FIVE/sfx2 (looped with crossfades and small pitch changes because the files are 1-2 s long) and the older recorded library. The stock clips have no sound of their own."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *; from cues import vo_track
from scipy.ndimage import uniform_filter1d
N = int(D * SR); tt = np.arange(N) / SR; S = lambda n: load(f'{SFX}/{n}.mp3'); S2 = lambda n: load(f'{SFX2}/{n}.mp3'); rng = np.random.default_rng(11)
rms = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
norm = lambda x, lv=-20: x * db(lv - 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9))
def loop(clip, dur, xf=.18):                       # a longer bed from a short recording: overlapping repeats, each slightly re-pitched and started at a different point
    out = np.zeros((int(dur * SR) + SR * 4, 2)); t = 0
    while t < dur:
        c = pitch(clip, float(rng.uniform(.95, 1.05))); k = int(rng.uniform(0, .25) * len(c)); c = fade(np.concatenate([c[k:], c[:k]]) if k else c, xf, xf); i = int(t * SR); out[i:i + len(c)] += c; t += len(c) / SR - xf
    return out[:int(dur * SR)]
def bed(B, clip, t0, t1, g, fin=.5, fout=.6, pan=0): B.put(fade(loop(clip, t1 - t0), fin, fout), t0, g, pan)
vo = filt(vo_track(), 'high', 70, 2)[:N]
mu = load(MUSIC); full = cut(mu, MUS0, MUS0 + D)[:N]; thin = filt(filt(full, 'high', 750, 2), 'low', 2400, 2) * db(4)
ramp = lambda t0, t1: np.clip((tt - t0) / (t1 - t0), 0, 1)
cold = ramp(6.3, 11.0) * (1 - ramp(21.6, 22.3) * .45) * (1 - ramp(26.6, 27.3)); mus = full * (1 - cold)[:, None] + thin * cold[:, None]
VL = np.median([rms(vo, at, at + b - a) for a, b, at, _ in VOSEG]); OPEN = VL - 8 - rms(full, 0, 6); gdb = np.full(N, OPEN)
segs = [(at - .05, at + b - a + .1) for a, b, at, _ in VOSEG]
for a, b in segs:
    v = rms(vo, a, b); m = rms(mus, a - .3, b + .3); gph = min(OPEN - 1, v - 13 - m); i, j = int((a - .2) * SR), int((b + .3) * SR); gdb[i:j] = np.minimum(gdb[i:j], gph)
gdb[int(28.3 * SR):int(31.8 * SR)] = OPEN + 2.5; gdb[int(34.7 * SR):] = OPEN + 2
gdb = uniform_filter1d(uniform_filter1d(gdb, int(.4 * SR)), int(.2 * SR)); mus = mus * db(gdb)[:, None]
B = Bus(D); B.x += vo + mus
birds = norm(S2('morning_birds')); park = norm(S2('park_walk')); cafe = norm(S2('cafe_chatter')); fan = norm(S2('computer_fan_night')); keys = norm(S2('keyboard_typing_long')); night = norm(S2('night_room'))
tk = S2('clock_tick'); tk = norm(fade(tk[int(.6 * SR):int(.95 * SR)], .002, .12), -26); mcl = S2('mouse_clicks'); mclk = norm(fade(mcl[int(.55 * SR):int(.75 * SR)], .001, .08), -24)
lid = S2('laptop_lid_close'); lid = fade(lid[int(.74 * SR):int(1.5 * SR)], .002, .3); chime = fade(S2('notification_chime')[:int(1.6 * SR)], .002, .8); whoosh = fade(S2('upload_whoosh'), .01, .25); pour = fade(S2('breakfast_pour'), .01, .3); vib = fade(S2('phone_vibrate_wood')[int(1.9 * SR):int(2.5 * SR)], .01, .15); msg = fade(S2('message_send')[:int(.9 * SR)], .002, .3)
# the good Sunday
bed(B, birds, 0, 5.6, -16, .4, 1.2); B.put(pour, .12, -12, -.2); bed(B, park, 1.0, 2.1, -13, .1, .3); bed(B, cafe, 2.0, 3.15, -12, .1, .35); bed(B, park, 3.0, 4.1, -17, .1, .3)
# editing alone: fan, keys, the clock
bed(B, fan, 6.3, 22.1, -20, 1.5, .5); bed(B, night, 12.4, 19.2, -14, .5, .5); bed(B, keys, 6.8, 12.6, -18, .5, .3, .2); bed(B, keys, 19.0, 22.0, -19, .2, .3, -.2)
for i in range(5): B.put(mclk, 6.6 + i, -10 if i != 2 else -40, -.6 + .3 * i)
B.put(vib, 8.55, -16, 0); B.put(msg, 8.92, -13, 0)
for t in np.arange(13.0, 19.0, 1.0): B.put(tk, t - .012, -4 + (0 if int(t) % 2 else -2)); B.put(filt(pitch(tk, .84), 'low', 3000), t + .5 - .012, -10)
for k in range(8): B.put(mclk, 16.0 + k * .135, -14 - k * .5, -.7 + .2 * k)
# making things, sending
bed(B, park, 22.0, 24.0, -15, .15, .4); bed(B, birds, 22.0, 24.2, -17, .2, .5); bed(B, cafe, 24.0, 25.0, -15, .05, .25)
bed(B, keys, 25.0, 25.5, -10, .05, .1); B.put(mclk, 25.57, -4); B.put(whoosh, 25.72, -17); B.put(lid, 26.62, -9)
# the Sunday, back
bed(B, birds, 26.9, 33.5, -12, .5, 1.5); bed(B, park, 27.0, 28.3, -13, .2, .3); bed(B, cafe, 28.3, 29.6, -13, .1, .3); bed(B, park, 30.8, 32.2, -14, .1, .4); B.put(chime, 28.52, -22, .5)
B.put(filt(fade(S('impact_deep'), .01, .8), 'low', 130, 2), 32.0, -16)
x = B.x; n = int(.8 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5; fx0 = (x - vo - mus) * db(-4); x = vo + mus + fx0     # the whole effects bus 4 dB down: it sits about 12 dB under the voice
pre = pyln.Meter(SR).integrated_loudness(x); x, Lu, TP = master(x); os.makedirs(SHM, exist_ok=True); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24'); k = Lu - pre
fxo = fx0 * db(k)
out = [f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP', f'{"phrase":46s} voice  music  margin (dB RMS over the phrase, after the fader)']; mn = 99
for (a, b, at, txt), (s0, s1) in zip(VOSEG, segs): v, m = rms(vo, s0, s1), rms(mus, s0, s1); mn = min(mn, v - m); out.append(f'{txt[:44]:46s} {v + k:5.1f}  {m + k:5.1f}  {v - m:5.1f}')
out.append(f'smallest voice-over-music margin {mn:.1f} dB | music: warm 3-5.5 s {rms(mus, 3, 5.5) + k:.1f}, drained 17-18.9 s {rms(mus, 17, 18.9) + k:.1f}, back 28.4-31.6 s {rms(mus, 28.4, 31.6) + k:.1f} dBFS')
out.append(f'effects and ambience alone (before the limiter, with the mastering gain): warm 0.2-5 s {rms(fxo, .2, 5):.1f}, editing 7-12 s {rms(fxo, 7, 12):.1f}, clock 13-19 s {rms(fxo, 13, 19):.1f}, back 27.5-31.5 s {rms(fxo, 27.5, 31.5):.1f} dBFS')
open(R + '/production/mix-report-v2.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
