#!/usr/bin/env python3
"""v2 soundtrack: one designed score from two CC BY tracks in a dominant-to-tonic relation (chaos: "Sneaky Snitch", D, time-stretched beat by beat
from 1.0x to 1.6x without pitch change, cut dead on the crash; fix: "Wallpaper", G major). SFX: recorded library only, tuned where tonal.
v1 docstring follows: Soundtrack for POWER-DESKTOP: two CC BY tracks cut on the film's stop (chaos: "Sneaky Snitch", fix: "Wallpaper", both Kevin MacLeod)
+ recorded SFX (POWER-MEANING/production/sfx-gen) trimmed to their true onset, pitched/filtered/reversed only, placed on production/cues2.json.
No synthesized sound. Master: -14 LUFS integrated, true peak <= -1 dBTP. -> /dev/shm/five-desktop/mix.wav"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import beats
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHM = '/dev/shm/five-desktop2'; SFX = R + '/../../POWER-MEANING/production/sfx-gen'; SR = 48000
C = json.load(open(R + '/production/cues2.json')); D = C['D']; N = int(D * SR); CU = C['CUES']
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

ST = 2 ** (1 / 12); F0 = 497.6; nD = lambda st: 587.33 / F0 * ST ** st; nG = lambda st: 783.99 / F0 * ST ** st      # glass ring partial -> notes of D (chaos) / G (fix)
gust = smp('dust_gust', .05); riser = load(f'{SFX}/riser_short.mp3'); riser /= np.abs(riser).max()
FREEZE, T0, B = C['FREEZE'], C['T0'], C['B']
tone = lambda r, f=500: hp(pitch(ring, r), f)
for c in CU:
    t, ty, g = c['t'], c['type'], c['g']; i = int(abs(g))
    if ty == 'tick': S(pitch(click, 1.25), -13 + g, t, ln=.12)
    elif ty in ('click', 'release'): S(click, -5 if ty == 'click' else -11, t, ln=.25)
    elif ty == 'open': S(pitch(wf, 1.3), -15, t - .03, ln=.3); S(pitch(click, .8), -14, t, ln=.12)
    elif ty == 'toast': S(tone(nD([0, -2, -4, -5, -7][i % 5]), 600), -12, t + .05, ln=.6, fo=.35)
    elif ty == 'msg': S(tone(nD(12), 900), -12, t, ln=.12, fo=.06); S(tone(nD(7), 900), -12, t + .09, ln=.2, fo=.12)
    elif ty == 'fail': S(punch, -3, t, ln=.6); S(tvoff, -8, t, ln=.7, fo=.2)
    elif ty == 'err': S(pitch(punch, 1.5), -10 + g * .2, t, ln=.22); S(click, -10, t, ln=.12)
    elif ty == 'tab': S(pitch(click, 1.5 + .03 * i), -16, t, ln=.08)
    elif ty == 'freeze': S(tvoff, -2, t, ln=1.2, fo=.5); S(pdn, -8, t, ln=1.0, fo=.4); S(deep, -5, t, ln=1.0, fo=.5)
    elif ty == 'hover': S(pitch(click, .7), -12, t, ln=.1)
    elif ty == 'spot': S(tone(nG(-12), 400), -15, t, ln=1.2, fo=.7); S(pitch(wf, 1.5), -20, t, ln=.25)
    elif ty == 'key':
        k = int(g); o = [0.0, .13, .26, .37][k % 4]; S(pitch(key[int(o * SR):], [1, 1.08, .94, 1.04, .9][k % 5]), -8 - (k * 7 % 3), t, ln=.11)
    elif ty == 'enter': S(pitch(key, .7), -4, t, ln=.2); S(pitch(click, .7), -6, t, ln=.2)
    elif ty == 'push':
        pk = np.argmax(np.abs(riser).max(1)) / SR; S(riser[:int((pk + .04) * SR)], T0 - pk, -9, fo=.03); S(wh, -10, t, ln=.6, fo=.2)
    elif ty == 'folder': S(stamp, -7, t, ln=.6); S(deep, -6, t, ln=1.0, fo=.5); S(tone(nG(0)), -14, t, ln=1.4, fo=.9)
    elif ty == 'tabclose': S(pitch(click, 1.0 + .04 * i), -11, t, ln=.07)
    elif ty == 'drag': S(wh, -11, t + .05, ln=.8, fo=.3)
    elif ty == 'drop': S(stamp, -4, t, ln=.6); S(deep, -7, t, ln=.9, fo=.5); S(pitch(wf, .8), -14, t - .12, ln=.3)
    elif ty == 'swipe': S(pitch(wf, 1.9), -15, t, ln=.2); S(pitch(click, 1.3), -15, t, ln=.1)
    elif ty == 'out': S(pitch(wf, 1.45), -11, t - .02, ln=.32); S(hp(pitch(stamp, 1.5), 300), -11, t + .28, ln=.2)
    elif ty == 'upload': S(pitch(wf, 1.2)[::-1][-int(.4 * SR):], -15, t)
    elif ty == 'step': S(hp(pitch(stamp, 1.3), 200), -7, t, ln=.25); S(tone(nG([0, 4, 7, 12][i])), -9, t + .02, ln=.5 if i < 3 else 1.4, fo=.3 if i < 3 else 1.0)
    elif ty == 'wipe': S(pitch(wf, 1.1), -11, t, ln=.6, fo=.3); S(tone(nG(7)), -13, t + B * .9, ln=.9, fo=.6)
    elif ty == 'msgwin': S(tone(nG(7), 900), -8, t, ln=.12, fo=.06); S(tone(nG(12), 900), -8, t + .09, ln=.5, fo=.35)
    elif ty == 'trash': S(hp(pitch(gust, 1.6), 800), -12, t, ln=.35, fo=.2); S(pitch(stamp, 1.2), -10, t + .1, ln=.2)
    elif ty == 'suck': S(pitch(wf, 1.2)[::-1][-int(.3 * SR):], -14, t - .1)
    elif ty == 'fill': S(pitch(click, 1.0 + .08 * g), -10, t, ln=.1)
    elif ty == 'flip': S(pitch(shut, 1.2 + .06 * g), -10, t + .08, ln=.14)
    elif ty == 'clocktick': S(pitch(click, 1.7 + .05 * g), -7, t, ln=.08)
    elif ty == 'sunrise': S(tone(nG(-5), 300), -12, t, ln=1.9, fo=1.2)
    elif ty == 'close': S(pitch(wf, 1.8), -15, t, ln=.2); S(pitch(click, .9), -13, t, ln=.1)
    elif ty == 'toastfinal': S(tone(nG(0)), -9, t + .05, ln=1.6, fo=1.0); S(tone(nG(4)), -12, t + .17, ln=1.4, fo=1.0); S(click, -12, t + .05, ln=.1)
    elif ty == 'pullback': S(wh, -12, t, ln=1.0, fo=.5)
    elif ty == 'dim': S(wh, -14, t, ln=.9, fo=.4)
    elif ty == 'endcard': S(deep, -6, t, ln=1.2, fo=.6)
    elif ty == 'endurl': S(stamp, -5, t, ln=.6)
# ---- music ----
A = load(R + '/production/audio/music/sneaky-snitch.mp3'); Bm = load(R + '/production/audio/music/wallpaper.mp3'); meter = pyln.Meter(SR)
pA, fA, _, _ = beats.grid(R + '/production/audio/music/sneaky-snitch.mp3', 2, 40, 70, 110); pB, fB, _, yB = beats.grid(R + '/production/audio/music/wallpaper.mp3', 2, 60, 70, 110)
CBt = C['CB']; mus = np.zeros((N, 2)); PAD = .06; xf = int(.006 * SR)
def stretch(x, sp):
    if abs(sp - 1) < 1e-3: return x
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f64le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f'atempo={sp:.5f}', '-f', 'f64le', '-'], input=x.tobytes(), capture_output=True).stdout, np.float64).reshape(-1, 2)
for k in range(len(CBt) - 1):                                           # beat k of the track -> film beat k, a little faster every beat, pitch unchanged
    dur = CBt[k + 1] - CBt[k]; sp = pA / dur; a0 = fA + k * pA; i0 = max(0, int((a0 - PAD) * SR)); seg = stretch(A[i0:int((a0 + pA + PAD) * SR)], sp)
    off = int((a0 * SR - i0) / sp); n = int(dur * SR) + xf; seg = seg[off:off + n].copy(); seg[:xf] *= np.linspace(0, 1, xf)[:, None]; seg[-xf:] *= np.linspace(1, 0, xf)[:, None]
    j = int(CBt[k] * SR); mus[j:j + len(seg)] += seg[:max(0, N - j)]
jf = int(FREEZE * SR); mus[jf:] = 0; mus[jf - int(.012 * SR):jf] *= np.linspace(1, 0, int(.012 * SR))[:, None]
mus[:jf] *= 10 ** ((-19 - meter.integrated_loudness(A[:40 * SR])) / 20) * np.linspace(1, 10 ** (3 / 20), jf)[:, None]          # and it gets louder into the crash
eB = np.abs(Bm).max(1); on = np.argmax(eB > .2 * eB.max()) / SR; nb = round((on - fB) / pB); srcB = fB + nb * pB
print(f'chaos: {60/pA:.1f} BPM stretched 1.00x -> {pA/(CBt[-1]-CBt[-2]):.2f}x over {len(CBt)-1} beats, ends {FREEZE:.2f} s | fix: {60/pB:.1f} BPM, period {pB:.4f} (film {B}), source start {srcB:.3f}')
i0 = int((srcB - .004) * SR); bm = Bm[max(0, i0):max(0, i0) + N - int((T0 - .004) * SR)].copy(); bm *= 10 ** ((-16.5 - meter.integrated_loudness(Bm[:60 * SR])) / 20); bm[:96] *= np.linspace(0, 1, 96)[:, None]
END = next(c['t'] for c in CU if c['type'] == 'endcard'); j = int((T0 - .004) * SR); mus[j:j + len(bm)] += bm
g = np.ones(N); k = int((END - .6) * SR); g[k:] = np.linspace(1, 10 ** (-5 / 20), N - k); f = int(1.3 * SR); g[-f:] *= np.linspace(1, 0, f) ** 1.5; mus *= g[:, None]
mix = mus + out_sfx

def tp(x): return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=0))) + 1e-12)
def limiter(x, ceil_db=-4.2, look=.002, rel=.08):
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
