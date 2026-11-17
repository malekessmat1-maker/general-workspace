#!/usr/bin/env python3
"""Soundtrack for POWER-DESKTOP: two CC BY tracks cut on the film's stop (chaos: "Sneaky Snitch", fix: "Wallpaper", both Kevin MacLeod)
+ recorded SFX (POWER-MEANING/production/sfx-gen) trimmed to their true onset, pitched/filtered/reversed only, placed on production/cues.json.
No synthesized sound. Master: -14 LUFS integrated, true peak <= -1 dBTP. -> /dev/shm/five-desktop/mix.wav"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import beats
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHM = '/dev/shm/five-desktop'; SFX = R + '/../../POWER-MEANING/production/sfx-gen'; SR = 48000
C = json.load(open(R + '/production/cues.json')); D = C['D']; N = int(D * SR); CU = C['CUES']
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
cache = {}
def smp(name, thr=0.2):
    """sample trimmed to its true onset (first sample over thr x peak, minus 4 ms), peak-normalised"""
    k = (name, thr)
    if k not in cache:
        x = load(f'{SFX}/{name}.mp3'); e = np.abs(x).max(1); i = max(0, int(np.argmax(e > thr * e.max())) - int(.004 * SR)); cache[k] = x[i:] / e.max()
    return cache[k]
def pitch(x, r):                      # speed change by ratio r (>1 = higher/shorter)
    n = int(len(x) / r); return np.stack([np.interp(np.arange(n) * r, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
out_sfx = np.zeros((N, 2))
def put(dst, x, t, g, ln=None, fo=.03, pan=0):
    x = x[:int(ln * SR)].copy() if ln else x.copy(); f = min(int(fo * SR), len(x) // 2); x[-f:] *= np.linspace(1, 0, f)[:, None]; x[:48] *= np.linspace(0, 1, 48)[:, None]
    x = x * 10 ** (g / 20) * np.array([1 - max(0, pan), 1 + min(0, pan)]); i = int(t * SR)
    if i >= N or i < 0: return
    n = min(len(x), N - i); dst[i:i + n] += x[:n]
S = lambda n, g, t, **k: put(out_sfx, n, t, g, **k)
click = smp('mouse_click'); key = load(f'{SFX}/keyboard_typing.mp3'); key /= np.abs(key).max(); stamp = smp('stamp'); shut = smp('camera_shutter')
wf = smp('whoosh_fast', .05); wh = smp('whoosh_heavy', .05); ring = smp('glass_ring', .05); punch = smp('impact_punch', .1); deep = smp('impact_deep', .1); tvoff = smp('tv_off', .05); pdn = smp('power_down', .05)
hp = lambda x, f: sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x, axis=0)
for c in CU:
    t, ty, g = c['t'], c['type'], c['g']
    if ty == 'tick': S(pitch(click, 1.25), -13 + g, t, ln=.12)
    elif ty in ('click', 'release'): S(click, -5 if ty == 'click' else -11, t, ln=.25)
    elif ty == 'open': S(pitch(wf, 1.3), -15, t - .03, ln=.3); S(pitch(click, .8), -14, t, ln=.12)
    elif ty == 'toast': S(hp(pitch(ring, 1.6), 600), -13, t + .05, ln=.7, fo=.4)
    elif ty == 'fail': S(punch, -3, t, ln=.6); S(tvoff, -8, t, ln=.7, fo=.2)
    elif ty == 'err': S(pitch(punch, 1.5), -9 + g * .3, t, ln=.25); S(click, -9, t, ln=.12)
    elif ty == 'tab': S(pitch(click, 1.5 + .02 * abs(g) * 5), -15, t, ln=.09)
    elif ty == 'freeze': S(tvoff, -2, t, ln=1.2, fo=.5); S(pdn, -9, t, ln=1.0, fo=.4)
    elif ty == 'spot': S(hp(pitch(ring, 1.2), 400), -17, t, ln=1.0, fo=.6); S(pitch(wf, 1.5), -20, t, ln=.25)
    elif ty == 'key':
        k = int(g); o = [0.0, .13, .26, .37][k % 4]; S(pitch(key[int(o * SR):], [1, 1.08, .94, 1.04, .9][k % 5]), -8 - (k * 7 % 3), t, ln=.11)
    elif ty == 'enter': S(pitch(key, .7), -4, t, ln=.2); S(pitch(click, .7), -6, t, ln=.2)
    elif ty == 'folder': S(stamp, -7, t, ln=.6); S(deep, -8, t, ln=1.0, fo=.5); S(hp(pitch(ring, 1.5), 500), -15, t, ln=1.2, fo=.8)
    elif ty == 'drag': S(wh, -11, t + .05, ln=.8, fo=.3)
    elif ty == 'drop': S(stamp, -4, t, ln=.6); S(deep, -7, t, ln=.9, fo=.5); S(pitch(wf, .8), -14, t - .12, ln=.3)
    elif ty == 'swipe': S(pitch(wf, 1.9), -15, t, ln=.2); S(pitch(click, 1.3), -15, t, ln=.1)
    elif ty == 'out': S(pitch(wf, 1.45), -11, t - .02, ln=.32); S(hp(pitch(stamp, 1.5), 300), -11, t + .28, ln=.2)
    elif ty == 'tabclose': S(pitch(click, 1.1 + .05 * g), -9, t, ln=.09)
    elif ty == 'suck': S(pitch(wf, 1.2)[::-1][-int(.3 * SR):], -14, t - .1)
    elif ty == 'fill': S(pitch(click, 1.0 + .08 * g), -10, t, ln=.1)
    elif ty == 'flip': S(pitch(shut, 1.2 + .06 * g), -10, t + .08, ln=.14)
    elif ty == 'clocktick': S(pitch(click, 1.7 + .05 * g), -7, t, ln=.08)
    elif ty == 'sunrise': S(hp(ring, 300), -12, t, ln=1.9, fo=1.2)
    elif ty == 'close': S(pitch(wf, 1.8), -15, t, ln=.2); S(pitch(click, .9), -13, t, ln=.1)
    elif ty == 'toastfinal': S(hp(pitch(ring, 1.33), 500), -9, t + .05, ln=1.6, fo=1.0); S(click, -12, t + .05, ln=.1)
    elif ty == 'dim': S(wh, -13, t, ln=.9, fo=.4)
    elif ty == 'endcard': S(deep, -6, t, ln=1.2, fo=.6)
    elif ty == 'endurl': S(stamp, -5, t, ln=.6)
# ---- music ----
FREEZE = next(c['t'] for c in CU if c['type'] == 'freeze'); T0 = next(c['t'] for c in CU if c['type'] == 'folder')
A = load(R + '/production/audio/music/sneaky-snitch.mp3'); Bm = load(R + '/production/audio/music/wallpaper.mp3'); meter = pyln.Meter(SR)
pA, fA, _, _ = beats.grid(R + '/production/audio/music/sneaky-snitch.mp3', 2, 40, 70, 110); pB, fB, _, yB = beats.grid(R + '/production/audio/music/wallpaper.mp3', 2, 60, 70, 110)
# chaos: from the track's first beat; fix: a beat of "Wallpaper" lands on the folder (T0); start at the first full-level beat of the track
eB = np.abs(Bm).max(1); on = np.argmax(eB > .2 * eB.max()) / SR; nb = round((on - fB) / pB); srcB = fB + nb * pB
print(f'chaos track: period {pA:.4f} first beat {fA:.3f} | fix track: period {pB:.4f} first beat {fB:.3f} first sound {on:.3f} -> source start {srcB:.3f}')
mus = np.zeros((N, 2))
a = A[int(fA * SR):int((fA + FREEZE) * SR)].copy(); a *= 10 ** ((-19 - meter.integrated_loudness(A[:40 * SR])) / 20); a[-int(.02 * SR):] *= np.linspace(1, 0, int(.02 * SR))[:, None]; mus[:len(a)] += a
i0 = int((srcB - .004) * SR); bm = Bm[max(0, i0):max(0, i0) + N - int((T0 - .004) * SR)].copy(); bm *= 10 ** ((-16.5 - meter.integrated_loudness(Bm[:60 * SR])) / 20); bm[:96] *= np.linspace(0, 1, 96)[:, None]
END = next(c['t'] for c in CU if c['type'] == 'endcard'); j = int((T0 - .004) * SR); mus[j:j + len(bm)] += bm
g = np.ones(N); k = int((END - .6) * SR); g[k:] = np.linspace(1, 10 ** (-5 / 20), N - k); f = int(1.3 * SR); g[-f:] *= np.linspace(1, 0, f) ** 1.5; mus *= g[:, None]
mix = mus + out_sfx
def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-3.2, look=.002, rel=.08):
    ceil = 10 ** (ceil_db / 20); up = resample_poly(x, 4, 1, axis=0); sr = SR * 4
    req = np.minimum(1.0, ceil / np.maximum(np.max(np.abs(up), 1), 1e-9)); req = minimum_filter1d(req, size=2 * int(look * sr) + 1)
    out = np.empty_like(req); gg = 1.0; rc = np.exp(-1 / (rel * sr))
    for i in range(len(req)):
        t = req[i]; gg = t if t < gg else t + (gg - t) * rc; out[i] = gg
    return resample_poly(up * out[:, None], 1, 4, axis=0)
out = mix
for it in range(5):
    out = out * 10 ** ((-14.0 - meter.integrated_loudness(out)) / 20); out = limiter(out)
    if abs(meter.integrated_loudness(out) + 14) < .15: break
print(f'integrated {meter.integrated_loudness(out):.2f} LUFS, true peak {tp(out):.2f} dBTP, music-only {meter.integrated_loudness(mus):.1f} sfx-only {meter.integrated_loudness(out_sfx):.1f} (pre-master)')
sf.write(SHM + '/mix.wav', out, SR, subtype='PCM_24')
