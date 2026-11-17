#!/usr/bin/env python3
"""Mix for version A or B from production/plan_<V>.json: music (Aldous Ichnite, Memory Cache Reset, CC BY 4.0) + recorded-style SFX library
(+ Apollo 11 NASA audio in B). Mastered to -14 LUFS integrated, <= -1 dBTP (4x oversampled). Output /dev/shm/glow/audio/mix_<V>.wav
usage: mix.py A|B"""
import os, sys, json, subprocess
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = sys.argv[1]; SR = 48000
P = json.load(open(f'{ROOT}/production/plan_{V}.json')); D = P['D']; N = int(D * SR) + SR // 10
SFX = ROOT + '/production/audio/sfx'; OUT = '/dev/shm/glow/audio'; os.makedirs(OUT, exist_ok=True)
def load(f):
    a = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(a, np.float32).reshape(-1, 2).copy()
def onset(x, frac=0.12):
    e = np.abs(x).max(1); return int(np.argmax(e > e.max() * frac))
# music: film t -> source t + OFF (film beat 0 at 2.2 s = source beat 7 at 3.361 s)
OFF = 1.161
mus = load(ROOT + '/production/audio/music/memory-cache-reset.mp3')
music = np.zeros((N, 2), np.float32)
M = P['music']
def place_music(f0, f1, s0):
    a, b = int(f0 * SR), min(N, int(f1 * SR)); s = int(s0 * SR); seg = mus[s:s + (b - a)]; music[a:a + len(seg)] = seg
if V == 'A': place_music(0, D, OFF)
else:
    place_music(0, M['stop'], OFF)
    place_music(M['resume'], D, 34.288)          # re-enters on a downbeat after the track's own breakdown
t = np.arange(N) / SR
# 0-2.2 s: build from near silence (gain ramp + low-pass opening into the full track)
lp = sosfilt(butter(2, 350, 'low', fs=SR, output='sos'), music, axis=0)
bmix = np.clip(t / M['full'], 0, 1) ** 2
music = music * bmix[:, None] + lp * (1 - bmix[:, None])
g = np.where(t < M['full'], 10 ** ((-40 + 40 * np.clip(t / M['full'], 0, 1) ** 0.6) / 20), 1.0)
music *= g[:, None]
if V == 'B':
    st = int(M['stop'] * SR); music[st:int(M['resume'] * SR)] = 0.0       # true digital silence from the dead stop
    r = int(M['resume'] * SR); f = int(0.006 * SR); music[r:r + f] *= np.linspace(0, 1, f)[:, None]
fo = int(1.8 * SR); music[N - fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
music *= 10 ** (-4 / 20)
# effects
fx = np.zeros((N, 2), np.float32); cache = {}
LEN = {'keyboard_typing': 0.7, 'tv_off': 0.5, 'whoosh_fast': 0.35, 'camera_shutter': 0.3, 'impact_deep': 1.2, 'dust_gust': 1.2, 'glass_ring': 2.2, 'mouse_click': 0.25, 'riser_short': 1.6, 'impact_punch': 0.5}
for name, tt, gdb in P['cues']:
    if name == 'apollo':
        x, sr0 = sf.read(OUT + '/apollo.wav'); x = np.stack([x, x], 1).astype(np.float32)
        x *= 10 ** (-3 / 20) / np.abs(x).max(); a = int(tt * SR); fx[a:a + len(x)] += x[:N - a]; continue
    if name not in cache: cache[name] = load(f'{SFX}/{name}.mp3')
    x = cache[name]; o = onset(x) if name not in ('riser_short',) else 0
    seg = x[max(0, o - int(0.01 * SR)):][:int(LEN.get(name, 0.8) * SR)].copy()
    seg *= 10 ** (gdb / 20) / max(1e-6, np.abs(seg).max())
    ff = min(int(0.05 * SR), len(seg) // 3); seg[-ff:] *= np.linspace(1, 0, ff)[:, None]
    if name == 'riser_short': a = int((tt + 1.45) * SR) - len(seg)          # riser ends on the stop
    else: a = int(tt * SR)
    a = max(0, a); fx[a:a + len(seg)] += seg[:N - a]
mix = music + fx
if V == 'B':      # nothing at all may leak into the silence except the Apollo take
    st = int(M['stop'] * SR); r = int(M['resume'] * SR); ap = [c for c in P['cues'] if c[0] == 'apollo'][0]
    keep = np.zeros(N, bool); a = int(ap[1] * SR); keep[a:a + int(7 * SR)] = True
    mix[st:r][~keep[st:r]] = 0.0
meter = pyln.Meter(SR)
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-1.5, look=.002, rel=.06):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    # one-pole release, vectorised in blocks
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        q = req[i]; gg = q if q < gg else q + (gg - q) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(6):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
    L, T = meter.integrated_loudness(out), tp(out)
    if abs(L + 14) < .15 and T <= -1.0: break
if V == 'B': out[int(M['stop'] * SR):int(M['resume'] * SR)][~keep[int(M['stop'] * SR):int(M['resume'] * SR)]] = 0.0
out = out[:int(D * SR)]
sf.write(f'{OUT}/mix_{V}.wav', out.astype(np.float32), SR, subtype='PCM_24')
print(V, 'mix', round(meter.integrated_loudness(out), 2), 'LUFS', round(tp(out), 2), 'dBTP', 'D', D)
