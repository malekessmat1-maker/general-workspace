#!/usr/bin/env python3
"""v2 soundtrack for POWER-ARCADE (two tracks, see production/MUSIC-LICENCE.md; blips tuned to each track's detected key).
v1 docstring follows:
Soundtrack for POWER-ARCADE: chiptune track ("Itty Bitty 8 Bit", Kevin MacLeod, CC BY 4.0) on the film's beat grid (145.3 BPM)
+ arcade blips built ONLY by processing the recorded library (POWER-MEANING/production/sfx-gen): trimmed to onset, pitched,
sample-rate-decimated (sample-and-hold) and bit-crushed. No oscillators, no noise generators.
Master: -14 LUFS integrated, true peak <= -1 dBTP after AAC. -> /dev/shm/five-arcade/mix.wav"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import minimum_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import beats
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHM = '/dev/shm/five-arcade2'; SFX = R + '/../../POWER-MEANING/production/sfx-gen'; SR = 48000
C = json.load(open(R + '/production/cues2.json')); D = C['D']; N = int(D * SR); CU = C['CUES']; Q = C['q']; DD = C['d']; J0 = C['J0']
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

ST = 2 ** (1 / 12); RING_F0 = 497.6                                    # measured strongest partial of glass_ring (src/key.py f0)
KB = 493.88 / RING_F0; KD = 587.33 / RING_F0                           # level track ~B minor, win track D major (src/key.py)
n_ = lambda semis, base: base * ST ** semis
raw_ring = env(ring[:int(2.0 * SR)], 2.0, rel=1.4); whh = smp('whoosh_heavy', .05); riser = load(f'{SFX}/riser_short.mp3'); riser /= np.abs(riser).max()
deaths = [c['t'] for c in CU if c['type'] == 'death']; starts = [c['t'] for c in CU if c['type'] == 'start']
for c in CU:
    t, ty, g = c['t'], c['type'], c['g']; i = int(g)
    if ty == 'title': S(hitc(punch, 1, .3), t, -8); S(arp([n_(-12, KB), n_(-5, KB), KB], .06), t, -12)
    elif ty == 'blip': S(note(n_([0, 3, 7, 12][i], KB), .1), t, -12)
    elif ty == 'coin': S(arp([n_(19, KB), n_(24, KB)] if t < J0 else [n_(19, KD), n_(24, KD)], .07, .4, bits=5, rate=16000), t, -6)
    elif ty == 'select': S(arp([KB, n_(3, KB), n_(7, KB)], .06, .15), t, -9)
    elif ty == 'start': S(arp([n_(0, KB), n_(3, KB), n_(7, KB)], .045, .1), t, -11)
    elif ty == 'talk': S(note(n_([7, 10, 7, 12, 5, 7, 3][i % 7], KB), .05, bits=3, rate=8000), t, -14)
    elif ty == 'death': S(hitc(tvoff, 1, .35, 3, 5000), t, -6); S(hitc(punch, .8, .25), t, -5)
    elif ty == 'sad':                                                  # the sad jingle: a falling minor line, shorter on every retry
        seq = [[7, 6, 3, 0, -5], [7, 3, 0, -5], [3, 0, -5], [0, -1, -5]][i]; S(arp([n_(x, KB) for x in seq], [.13, .11, .1, .1][i], .35, bits=4, rate=9000), t, -4)
    elif ty == 'enemy': S(hitc(stamp, .6, .25), t, -8); S(arp([n_(6, KB), KB, n_(6, KB), KB], .07, .08), t, -11)
    elif ty == 'swipe': S(hitc(wf, 2.2, .25, 5, 9000), t, -6)
    elif ty == 'count': S(note(n_(7 + 2 * i, KB), .09), t, -7); S(hitc(click, 1.5, .05, 3, 8000), t, -10)
    elif ty == 'boom': S(hitc(deep, 1, .7, 3, 4000), t, -3)
    elif ty == 'fog': S(hitc(gust, .7, .9, 3, 3000), t, -12)
    elif ty == 'zzz': S(note(n_(-5 - 2 * i, KB), .1, bits=3, rate=6000), t, -10)
    elif ty == 'adin': S(hitc(wf, 1.6, .2, 4, 8000), t, -9); S(arp([n_(12, KB), n_(7, KB)], .06, .1), t + .1, -11)
    elif ty == 'adclick': S(hitc(click, 1, .08, 4, 11025), t, -3); S(hitc(stamp, 1.4, .15, 4, 9000), t, -6)
    elif ty == 'riser':
        pk = np.argmax(np.abs(riser).max(1)) / SR; S(env(crush(riser[:int((pk + .05) * SR)], 5, 9000), pk + .05, a=.3, rel=.05), J0 - pk, -9)
    elif ty == 'join': S(hitc(braam, 1.5, .9, 4, 6000), t, -8); S(arp([n_(x, KD) for x in (0, 4, 7, 12, 16)], .07, .4, bits=5, rate=16000), t + .05, -6)
    elif ty == 'powerword': S(hitc(punch, 1, .3), t, -5); S(arp([n_(12, KD), n_(19, KD)], .06, .3), t, -8)
    elif ty == 'suit': S(arp([n_(x, KD) for x in (0, 7, 12, 19)], .05, .2), t, -8)
    elif ty == 'power':
        b = [0, 2, 4, 5, 7, 9][i]; S(arp([n_(b + x, KD) for x in (0, 4, 7, 12)] if i in (0, 3, 4) else [n_(b + x, KD) for x in (0, 3, 7, 12)] if i in (1, 2, 5) else [], .055, .28, bits=5, rate=16000), t, -4); S(hitc(punch, 1.4, .15), t, -7)
    elif ty == 'defuse': S(arp([n_(7, KD), KD], .08, .15), t, -9); S(hitc(click, 1, .06), t, -9)
    elif ty == 'slash': S(hitc(wf, 2.6, .14, 4, 9000), t, -7); S(hitc(shut, 1.5, .1, 3, 8000), t, -8)
    elif ty == 'flip': S(arp([n_(12, KD), n_(7, KD), n_(12, KD)], .04, .1), t, -9)
    elif ty == 'stun': S(note(n_(12 + [0, 4, 7][i], KD), .08), t, -9); S(hitc(click, 1.2, .05), t, -10)
    elif ty == 'zip': S(hitc(wf, 2 + .3 * g, .18, 4, 9000), t, -8)
    elif ty == 'spin': S(arp([n_(x, KD) for x in (0, 4, 7, 12, 16, 19)], .045, .12), t, -8)
    elif ty == 'ping': S(note(n_(12 + [0, 2, 4, 7][i], KD), .1), t, -9)
    elif ty == 'split': S(note(n_([0, 4, 7, 12][i], KD), .08), t, -8)
    elif ty == 'hudbreak': S(hitc(stamp, 1.2, .25, 3, 7000), t, -6); S(hitc(shut, .8, .2, 3, 6000), t + .04, -8)
    elif ty == 'boss': S(hitc(braam, .9, 1.0, 3, 4000), t, -6); S(hitc(stamp, .5, .4), t, -6); S(arp([n_(6, KD), KD, n_(6, KD), KD, n_(-6, KD)], .08, .2), t + .1, -9)
    elif ty == 'clank': S(hitc(stamp, 1.6, .25, 4, 9000), t, -3); S(hitc(punch, .8, .3), t, -4)
    elif ty == 'bosshit': S(hitc(deep, 1.3, .4, 3, 5000), t, -3); S(hitc(punch, 1, .3), t, -3); S(arp([n_(12 + 4 * i, KD), n_(19 + 4 * i, KD)], .05, .2), t + .04, -7)
    elif ty == 'ko': S(hitc(deep, 1, .9, 3, 4000), t, -1); S(hitc(punch, 1, .3), t, -3); S(arp([n_(x, KD) for x in (0, 4, 7, 12, 16, 19, 24)], .05, .3, bits=5, rate=16000), t + .2, -6)
    elif ty == 'boom2': S(hitc(deep, 1.2 + .2 * i, .5, 3, 4500), t, -5)
    elif ty == 'combo': S(arp([n_(x, KD) for x in (12, 16, 19, 24)], .04, .2), t, -8)
    elif ty == 'clear': S(arp([n_(x, KD) for x in (0, 0, 4, 7, 12, 7, 12)], .1, .5, bits=5, rate=16000), t, -4)
    elif ty == 'unpix': S(arp([n_(x, KD) for x in (0, 4, 7, 12, 16, 19, 24, 28)], .075, .1, bits=3, rate=5000), t, -9)   # crushed run that "resolves"...
    elif ty == 'sharp': S(pitch(raw_ring, KD), t, -7)                                                                # ...into the un-crushed recorded glass ring as the picture goes full-res
    elif ty == 'tally': S(hitc(stamp, 1.5, .15, 4, 9000), t, -6); S(arp([n_([0, 4, 7][i], KD), n_([0, 4, 7][i] + 7, KD)], .06, .2), t + .12, -8)
    elif ty == 'hiscore': S(arp([n_(x, KD) for x in (12, 16, 19, 24, 19, 24)], .06, .3, bits=5, rate=16000), t, -6)
    elif ty == 'letter': S(hitc(stamp, 1.3, .2, 4, 9000), t, -4); S(note(n_([12, 16, 19][i], KD), .2), t, -7)
    elif ty == 'end': S(hitc(deep, 1, .6, 3, 5000), t, -5); S(arp([n_(x, KD) for x in (0, 7, 12)], .05, .5, bits=5, rate=16000), t, -7)
    elif ty == 'pullback': S(env(whh, .9, rel=.4), t, -10); S(env(stamp, .5), t + C['q'] * 2.1, -9)      # the real world: un-crushed recorded sounds
    elif ty == 'url': S(arp([n_(19, KD), n_(24, KD)], .07, .4, bits=5, rate=16000), t, -7)
# ---- music: tense track for level 1 (silenced by every death), win track from "PLAYER 2" ----
meter = pyln.Meter(SR); MD = R + '/production/audio/music/'
pl, fl, _, _ = beats.grid(MD + '8bit-dungeon-boss.mp3', 2, 60, 150, 200); pw, fw, _, _ = beats.grid(MD + 'itty-bitty-8-bit.mp3', 2, 60, 120, 180)
print(f'level track: {60/pl:.2f} BPM (film grid {60/DD:.2f}), first beat {fl:.3f} | win track: {60/pw:.2f} BPM (film grid {60/Q:.2f}), first beat {fw:.3f}')
Ml = load(MD + '8bit-dungeon-boss.mp3'); Mw = load(MD + 'itty-bitty-8-bit.mp3')
lev = Ml[int(max(0, fl - .004) * SR):][:N].copy(); lev = np.pad(lev, ((0, N - len(lev)), (0, 0))); lev *= 10 ** ((-18.5 - meter.integrated_loudness(Ml[:60 * SR])) / 20)
gl = np.zeros(N); k = int(.006 * SR)
def on(t0, t1, v):
    a, b = int(t0 * SR), int(t1 * SR); gl[a:b] = v; gl[a:a + k] = np.linspace(0, v, k); gl[b - k:b] = np.linspace(v, 0, k)
on(0, starts[0], .6)
for a, b in zip(starts, deaths): on(a, b, 1.0)
win = np.zeros((N, 2)); j = int((J0 - .004) * SR); w = Mw[int((fw - .004) * SR):][:N - j].copy(); w *= 10 ** ((-16.5 - meter.integrated_loudness(Mw[:60 * SR])) / 20); win[j:j + len(w)] = w; win[j:j + 96] *= np.linspace(0, 1, 96)[:, None]
pb = next(c['t'] for c in CU if c['type'] == 'pullback'); spk = sosfilt(butter(2, [350, 3200], 'band', fs=SR, output='sos'), win, axis=0) * 1.6      # after the pull-back the game is heard through the cabinet speaker
m = np.clip((np.arange(N) / SR - pb) / .9, 0, 1) * .75; win = win * (1 - m[:, None]) + spk * m[:, None]
mus = lev * gl[:, None] + win; f = int(1.0 * SR); mus[-f:] *= (np.linspace(1, 0, f) ** 1.5)[:, None]
mix = mus + sfx * 10 ** (-4 / 20)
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
print(f'integrated {meter.integrated_loudness(out):.2f} LUFS, true peak {tp(out):.2f} dBTP, music-only {meter.integrated_loudness(mus):.1f} sfx-only {meter.integrated_loudness(sfx):.1f} (pre-master)')
sf.write(SHM + '/mix.wav', out, SR, subtype='PCM_24')
