#!/usr/bin/env python3
"""MISSION v2 soundtrack -> /dev/shm/five-mission2/mix.wav
Music: "Night Drive" by 1000 Handz (CC BY 4.0), 108 BPM. Film beat F plays source beat F+4 up to film beat 57 (the six missions sit on the full groove from source beat 32, a bar line);
at film beat 57 the edit jumps to source beat 82.5 so the track's own breakdown plays under the TOO LATE -> FIRST flip and its return (source beat 88) lands on the stats card (film beat 62.5). No time-stretch.
From STREAM ENDED to the call the music is a muffled low-pass copy of itself (half-way during the slow-motion jump).
Effects: the new recorded-style library POWER-FIVE/sfx2 (car_engine_pass, tyre_screech_jump, city_evening, success_sting, crowd_cheer_street, fail_thud, keyboard_typing_long, mouse_clicks,
phone_vibrate_wood, notification_chime, ...) plus slices of the first library, trimmed, pitched by resampling, filtered, layered. No oscillators or noise generators. The stock clips have no sound of their own."""
import json, sys, os, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *; from audiolib import *
import analyze
C = json.load(open(CUES)); D = C['D']; b = C['b']; B = Bus(D); S = lambda n: load(f'{SFX}/{n}.mp3'); S2 = lambda n: load(f'{SFX2}/{n}.mp3'); MS = C['MS']
F = MUSIC + '/1kh-night-drive-4.mp3'; mu = load(F); y = analyze.load(F); oe, fps = analyze.flux(y)
def T(k):
    base = 0.5225 + k * b; best = max((np.mean([oe[int((base + j * b + s) * fps)] for j in range(-2, 6)]), s) for s in np.arange(-.07, .07, .002)); return base + best[1]
tA, tB = T(4), T(88) - 5.5 * b; print(f'source beat 4 at {tA:.3f} s, beat 32 at {T(32):.3f} (expected {tA + 28 * b:.3f}), beat 88 at {T(88):.3f}')
N = int(D * SR); M = np.zeros((N, 2)); a = fade(cut(mu, tA, tA + 57 * b + .03), .02, .03); M[:len(a)] += a[:N]
i0 = int(57 * b * SR) - int(.01 * SR); a = fade(cut(mu, tB - .01, tB + 20 * b), .02, .1); n = min(len(a), N - i0); M[i0:i0 + n] += a[:n]
ML = filt(M, 'low', 330, 4); tt = np.arange(N) / SR
def env(pts): return np.interp(tt, [p[0] for p in pts], [p[1] for p in pts])
w = env([(0, 0), (C['JUMP'], 0), (C['JUMP'] + .15, .6), (C['LAND'] - .05, .6), (C['LAND'] + .05, 0), (C['ENDED'] - .05, 0), (C['ENDED'] + .1, 1), (C['CALL'] + 1.3 * b, 1), (C['SENT'], .6), (MS[0] - .3, .4), (MS[0], 0), (D, 0)])
gdb = env([(0, -3.5), (C['STREAM'] - .1, -3.5), (C['STREAM'], -1), (C['ENDED'], -1), (C['ENDED'] + .2, 1), (C['FAIL'], 1), (C['FAIL'] + .1, -2), (C['CALL'], -1), (MS[0] - .05, 0), (MS[0], 0), (C['FLIP'] - .05, 0), (C['FLIP'] + .1, 3), (C['STATS'] - .05, 3), (C['STATS'], 0), (C['FINAL'], 0), (C['FINAL'] + .5, -1.5), (D, -1.5)])
B.x += (M * (1 - w)[:, None] + ML * w[:, None]) * db(gdb)[:, None]
# slices
click = fade(cut(S('mouse_click'), 1.60, 1.72), .001, .03); stamp = fade(cut(S('stamp'), 2.16, 2.75), .002, .15); gr = S('glass_ring')[int(.117 * SR):]
punch = fade(cut(S('impact_punch'), 0, .4), .001, .15); deep = S('impact_deep'); wf = S('whoosh_fast'); wh = S('whoosh_heavy'); shut = fade(cut(S('camera_shutter'), .84, 1.1), .001, .05)
ting = lambda p, d=.5: fade(pitch(gr[:int(d * p * SR)], p), .002, d * .7)
sting0 = S2('success_sting'); chime = S2('notification_chime'); kb = S2('keyboard_typing_long'); mc = S2('mouse_clicks'); cflip = fade(cut(S2('card_flip'), .05, .3), .002, .08)
rng = np.random.default_rng(11)
def loop(a, dur, xf=.15):
    out = np.zeros((int(dur * SR), 2)); a = fade(st(a), xf, xf); step = len(a) - int(xf * SR); i = 0
    while i < len(out): n = min(len(a), len(out) - i); out[i:i + n] += a[:n]; i += step
    return out
def blip(t, g=-20, p=None): B.put(pitch(click, p or rng.uniform(1.3, 2.4)), t, g, pan=rng.uniform(-.1, .6))
def passed(t, i=0, g=0):                      # MISSION PASSED: the recorded brass sting (pitch varied a little each time) on a stamp + punch
    B.put(fade(pitch(wf[:int(.35 * SR)], 1.4)[::-1], .05, .01), t - .22, -11 + g); B.put(stamp, t, -7 + g); B.put(pitch(punch, 1.1), t, -8 + g)
    B.put(fade(pitch(sting0, (1.0, 1.06, .94, 1.03, .97, 1.09, 1.12)[i % 7]), .002, .3), t - .01, -7 + g); B.put(pitch(shut, 1.3), t + .02, -14 + g, pan=.5)
# the desk: keys, mouse, the room
B.put(fade(loop(kb, C['STREAM']), .2, .3), 0, 8, pan=-.2); B.put(fade(loop(S2('computer_fan_night'), C['STREAM'] + .3, .4), .4, .4), 0, -6)
for t0 in (.9, 1.7, 2.3, 3.1, 3.9): B.put(fade(mc, .005, .1), t0, -6, pan=.35)
B.put(stamp, .28, -5); B.put(punch, .28, -5); B.put(fade(pitch(wf[:int(.3 * SR)], 1.2)[::-1], .05, .01), .08, -11); B.put(pitch(click, 1.2), 1.5 * b, -12)
B.put(fade(wf[:int(.3 * SR)], .005, .1), C['HANDS'] - .05, -12); B.put(fade(wf[:int(.3 * SR)], .005, .1), C['HANDS'] + 1.5 * b - .05, -13)
# the stream: engine, city, chat, the jump with weight
ST = C['STREAM']; J = C['JUMP']; L = C['LAND']; eng = S2('car_engine_pass')
B.put(fade(wh, .02, .5), ST - .2, -9); B.put(fade(eng, .05, .3), ST, -9, pan=-.15); B.put(fade(pitch(eng, 1.12), .2, .25), ST + .95, -10, pan=.1); B.put(fade(loop(S2('city_evening'), L - ST + 1.0, .3), .3, .5), ST, -2)
t = ST + .1
while t < J: blip(t); t += rng.uniform(.1, .2)
B.put(fade(pitch(S('riser_short'), 1.1), .1, .02), J - .9, -13); B.put(pitch(punch, .8), J, -6); B.put(fade(pitch(wh, .5), .02, .8), J, -7); B.put(fade(filt(pitch(eng, .5), 'low', 900), .05, .4)[:int((L - J) * SR)], J + .05, -12)
ts = S2('tyre_screech_jump'); B.put(fade(ts, .02, .25), L - 1.30 + .04, -7); B.put(deep, L, -2); B.put(pitch(punch, .7), L, -3); B.put(fade(S('dust_gust'), .01, .5)[:int(1.0 * SR)], L + .02, -9); B.put(fade(pitch(eng, 1.2), .05, .3)[:int(.9 * SR)], L + .15, -11)
t = J + .12
while t < C['ENDED']: blip(t, -17); t += rng.uniform(.04, .09)
B.put(fade(S2('audience_ooh'), .01, .3), J + .3, -15)
# stream ended, the long night, the fail
EN = C['ENDED']; B.put(fade(S('power_down'), .005, .4), EN - .02, -6); B.put(fade(cut(S2('laptop_lid_close'), .7, 1.4), .005, .2), EN + .05, -8); B.put(fade(pitch(cut(S('tape_rewind'), .3, 1.6), .7), .05, .3), EN + .3, -16)
B.put(fade(S2('night_room')[:int((C['CALL'] - EN + .5) * SR)], .3, .4), EN, 22); B.put(fade(loop(S2('computer_fan_night'), C['CALL'] - EN, .4), .4, .3), EN, -8)
tk = fade(cut(S2('clock_tick'), .6, .85), .002, .05); t, k = EN + .5, 0
while t < C['FAIL'] - .05: B.put(pitch(tk, 1.0 if k % 2 else 1.12), t, 14, pan=.4); t += max(.07, .3 * .9 ** k); k += 1
B.put(pitch(punch, .9), C['OBJ'], -9); B.put(fade(kb[:int(.5 * SR)], .002, .05), C['OBJ'] + .05, 8)
FL = C['FAIL']; B.put(S2('fail_thud'), FL - .12, 4); B.put(fade(filt(pitch(deep, .6), 'low', 160), .002, .8), FL, -2); B.put(fade(pitch(wh, .45), .02, .9), FL - .05, -10); B.put(fade(S('heartbeat')[:int(1.5 * SR)], .01, .3), FL + .3, -10)
# the call: a real phone buzzing on the desk
CL = C['CALL']; pv = S2('phone_vibrate_wood'); B.put(fade(pv[:int(.42 * SR)], .005, .04), CL + .02, -7, pan=.1); B.put(fade(pv[int(.5 * SR):int(.9 * SR)], .005, .04), CL + .65 * b * 1.0 + .1, -7, pan=.1)
B.put(fade(cut(S2('touchscreen_typing'), .46, .62), .002, .05), CL + 1.3 * b, -6); B.put(fade(chime, .002, .6), CL + 1.3 * b + .05, -15)
SN = C['SENT']; B.put(fade(S2('upload_whoosh'), .005, .2), SN - .05, -11); B.put(fade(chime, .002, .8), SN + .6, -11); B.put(fade(kb[:int(.8 * SR)], .05, .2), SN + .1, 6)
# missions
for i, m in enumerate(MS):
    B.put(fade(pitch(wf[:int(.3 * SR)], 1.3), .005, .12), m - .05, -11); B.put(pitch(punch, 1.25), m, -10); passed(m + 2 * b, i); blip(m + 2 * b + .08, -13, 1.7)
m = MS[0]; B.put(fade(pitch(S('riser_long')[:int(.7 * SR)], 1.3), .1, .05), m, -15)
for k in range(6): B.put(pitch(stamp, 1.25 + .05 * k), m + (.95 + k * .2 + .16) * b, -10, pan=(-.4, .4)[k % 2]); B.put(pitch(cflip, 1.1 + .05 * k), m + (.95 + k * .2 + .16) * b, -12)
m = MS[1]; B.put(shut, m + .05, -10); B.put(fade(pitch(ts, .8), .05, .4)[:int(1.2 * SR)], m + .1, -17)
for k in range(5): B.put(pitch(punch, 1.5 + .06 * k), m + (.4 + k * .32) * b, -10); B.put(pitch(click, 1.2), m + (.4 + k * .32) * b, -12)
m = MS[2]
for k in range(6): B.put(fade(pitch(wf[:int(.25 * SR)], 1.6 + .08 * k), .005, .1), m + (.3 + k * .24) * b, -14, pan=(-.5, .5)[k % 2]); B.put(pitch(cflip, .9 + .05 * k), m + (.3 + k * .24 + .3) * b, -9)
B.put(fade(S2('message_send'), .005, .3), m + 1.9 * b - .39, -14)
m = MS[3]; B.put(fade(S2('upload_whoosh'), .005, .2), m - .1, -10); B.put(fade(chime, .002, .7), m + .8 * b, -9); B.put(pitch(click, 1.0), m + 1.1 * b, -11); B.put(fade(mc, .005, .1), m + 1.8 * b - .6, -5); B.put(ting(2.0, .4), m + 1.8 * b, -15)
B.put(fade(loop(kb, 1.6), .1, .2), m + .2, 4, pan=-.2)
m = MS[4]
for k in range(7): B.put(pitch(stamp, .85 + .04 * k), m + (.2 + k * .25 + .3) * b, -10, pan=(-.3, .3)[k % 2])
B.put(fade(loop(S2('city_evening'), 2.0, .3), .3, .4), m, -6)
m = MS[5]; B.put(fade(pitch(S('riser_short'), 1.0), .1, .02), m, -14)
for k in range(12): B.put(ting(rng.choice([2, 2.52, 3, 3.36, 4]), .35), m + (.5 + k * .11) * b, -17, pan=rng.uniform(-.7, .7)); blip(m + (.5 + k * .11) * b, -16)
B.put(fade(S2('audience_ooh'), .01, .4), m + 2 * b + .12, -12); B.put(fade(S2('cafe_chatter'), .1, .4), m + 2 * b, -12); B.put(fade(chime, .002, .6), m + 3 * b, -13); B.put(fade(wf[:int(.3 * SR)], .005, .1), m + 3 * b - .05, -13)
# six stars, the crowd, the flip, stats, end card
SX = C['SIX']; B.put(deep, SX + .1, -3); B.put(fade(filt(cut(S('braam'), 0, 2.0), 'high', 60), .002, 1.2), SX + .1, -11); passed(SX + .1, 6, -1); B.put(fade(loop(S2('city_evening'), 1.4, .3), .3, .3), SX, -4)
CR = C['CROWD']; ch = S2('crowd_cheer_street'); B.put(fade(ch, .05, .5), CR - .1, -6); B.put(fade(pitch(ch, .92), .3, .6), CR + .8, -11); B.put(fade(S2('audience_applause')[:int(2.6 * SR)], .2, 1.0), CR + .3, -12); B.put(pitch(punch, 1.0), CR, -8)
FP = C['FLIP']; B.put(fade(pitch(wh, .9), .02, .5), FP - .15, -10); B.put(fade(loop(kb, 2.8), .2, .4), FP + .1, 5, pan=-.25); B.put(fade(mc, .005, .1), FP + .6, -8, pan=.3); B.put(fade(loop(S2('computer_fan_night'), 3.0, .4), .4, .4), FP, -8)
for u0 in (.3, 1.5, 2.8, 3.8): B.put(fade(chime, .002, .35)[:int(.5 * SR)], FP + u0 * b, -17, pan=.4)
for k in range(9): tk2 = FP + (.6 + k * .34 + .25) * b; B.put(pitch(cflip, .85 + .04 * k), tk2, -5, pan=(k - 4) * .12); B.put(pitch(stamp[:int(.2 * SR)], 1.5), tk2, -14, pan=(k - 4) * .12)
B.put(pitch(punch, 1.2), FP + 4.0 * b, -6); B.put(fade(S2('gameshow_ding'), .001, 1.0), FP + 4.0 * b, 12); B.put(ting(2.0, .8), FP + 4.0 * b, -13)
STt = C['STATS']; B.put(deep, STt, -2); B.put(stamp, STt, -4); B.put(fade(pitch(wf[:int(.35 * SR)], 1.4)[::-1], .05, .01), STt - .22, -10); B.put(fade(pitch(sting0, 1.0), .002, .3), STt, -10)
for k in range(4): B.put(pitch(stamp, 1.2), STt + (.9 + k * 1.4) * b, -9); B.put(pitch(click, 1.4), STt + (.9 + k * 1.4) * b, -11)
FN = C['FINAL']; B.put(fade(pitch(wh, 1.0), .02, .5), FN - .2, -9); B.put(punch, FN, -6); B.put(stamp, FN + .3, -3); B.put(deep, FN + .3, -4); B.put(fade(chime, .002, 1.0), FN + .7, -14)
x = B.x; x[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
x, Lu, TP = master(x, ceil=-3.4); sf.write(SHM + '/mix.wav', x, SR, subtype='PCM_24')
sg = lambda a, c: 20 * np.log10(np.sqrt((x[int(a * SR):int(c * SR)] ** 2).mean()) + 1e-9)
print(f'mix: {Lu:.2f} LUFS, true peak {TP:.2f} dBTP | rms dBFS: desk {sg(0, ST):.1f} stream {sg(ST, EN):.1f} ended {sg(EN, FL):.1f} fail {sg(FL, CL):.1f} call {sg(CL, MS[0]):.1f} missions {sg(MS[0], SX):.1f} six {sg(SX, FP):.1f} flip {sg(FP, STt):.1f} stats {sg(STt, FN):.1f} end {sg(FN, D):.1f}')
from scipy.signal import resample_poly as rp
m = rp(x.mean(1), 22050, SR); oe2, fps2 = analyze.flux(m, 250)
best = max(((np.mean([oe2[int((t + s) * fps2)] for t in np.arange(MS[0], SX - .3, b)]), s) for s in np.arange(-.12, .12, .004))); print(f'beat check missions: kick onsets vs film beat grid, best-fit offset {best[1] * 1000:+.0f} ms')
