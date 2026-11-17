#!/usr/bin/env python3
"""v2 mix for A or B from production/plan2_<V>.json. Music: Aldous Ichnite, "Memory Cache Reset" (CC BY 4.0). Effects: the recorded-style library only.
B adds the Apollo 11 take (NASA, public domain) and level-complex-full's own audio under the bridge. -14 LUFS, <= -1 dBTP. Output /dev/shm/glow/audio/mix2_<V>.wav"""
import os, sys, json, subprocess, random
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = sys.argv[1]; SR = 48000
P = json.load(open(f'{ROOT}/production/plan2_{V}.json')); D = P['D']; N = int(D * SR) + SR // 10; M = P['music']
SFX = ROOT + '/production/audio/sfx'; OUT = '/dev/shm/glow/audio'; os.makedirs(OUT, exist_ok=True)
def load(f, ss=None, dur=None):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss is not None else []) + ['-i', f] + (['-t', str(dur)] if dur else []) + ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
def onset(x, frac=0.12): e = np.abs(x).max(1); return int(np.argmax(e > e.max() * frac))
OFF = 1.161
mus = load(ROOT + '/production/audio/music/memory-cache-reset.mp3'); music = np.zeros((N, 2), np.float32)
def place(f0, f1, s0):
    a, b = int(f0 * SR), min(N, int(f1 * SR)); seg = mus[int(s0 * SR):int(s0 * SR) + (b - a)]; music[a:a + len(seg)] = seg
if V == 'A': place(0, D, OFF)
else: place(0, M['stop'], OFF); place(M['resume'], D, 34.288)
t = np.arange(N) / SR
lp = sosfilt(butter(2, 350, 'low', fs=SR, output='sos'), music, axis=0); bm = np.clip(t / M['full'], 0, 1) ** 2
music = music * bm[:, None] + lp * (1 - bm[:, None])
music *= np.where(t < M['full'], 10 ** ((-40 + 40 * np.clip(t / M['full'], 0, 1) ** 0.6) / 20), 1.0)[:, None]
if V == 'B':
    music[int(M['stop'] * SR):int(M['resume'] * SR)] = 0; r = int(M['resume'] * SR); f = int(0.006 * SR); music[r:r + f] *= np.linspace(0, 1, f)[:, None]
fo = int(1.6 * SR); music[N - fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
music *= 10 ** (-4 / 20)
fx = np.zeros((N, 2), np.float32); cache = {}; rnd = random.Random(5)
def sfx(name):
    if name not in cache: cache[name] = load(f'{SFX}/{name}.mp3')
    return cache[name]
def put(x, at, gdb, length, norm=True, fade=0.03):
    o = onset(x); seg = x[max(0, o - int(0.004 * SR)):][:int(length * SR)].copy()
    if norm: seg *= 10 ** (gdb / 20) / max(1e-6, np.abs(seg).max())
    ff = min(int(fade * SR), len(seg) // 3)
    if ff: seg[-ff:] *= np.linspace(1, 0, ff)[:, None]
    a = max(0, int(at * SR)); n = min(len(seg), N - a)
    if n > 0: fx[a:a + n] += seg[:n]
for cue in P['cues']:
    name = cue[0]
    if name == 'tick':                                 # tiny real clicks: shutter blade or mouse button, level varies so it breathes
        src = sfx('camera_shutter') if rnd.random() < 0.6 else sfx('mouse_click'); put(src, cue[1], cue[2], 0.05 + 0.04 * rnd.random(), fade=0.015)
    elif name == 'shutter': put(sfx('camera_shutter'), cue[1], cue[2], 0.14)
    elif name == 'click': put(sfx('mouse_click'), cue[1], cue[2], 0.25)
    elif name == 'typing':                             # the 0.48 s keyboard take re-cut into a run of presses
        tt, dur, g = cue[1], cue[2], cue[3]; x = sfx('keyboard_typing'); k = 0; tc = tt
        while tc < tt + dur:
            s0 = int((0.03 + 0.09 * (k % 4)) * SR); seg = x[s0:s0 + int(0.12 * SR)].copy(); seg *= 10 ** ((g - 3 * rnd.random()) / 20) / max(1e-6, np.abs(seg).max())
            ff = int(0.02 * SR); seg[-ff:] *= np.linspace(1, 0, ff)[:, None]; a = int(tc * SR); fx[a:a + len(seg)] += seg[:N - a]; tc += 0.085 + 0.05 * rnd.random(); k += 1
    elif name == 'riser':
        x = sfx('riser_short'); seg = x[:int(1.6 * SR)].copy(); pk = int(np.argmax(np.abs(seg).max(1))); seg = seg[:pk + 1]
        seg *= 10 ** (cue[2] / 20) / max(1e-6, np.abs(seg).max()); a = int(cue[1] * SR) - len(seg); fx[max(0, a):a + len(seg)] += seg[max(0, -a):]
    elif name == 'apollo':
        x, _ = sf.read(OUT + '/apollo.wav'); x = np.stack([x, x], 1).astype(np.float32); x *= 10 ** (-3 / 20) / np.abs(x).max(); a = int(cue[1] * SR); fx[a:a + len(x)] += x[:N - a]
    elif name == 'clip_audio':                         # POWER's finished edit with its own sound
        x = load(ROOT + '/../POWER-LAUNCH-FILM/assets/portfolio/level-complex-full.mp4', cue[3], cue[2]); x *= 10 ** (-4 / 20) / max(1e-6, np.abs(x).max())
        f = int(0.01 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]; x[-f:] *= np.linspace(1, 0, f)[:, None]; a = int(cue[1] * SR); fx[a:a + len(x)] += x[:N - a]
    else:
        L = {'tv_off': 0.5, 'impact_deep': 1.2, 'dust_gust': 1.0, 'whoosh_fast': 0.35, 'glass_ring': 2.2, 'impact_punch': 0.5}.get(name, 0.8); put(sfx(name), cue[1], cue[2], L)
mix = music + fx
keep = np.ones(N, bool)
if V == 'B':
    keep[int(M['stop'] * SR):int(M['resume'] * SR)] = False
    for a, b in M['keep']: keep[int(a * SR):int(b * SR)] = True
    mix[~keep] = 0
meter = pyln.Meter(SR)
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.5, look=.002, rel=.06):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        q = req[i]; gg = q if q < gg else q + (gg - q) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(6):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
    if abs(meter.integrated_loudness(out) + 14) < .15 and tp(out) <= -1.0: break
out = out[:N]; out[~keep[:len(out)]] = 0; out = out[:int(D * SR)]
sf.write(f'{OUT}/mix2_{V}.wav', out.astype(np.float32), SR, subtype='PCM_24')
print(V, 'mix2', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP', 'D', D)
