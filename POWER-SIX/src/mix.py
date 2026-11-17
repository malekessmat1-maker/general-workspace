#!/usr/bin/env python3
"""Soundtrack: placed VO + the score edited on its bar lines + recorded SFX placed by hand on picture events -> /dev/shm/six/audio/mix.wav.
No synthesized sound anywhere: every non-voice sample comes from production/audio (the ElevenLabs recorded-style library + score).
Score edit (90 BPM, bar 2.6667 s): sparse piano/pulse under stages 01-03, the full beat enters on arrival at stage 04 ("Then it moves"),
runs 7 bars minus one beat, drops out for one beat, and the score's final chord lands on the spoken "POWER" as the glass mark settles.
Mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled), voice >= 10 dB over music+effects while speaking."""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM, SFX, MUSIC
SR = 48000; A = SHM + '/audio/'
C = json.load(open(R + '/production/cues.json')); D = C['D']; N = int(D * SR); P = C['P']; G0 = C['G0']; CO = C['CO']; VE = C['VE']
ps = lambda n: P[n - 1]['s']; pe = lambda n: P[n - 1]['e']; won = lambda n, k: P[n - 1]['words'][k]['on']
def load(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
vo = sf.read(A + 'vo_placed.wav')[0]; vo = np.stack([vo, vo], 1)[:N]; vo = np.pad(vo, ((0, N - len(vo)), (0, 0)))
vo = sosfilt(butter(2, 70, 'high', fs=SR, output='sos'), vo, axis=0)
# ---- score edit ----
M = load(MUSIC); BAR = 60 / 90 * 4; BEAT = BAR / 4
POWER_ON = won(22, 1); CH = 53.32; BEATIN = 21.30
TL = POWER_ON + 0.02; TM = TL - 7 * BAR                      # film time where the beat enters (= arrival at stage 04)
mus = np.zeros((N, 2))
def put(dst_t, src_t0, src_t1, fin=0.01, fout=0.01):
    a = M[int(src_t0 * SR):int(src_t1 * SR)].copy(); n = len(a); i = int(dst_t * SR)
    fi, fo = int(fin * SR), int(fout * SR); a[:fi] *= np.linspace(0, 1, fi)[:, None]; a[n - fo:] *= np.linspace(1, 0, fo)[:, None]
    n = min(n, N - i); mus[i:i + n] += a[:n]
put(CO, BEATIN - (TM - CO), BEATIN + 0.012, fin=0.5, fout=0.012)                 # sparse section starts with the voice (after the cold open), ends on the beat entry
put(TM, BEATIN, BEATIN + 7 * BAR - BEAT, fin=0.004, fout=0.06)                  # 7 bars of beat minus the last beat
put(TL, CH - 0.02, min(len(M) / SR, CH + D - TL), fin=0.01, fout=2.0)           # one beat of silence, then the final chord on "POWER"
WEB0 = VE - .1; WEB1 = VE + 3.95
put(WEB0 + .3, 2 * BAR, 4 * BAR + 0.3, fin=0.9, fout=0.3)                          # under the website tease: a sparse bar pair from the score's intro
mus[int((D - .6) * SR):] *= np.linspace(1, 0, N - int((D - .6) * SR))[:, None]
# ---- effects: (file, film time of the hit, hit offset inside the file, gain dB, max length s) ----
HIT = {'dust_drag': 0.3, 'mouse_click': 1.605, 'stamp': 0.53, 'camera_shutter': 1.07, 'marker_strike_write': 1.42, 'riser_long': 1.53, 'riser_short': 0.80, 'whoosh_fast': 0.14,
       'dust_gust': 0.55, 'whoosh_heavy': 0.12, 'glass_ring': 0.0, 'impact_deep': 0.0, 'impact_punch': 0.0, 'braam': 0.0, 'power_down': 0.05, 'channel_surfing': 0.0,
       'keyboard_typing': 0.0, 'liquid_splash': 0.0, 'heartbeat': 0.0, 'tape_rewind': 0.0}
A0 = [ps(n) - .4 for n in (3, 7, 9, 10, 14, 16)]; L0 = [A0[1] - .95, A0[2] - .95, A0[3] - .95, A0[4] - .95, A0[5] - .95, ps(19) - .7]
FILL0 = pe(21) + .02
EV = [('channel_surfing', CO + 0.25, -21, 2.9), ('power_down', CO + 2.25, -18, 1.0), ('dust_gust', CO + 3.95, -15, 1.6), ('whoosh_heavy', CO + 4.0, -15, 0.8),
      ('dust_gust', CO + 5.3, -22, 1.4), ('mouse_click', ps(3) + .05, -8, .4)]
# cold open: notifications landing on the phone (real clicks / shutter ticks, short), a low heartbeat as the stack speeds up
NT = [0.55, 1.35, 2.0, 2.5, 2.9, 3.18, 3.4, 3.58, 3.72, 3.84, 3.94, 4.03, 4.11, 4.18, 4.24]; STOP = 4.36
for k, t in enumerate(NT):
    EV.append(('mouse_click', t, -9 - 0.5 * k, .12) if k < 5 or k % 2 else ('camera_shutter', t, -17, .09))
EV += [('heartbeat', 2.15, -21, 1.0), ('heartbeat', 3.25, -18, 1.0)]
# each stage: the struggle line is struck through with a marker
for a in A0: EV.append(('marker_strike_write', a + .62, -13, .45))
# website tease: a click on each level button, the divider dragged, then the closing card
EV += [('mouse_click', WEB0 + .25 + 20 / 30, -7, .3), ('mouse_click', WEB0 + .25 + 36 / 30, -7, .3), ('mouse_click', WEB0 + .25 + 56 / 30, -10, .3), ('dust_drag', WEB0 + .25 + 56 / 30, -20, 1.0),
       ('whoosh_heavy', WEB0 + 3.35, -20, .7), ('glass_ring', WEB1 + .1, -20, 1.9), ('impact_deep', WEB1 + .15, -17, .9)]
def typing(t0, t1, g=-15):                                   # the 0.5 s keyboard take, re-cut into a varied run of key presses
    k = 0; t = t0
    while t < t1: EV.append(('keyboard_typing', t, g - 3 * ((k * 7) % 3) / 2, 0.16 + 0.06 * (k % 3), 0.04 * (k % 4))); t += 0.11 + 0.035 * ((k * 5) % 3); k += 1
typing(A0[0] - .35, A0[0] + .35, -20)
typing(ps(4), ps(4) + .62); typing(ps(5), ps(5) + .42); EV.append(('marker_strike_write', ps(5) + .52, -11, 0.5)); typing(ps(5) + .66, ps(5) + .98); typing(ps(6), ps(6) + .4, -17)
EV += [('mouse_click', ps(6) + .45, -10, .4),
       ('whoosh_heavy', L0[0] + .14, -12, .8), ('dust_gust', L0[0] + .12, -15, 1.4),
       ('mouse_click', ps(7) + .25, -12, .4), ('impact_punch', P[7]['words'][0]['on'], -16, .4), ('camera_shutter', P[7]['words'][0]['on'] + .02, -14, .3),
       ('whoosh_heavy', L0[1] + .16, -12, .8), ('dust_gust', L0[1] + .1, -16, 1.4),
       ('dust_gust', ps(9) + .62, -14, 1.3), ('camera_shutter', ps(9) + 1.08, -10, .3),
       ('riser_short', A0[3] - .02, -12, 1.0), ('impact_deep', TM, -9, .9), ('whoosh_heavy', A0[3] + .3, -15, .8),
       ('impact_punch', P[10]['words'][0]['on'], -12, .4), ('whoosh_fast', ps(12) + .1, -17, .5), ('mouse_click', ps(12) + .35, -6, .4),
       ('liquid_splash', P[12]['words'][0]['on'] + .02, -15, .8), ('impact_punch', P[12]['words'][0]['on'], -14, .4),
       ('whoosh_heavy', L0[3] + .16, -12, .8), ('dust_gust', L0[3] + .1, -16, 1.4),
       ('stamp', ps(15) + .35, -9, .9), ('mouse_click', ps(15) + .9, -7, .4), ('camera_shutter', ps(15) + .92, -14, .3),
       ('whoosh_heavy', L0[4] + .16, -12, .8), ('dust_gust', L0[4] + .1, -16, 1.4),
       ('stamp', ps(17), -9, .9), ('whoosh_fast', ps(18) - .05, -18, .6), ('camera_shutter', ps(18) + .05, -17, .3), ('camera_shutter', ps(18) + .2, -19, .3), ('camera_shutter', ps(18) + .33, -20, .3),
       ('dust_gust', L0[5] + .2, -12, 1.6), ('whoosh_heavy', L0[5] + .3, -15, .8), ('heartbeat', ps(19) + .1, -16, 1.7),
       ('riser_long', pe(21) - .1, -11, 1.6), ('glass_ring', FILL0 - .02, -13, 1.95), ('liquid_splash', G0 + .25, -13, .8),
       ('impact_deep', TL, -6, .9), ('braam', TL, -12, 2.4), ('glass_ring', ps(23) + .1, -24, 1.9)]
sfx = np.zeros((N, 2)); cache = {}
for e in EV:
    name, t, g, ln = e[:4]; skip = e[4] if len(e) > 4 else 0
    if name not in cache:
        cache[name] = load(f'{SFX}/{name}.mp3') if name != 'dust_drag' else sosfilt(butter(2, [300, 2500], 'band', fs=SR, output='sos'), load(f'{SFX}/dust_gust.mp3'), axis=0)
    x = cache[name]; h = HIT[name]; s0 = int((h + skip) * SR) if name == 'keyboard_typing' else max(0, int((h - min(h, 0.25 if name not in ('riser_long', 'riser_short') else h)) * SR))
    lead = (int(h * SR) - s0) / SR if name != 'keyboard_typing' else 0
    seg = x[s0:s0 + int((ln + lead) * SR)].copy(); f = min(int(.04 * SR), len(seg) // 3)
    seg[:int(.002 * SR)] *= np.linspace(0, 1, int(.002 * SR))[:, None]; seg[-f:] *= np.linspace(1, 0, f)[:, None]
    seg *= 10 ** (g / 20) / max(1e-6, np.abs(x).max()) * 0.9                  # gains are relative to each file's own peak (car_drift etc. clip at source)
    i = int((t - lead) * SR); j = max(0, i); seg = seg[j - i:]; n = min(len(seg), N - j); sfx[j:j + n] += seg[:n]
# the room at night under the cold open: the 1 s room-tone take looped with crossfades and lifted; dead silence after the stack stops
rt = load(SFX + '/room_tone.mp3'); rt = rt[int(.05 * SR):int(.95 * SR)]; rt = rt - rt.mean(0); xf = int(.15 * SR); room = np.zeros((int((STOP + .1) * SR), 2)); pos = 0
while pos < len(room):
    seg = rt.copy(); seg[:xf] *= np.linspace(0, 1, xf)[:, None]; seg[-xf:] *= np.linspace(1, 0, xf)[:, None]; n = min(len(seg), len(room) - pos); room[pos:pos + n] += seg[:n]; pos += len(seg) - xf
room *= 10 ** (-44 / 20) / (np.sqrt((room ** 2).mean()) + 1e-9); room[-int(.04 * SR):] *= np.linspace(1, 0, int(.04 * SR))[:, None]; sfx[:len(room)] += room
sfx[int((STOP + .06) * SR):int((CO - .02) * SR)] = 0
meter = pyln.Meter(SR)
vo *= 10 ** ((-16.5 - meter.integrated_loudness(vo[np.abs(vo).max(1) > 1e-4])) / 20)
mus *= 10 ** ((-24.0 - meter.integrated_loudness(mus[np.abs(mus).max(1) > 1e-4])) / 20)
# duck the score under speech (fast attack, slow release), and lift it where the voice rests
e = np.sqrt(np.maximum(0, uniform_filter1d((vo ** 2).mean(1), int(.05 * SR)))); act = (20 * np.log10(e + 1e-9) > -45).astype(float)
act = np.maximum(act, uniform_filter1d(act, int(.25 * SR)) > 0.01).astype(float)
tgt = 1 - act * (1 - 10 ** (-5.0 / 20)); g = np.empty(N); cur = 1.0; a, r = np.exp(-1 / (.04 * SR)), np.exp(-1 / (.35 * SR))
for i in range(N):
    x = tgt[i]; c = a if x < cur else r; cur = x + (cur - x) * c; g[i] = cur
bed = mus * g[:, None] + sfx * 10 ** (-3 / 20)
def db(x): return 10 * np.log10((x ** 2).mean() + 1e-12)
v = act > 0
# per-second guard: wherever the voice speaks, music+effects must sit >= 10 dB under it
sec = np.ones(N); W1 = SR // 2
for i0 in range(0, N, W1):
    vv = (np.abs(vo[i0:i0 + W1]).max(1) > 1e-3)
    if vv.sum() < SR * .1: continue
    m = db(vo[i0:i0 + W1][vv]) - db(bed[i0:i0 + W1][vv] + 1e-9)
    if m < 11.0: sec[i0:i0 + W1] = 10 ** (-(11.0 - m) / 20)
sec = minimum_filter1d(sec, SR // 4); sec = uniform_filter1d(sec, int(.12 * SR)); bed *= sec[:, None]
mix = vo + bed
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.4, look=.002, rel=.08):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]; gg = t if t < gg else t + (gg - t) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(8):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
    Lq, T = meter.integrated_loudness(out), tp(out)
    if abs(Lq + 14) < .1 and T <= -1.0: break
nf = int(.3 * SR); out[-nf:] *= np.linspace(1, 0, nf)[:, None] ** 2; out[:int(.01 * SR)] *= np.linspace(0, 1, int(.01 * SR))[:, None]
sf.write(A + 'mix.wav', out.astype(np.float32), SR, subtype='PCM_24')
print('mix:', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP', '| beat enters', round(TM, 3), 'chord', round(TL, 3))
vv = np.abs(vo).max(1) > 1e-3; bb = bed
for n in range(1, 25):
    i0, i1 = int(ps(n) * SR), int(pe(n) * SR); m = vv[i0:i1]
    print(f'  phrase {n:2d}: voice over music+fx {db(vo[i0:i1][m]) - db(bb[i0:i1][m] + 1e-9):5.1f} dB')
