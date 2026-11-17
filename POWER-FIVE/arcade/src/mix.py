#!/usr/bin/env python3
"""Soundtrack for POWER-ARCADE: chiptune track ("Itty Bitty 8 Bit", Kevin MacLeod, CC BY 4.0) on the film's beat grid (145.3 BPM)
+ arcade blips built ONLY by processing the recorded library (POWER-MEANING/production/sfx-gen): trimmed to onset, pitched,
sample-rate-decimated (sample-and-hold) and bit-crushed. No oscillators, no noise generators.
Master: -14 LUFS integrated, true peak <= -1 dBTP after AAC. -> /dev/shm/five-arcade/mix.wav"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import beats
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHM = '/dev/shm/five-arcade'; SFX = R + '/../../POWER-MEANING/production/sfx-gen'; SR = 48000
C = json.load(open(R + '/production/cues.json')); D = C['D']; N = int(D * SR); CU = C['CUES']; Q = 0.4128
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def smp(name, thr=0.2):
    x = load(f'{SFX}/{name}.mp3'); e = np.abs(x).max(1); i = max(0, int(np.argmax(e > thr * e.max())) - int(.003 * SR)); return x[i:] / e.max()
def pitch(x, r):
    n = int(len(x) / r); return np.stack([np.interp(np.arange(n) * r, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def crush(x, bits=4, rate=8000):
    """decimate by sample-and-hold to `rate`, quantise to `bits`"""
    h = SR / rate; idx = (np.floor(np.arange(len(x)) / h) * h).astype(int); y = x[idx]; m = np.abs(y).max() + 1e-9; L = 2 ** (bits - 1); return np.round(y / m * L) / L
def env(x, ln, a=.002, rel=None):
    x = x[:int(ln * SR)].copy(); n = len(x); rel = rel or ln * .6; e = np.ones(n); k = int(a * SR); e[:k] = np.linspace(0, 1, k); r = min(n, int(rel * SR)); e[n - r:] *= np.linspace(1, 0, r) ** 1.5; return x * e[:, None]
ring = smp('glass_ring', .05); click = smp('mouse_click'); stamp = smp('stamp'); punch = smp('impact_punch', .1); deep = smp('impact_deep', .1); tvoff = smp('tv_off', .05); pdn = smp('power_down', .05)
wf = smp('whoosh_fast', .05); braam = smp('braam', .05); shut = smp('camera_shutter'); gust = smp('dust_gust', .05)
ringc = sosfilt(butter(2, 250, 'high', fs=SR, output='sos'), ring, axis=0)
def note(r, ln=.09, bits=4, rate=11025):                       # a pitched, crushed slice of the recorded glass ring = one arcade blip
    return env(crush(pitch(ringc[int(.004 * SR):int(.004 * SR) + int(ln * r * SR) + 64], r), bits, rate), ln)
def arp(rs, step=.07, last=.22, **k):
    out = np.zeros((int((step * len(rs) + last + .05) * SR), 2))
    for i, r in enumerate(rs):
        n = note(r, last if i == len(rs) - 1 else step * 1.1, **k); j = int(i * step * SR); out[j:j + len(n)] += n
    return out
def hitc(x, r=1.0, ln=.2, bits=4, rate=6000): return env(crush(pitch(x, r)[:int(ln * SR) + 64], bits, rate), ln)
sfx = np.zeros((N, 2))
def S(x, t, g):
    i = int(t * SR)
    if i < 0 or i >= N: return
    x = x * 10 ** (g / 20); n = min(len(x), N - i); sfx[i:i + n] += x[:n]
ST = 2 ** (1 / 12); MAJ = [1, ST ** 4, ST ** 7, 2]
for c in CU:
    t, ty, g = c['t'], c['type'], c['g']
    if ty == 'title': S(hitc(punch, 1, .3), t, -8); S(arp([.5, .75, 1], .06), t, -12)
    elif ty == 'blip': S(note([1, ST ** 2, ST ** 4, 2][int(g)], .1), t, -12)
    elif ty == 'coin': S(arp([ST ** 7 * 2, ST ** 12 * 2], .07, .4, bits=5, rate=16000), t, -6)
    elif ty == 'select': S(arp([1, ST ** 5, 2], .06, .15), t, -9)
    elif ty == 'start': S(arp([1, ST ** 4, ST ** 7], .05, .1), t, -11)
    elif ty == 'enemy': S(hitc(stamp, .6, .25), t, -8); S(arp([ST ** 6, 1, ST ** 6, 1], .07, .08), t, -11)
    elif ty == 'swipe': S(hitc(wf, 2.2, .25, 5, 9000), t, -6); S(hitc(punch, 1.3, .2), t, -5)
    elif ty == 'gameover': S(arp([2, ST ** 8, ST ** 5, ST ** 1, .5 * ST ** 8], .09, .3), t, -6); S(hitc(pdn, 1.2, .6, 4, 5000), t, -12)
    elif ty == 'count': S(note(ST ** (7 + 2 * int(g)), .09), t, -7); S(hitc(click, 1.5, .05, 3, 8000), t, -10)
    elif ty == 'boom': S(hitc(deep, 1, .7, 3, 4000), t, -3); S(hitc(tvoff, 1, .5, 3, 5000), t, -8)
    elif ty == 'fog': S(hitc(gust, .7, .9, 3, 3000), t, -12)
    elif ty == 'sleep': S(hitc(pdn, .8, .9, 4, 4000), t, -9)
    elif ty == 'join': S(hitc(braam, 1.5, .9, 4, 6000), t, -8); S(arp([1, ST ** 4, ST ** 7, 2, ST ** 16], .07, .4, bits=5, rate=16000), t + .05, -6)
    elif ty == 'powerword': S(hitc(punch, 1, .3), t, -5); S(arp([2, ST ** 19], .06, .3), t, -8)
    elif ty == 'suit': S(arp([1, ST ** 7, 2, ST ** 19], .05, .2), t, -8)
    elif ty == 'power': b = ST ** int(g); S(arp([b, b * ST ** 4, b * ST ** 7, b * 2], .055, .28, bits=5, rate=16000), t, -4); S(hitc(punch, 1.4, .15), t, -7)
    elif ty == 'defuse': S(arp([ST ** 7, 1], .08, .15), t, -9); S(hitc(click, 1, .06), t, -9)
    elif ty == 'slash': S(hitc(wf, 2.6, .14, 4, 9000), t, -7); S(hitc(shut, 1.5, .1, 3, 8000), t, -8)
    elif ty == 'stun': S(note(ST ** (12 + 3 * int(g)), .08), t, -9); S(hitc(click, 1.2, .05), t, -10)
    elif ty == 'wave': S(hitc(deep, 1.5, .3, 3, 5000), t, -6); S(hitc(wf, 1.5, .25, 4, 7000), t, -10)
    elif ty == 'zip': S(hitc(wf, 2 + .3 * g, .18, 4, 9000), t, -8)
    elif ty == 'spin': S(arp([1, ST ** 3, ST ** 7, ST ** 10, 2, ST ** 15], .045, .12), t, -9)
    elif ty == 'ping': S(note(2 * ST ** (2 * int(g)), .1), t, -9)
    elif ty == 'split': S(note(ST ** (4 * int(g) + 5), .08), t, -8)
    elif ty in ('break', 'hudbreak'): S(hitc(stamp, 1.2, .25, 3, 7000), t, -6); S(hitc(shut, .8, .2, 3, 6000), t + .04, -8)
    elif ty == 'boss': S(hitc(braam, .9, 1.0, 3, 4000), t, -7); S(hitc(stamp, .5, .4), t, -6)
    elif ty == 'clank': S(hitc(stamp, 1.6, .25, 4, 9000), t, -3); S(hitc(punch, .8, .3), t, -4)
    elif ty == 'ko': S(hitc(deep, 1, .8, 3, 4000), t, -2); S(hitc(punch, 1, .3), t, -3); S(arp([1, ST ** 4, ST ** 7, 2, ST ** 16, ST ** 19, 4], .05, .3, bits=5, rate=16000), t + .05, -6)
    elif ty == 'combo': S(arp([2, ST ** 16, ST ** 19, 4], .04, .2), t, -8)
    elif ty == 'clear': S(arp([1, 1, ST ** 4, ST ** 7, 2, ST ** 7, 2], .1, .5, bits=5, rate=16000), t, -4)
    elif ty == 'tally': S(hitc(stamp, 1.5, .15, 4, 9000), t, -6); S(arp([ST ** (4 * int(g)), ST ** (4 * int(g) + 7)], .06, .2), t + .15, -8)
    elif ty == 'hiscore': S(arp([2, ST ** 16, ST ** 19, 4, ST ** 19, 4], .06, .3, bits=5, rate=16000), t, -6)
    elif ty == 'letter': S(hitc(stamp, 1.3, .2, 4, 9000), t, -4); S(note(MAJ[int(g)] * 2, .2), t, -7)
    elif ty == 'end': S(hitc(deep, 1, .6, 3, 5000), t, -5); S(arp([1, ST ** 7, 2], .05, .5, bits=5, rate=16000), t, -7)
    elif ty == 'url': S(arp([ST ** 7 * 2, ST ** 12 * 2], .07, .4, bits=5, rate=16000), t, -7)
# ---- music on the beat grid ----
MF = R + '/production/audio/music/itty-bitty-8-bit.mp3'; M = load(MF); p, first, _, _ = beats.grid(MF, 2, 60, 120, 180); meter = pyln.Meter(SR)
print(f'music: period {p:.4f} s ({60/p:.2f} BPM), first beat {first:.3f} s; film beat {Q}')
mus = M[int((first - .004) * SR):][:N].copy(); mus *= 10 ** ((-17 - meter.integrated_loudness(M[:60 * SR])) / 20)
gain = np.ones(N); lp = sosfilt(butter(2, 600, 'low', fs=SR, output='sos'), mus, axis=0); mixlp = np.zeros(N)
def seg(t0, t1, v, arr, ramp=.03):
    a, b = int(t0 * SR), int(t1 * SR); k = int(ramp * SR); arr[a:b] = v; arr[a:a + k] = np.linspace(arr[a - 1], v, k); arr[b - k:b] = np.linspace(v, arr[min(N - 1, b)], k)
go = [c['t'] for c in CU if c['type'] == 'gameover']; join = next(c['t'] for c in CU if c['type'] == 'join')
seg(go[0], Q * 14, .22, gain); seg(go[1], Q * 18, .22, gain); seg(go[2], join, .45, gain); seg(go[2], join, 1, mixlp); seg(0, Q * 8, .7, gain, .01)
mus = (mus * (1 - mixlp[:, None]) + lp * mixlp[:, None]) * gain[:, None]; f = int(.9 * SR); mus[-f:] *= (np.linspace(1, 0, f) ** 1.5)[:, None]
mix = mus + sfx * 10 ** (-5 / 20)                     # effects sit under the track: the music drives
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
print(f'integrated {meter.integrated_loudness(out):.2f} LUFS, true peak {tp(out):.2f} dBTP, music-only {meter.integrated_loudness(mus):.1f} sfx-only {meter.integrated_loudness(sfx):.1f} (pre-master)')
sf.write(SHM + '/mix.wav', out, SR, subtype='PCM_24')
