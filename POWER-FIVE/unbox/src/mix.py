#!/usr/bin/env python3
"""Sound for UNBOXING YOUR NEXT VIDEO. Foley leads: every sound is cut, layered, pitched, reversed and filtered from the recorded SFX library (no synthesis).
Music: a CC0 ambient piano bed kept low, lifted at the flat-lay. -> production/audio/mix.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'
C = json.load(open(R + '/production/cues.json')); D = C['D']; SR = 48000; N = int(round(D * SR)); IT = C['items']
def load(f, ss=0, d=None):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
S = {}
def sfx(n):
    if n not in S: S[n] = load(SFX + n + '.mp3')
    return S[n]
def onset(x, thr=.2): e = np.abs(x).max(1); return int(np.argmax(e > thr * e.max()))
def filt(y, hp=None, lp=None):
    if hp: y = signal.sosfilt(signal.butter(2, hp, 'hp', fs=SR, output='sos'), y, axis=0)
    if lp: y = signal.sosfilt(signal.butter(2, lp, 'lp', fs=SR, output='sos'), y, axis=0)
    return y
def cut(n, a=None, d=.3, rate=1.0, fade=.02, rev=False, hp=None, lp=None, fin=.002):
    x = sfx(n); a0 = onset(x) - int(.004 * SR) if a is None else int(a * SR); a0 = max(0, a0); y = x[a0:a0 + int(d * SR * rate)].copy()
    if rev: y = y[::-1].copy()
    if rate != 1: m = int(len(y) / rate); y = signal.resample_poly(y, 1000, int(round(1000 * rate)), axis=0)[:m]
    y = filt(y, hp, lp); k = max(1, int(min(fade, d * .9) * SR)); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = max(2, int(fin * SR)); y[:k2] *= np.linspace(0, 1, k2)[:, None]; pk = np.abs(y).max(); return y / pk if pk > 0 else y
fx = np.zeros((N + 2 * SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; p = np.clip(pan, -1, 1); fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, p) * .8); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, p) * .8)
def swell(y, shape=2.0): e = np.linspace(0, 1, len(y)) ** shape; return y * e[:, None]
rs = np.random.RandomState(7)
def grains(t0, t1, n, pan0=0, pan1=0, hp=2200, g=.5, dmin=.03, dmax=.09, rate=(1.4, 2.6), dens=1.0, spread=.25):   # paper / tissue: grains of the dust gust
    for k in range(n):
        u = (k / max(1, n - 1)) ** dens; t = t0 + u * (t1 - t0) + rs.uniform(-.012, .012)
        put(cut('dust_gust', rs.uniform(.3, 1.9), rs.uniform(dmin, dmax), rs.uniform(*rate), .02, hp=hp, fin=.004), t, g * rs.uniform(.5, 1), pan0 + u * (pan1 - pan0) + rs.uniform(-spread, spread))
SH = .85 - .005
def flip(t, g=.6, pan=0, rate=1.3): put(cut('camera_shutter', SH, .09, rate, .04, hp=1400), t, g, pan); put(cut('dust_gust', .8, .12, 2.0, .06, hp=1800, fin=.01), t - .05, g * .5, pan)
def tick(t, g=.3, pan=0, rate=.9): put(cut('mouse_click', 1.61 - .004, .07, rate, .03, hp=500, lp=6000), t, g, pan)
def thud(t, g=.6, pan=0, lp=900, rate=.8): put(cut('stamp', 2.17 - .008, .22, rate, .12, lp=lp), t, g, pan); put(cut('impact_punch', None, .25, .8, .15, lp=300), t, g * .5, pan)
def glass(t, g=.4, pan=0, rate=1.5, d=.5): put(cut('glass_ring', None, d, rate, d * .7, hp=900), t, g, pan)
def pat(t, g=.5, pan=0): put(cut('stamp', 2.17 - .006, .1, 1.5, .06, hp=200, lp=3000), t, g, pan); put(cut('dust_gust', 1.0, .1, 1.8, .06, hp=1200), t, g * .6, pan)
def air(t0, t1, g=.4, pan=0, lp=1200, hp=120, rev=False, name='whoosh_heavy', rate=.6): d = t1 - t0; y = cut(name, .1, d, rate, d * .45, rev=rev, hp=hp, lp=lp, fin=d * .4); put(y, t0, g, pan)
# room: a very low bed so the close sounds sit in a space
rt = filt(sfx('room_tone'), 80, 5000); bed = np.tile(rt, (int(len(fx) / len(rt)) + 2, 1))[:len(fx)]; fx += bed / np.abs(bed).max() * .018
# 0-3.9 macro: felt brushes of air on each move, soft ticks on the cuts
for a, p in ((0.05, .3), (1.3, 0), (2.6, -.2)): air(a, a + 1.2, .16, p, lp=900); tick(a + .0 if a > 1 else .12, .22, p)
grains(.3, 1.1, 5, .3, .1, 3000, .10); grains(2.7, 3.6, 5, -.2, .1, 3000, .10)
# seal tears left to right: grains getting denser + marker scrapes + a last snap
grains(C['tear0'], C['tear1'], 26, -.45, .45, 1700, .85, .04, .11, (1.6, 2.8), .85, .08)
put(cut('marker_strike_write', None, .5, 1.6, .1, hp=1000), C['tear0'] + .03, .5, -.3); put(cut('marker_strike_write', None, .3, 2.0, .1, hp=1400), C['tear0'] + .38, .45, .25)
put(cut('camera_shutter', SH, .05, 1.8, .03, hp=2200), C['tear1'] - .02, .5, .4); put(cut('dust_gust', .6, .22, 2.4, .1, hp=1500), C['tear1'] - .06, .6, .4)
# lid: vacuum lift (air swelling under the lid), release thump, slide away, set down on the stone
l0, l1, l2 = C['lid0'], C['lid1'], C['lid2']
air(l0, l1 + .25, .55, 0, lp=700, rate=.5); put(swell(cut('dust_gust', .2, l1 - l0, .8, .05, rev=True, hp=300, lp=2600, fin=.3), 1.6), l0, .5, 0)
put(cut('impact_deep', None, .7, 1.0, .5, lp=160), l0 + .82 * (l1 - l0), .55); put(cut('stamp', 2.17 - .008, .14, .7, .08, lp=700), l0 + .82 * (l1 - l0), .35)
put(cut('liquid_splash', None, .12, 2.2, .06, hp=2500), l0 + .3 * (l1 - l0), .10)
air(l1, l2, .35, -.4, lp=1500, hp=300, name='dust_gust', rate=.9); grains(l1 + .1, l2 - .1, 8, -.1, -.7, 1200, .22, .08, .16, (1.0, 1.6))
thud(l2 - .03, .65, -.7, 800, .75); pat(l2, .3, -.7)
# items: a breath of paper/air on the lift, a soft tick as it stops in front of the lens, its own action, a set-down with the right weight
PAN = dict(card=-.6, slab=.5, vert=.75, hooks=.05, plan=.55, env=-.65)
for n, c in IT.items():
    grains(c['l0'], c['l0'] + .35, 5, 0, 0, 1500 if n in ('card', 'env', 'plan', 'hooks') else 900, .28, .06, .14, (1.2, 2.0)); air(c['l0'], c['l1'] + .1, .2, 0, lp=1800, hp=400, name='dust_gust', rate=1.1); tick(c['l1'] - .04, .2, 0, .8)
    air(c['v0'], c['v1'], .18, PAN[n] * .6, lp=1500, hp=300, name='dust_gust', rate=1.1)
    grains(c['r0'], c['r0'] + .3, 4, PAN[n], 0, 1400, .2, .06, .12); (thud(c['r1'] - .02, .32, 0, 1200, 1.1) if n in ('slab', 'vert') else pat(c['r1'] - .02, .3, 0))
c = IT['card']; flip(c['a0'] + .12, .7, 0); flip(c['a0'] + .3, .4, .1, 1.6); pat(c['v1'] - .02, .42, PAN['card'])
grains(C['tissue0'], C['tissue1'] + .15, 30, 0, 0, 2600, .6, .03, .09, (1.6, 3.0), 1.0, .7)                 # tissue parts: bright, wide
grains(C['tissueR0'], C['tissueR1'], 16, 0, 0, 2600, .4, .03, .08, (1.6, 3.0), 1.0, .6)
c = IT['slab']; glass(c['l0'] + .1, .22, 0, 1.25, .7); air(c['a0'], c['a1'], .26, 0, lp=1400); glass(c['a0'] + .55, .12, .1, 1.9, .4)
glass(c['v1'] - .03, .42, PAN['slab'], 1.35, .55); thud(c['v1'] - .03, .6, PAN['slab'], 700, .8)                       # glass set-down: short ring + stamp thud
c = IT['vert']; glass(c['l0'] + .1, .16, 0, 1.7, .5); glass(c['v1'] - .03, .34, PAN['vert'], 1.8, .4); thud(c['v1'] - .03, .42, PAN['vert'], 900, 1.0)
c = IT['hooks']
for k in range(5): flip(c['a0'] + .05 + k * (c['a1'] - c['a0'] - .1) / 5, .5 + .06 * k, -.4 + .2 * k, 1.5 + .1 * k)   # the strip fans out, panel by panel
pat(c['v1'] - .02, .4, PAN['hooks']); grains(c['r0'] - .12, c['r0'] + .2, 5, .05, 0, 2000, .3, .03, .06)
c = IT['plan']; put(cut('dust_gust', .7, .4, 1.3, .2, hp=1000, fin=.08), c['a0'], .5, .1); flip(c['a0'] + .38, .45, -.25, 1.0); pat(c['v1'] - .02, .5, PAN['plan'])
c = IT['env']; grains(c['a0'], c['a0'] + .4, 7, 0, 0, 1800, .4, .05, .1); flip(c['a0'] + .36, .35, 0, 1.1)
put(cut('dust_gust', .5, c['a1'] - c['a0'] - .4, 1.5, .15, hp=900, lp=6000, fin=.1), c['a0'] + .4, .5, 0); tick(c['a1'], .25, 0, 1.2); pat(c['v1'] - .02, .42, PAN['env'])   # card slides out: a long paper drag
# base print, flat-lay, labels
air(C['base0'], C['base1'] + .2, .3, 0, lp=800); tick(C['base1'] + .25, .32, -.15, .8); tick(C['base1'] + .5, .32, .15, .9)
air(C['flat0'], C['flat1'] + .3, .5, 0, lp=700, rate=.5); put(cut('impact_deep', None, 1.2, .9, .9, lp=140), C['flat1'] - .05, .4)
for i in range(6): tick(C['flat1'] - .2 + i * .07 + .15, .16, [-.5, .5, .7, .5, 0, -.6][i], 1.3)
# back in the box, lid down on a cushion of air, label lands
air(C['ret0'], C['lidR0'] + .3, .35, 0, lp=900, rate=.5)
r0, r1 = C['lidR0'], C['lidR1']; air(r0, r0 + .7, .35, -.4, lp=1500, hp=300, name='dust_gust', rate=.9); put(swell(cut('dust_gust', .2, .5, .8, .04, rev=True, hp=250, lp=2200, fin=.2), 1.3), r1 - .52, .5)
put(cut('impact_deep', None, .9, 1.0, .6, lp=170), r1 - .02, .7); thud(r1 - .02, .6, 0, 700, .7); put(cut('whoosh_fast', None, .2, 1.2, .1, lp=500), r1 - .1, .25)
grains(C['label0'], C['label1'] - .05, 7, .5, .05, 1500, .35, .05, .1); pat(C['label1'], .75, .05); put(cut('camera_shutter', SH, .06, 1.1, .03, hp=900), C['label1'], .35, .05)
glass(C['end0'] + .1, .16, 0, 1.0, 1.6); put(cut('impact_deep', None, 1.4, .85, 1.0, lp=130), C['end0'] + .1, .35)
fx = fx[:N]
# music: choose a steady 40 s window of the CC0 piano soundscape (deterministic: lowest level variance among windows above the median level)
MF = R + '/assets/music/bassimat-859546.mp3'; whole = load(MF, 20, 900); m = whole.mean(1); hop = SR; rms = np.sqrt(np.array([np.mean(m[i:i + hop] ** 2) for i in range(0, len(m) - hop, hop)]) + 1e-12)
win = int(D) + 2; cand = [(np.std(20 * np.log10(rms[i:i + win])), i) for i in range(0, len(rms) - win) if np.mean(rms[i:i + win]) >= np.median(rms)]; START = min(cand)[1]
mus = whole[START * SR:START * SR + N].copy(); mus = filt(mus, 60, 9000)
env = np.ones(N) * .8; a, b = int(C['flat0'] * SR), int(C['ret0'] * SR); env[a:b] = 1.25; env[int(C['end0'] * SR):] = 1.1; cs = np.cumsum(np.pad(env, (SR // 2, SR // 2), 'edge')); env = (cs[SR:] - cs[:-SR])[:N] / SR; env = np.pad(env, (0, N - len(env)), 'edge')
k = int(1.2 * SR); env[:k] *= np.linspace(0, 1, k) ** 1.5; k = int(1.0 * SR); env[-k:] *= np.linspace(1, 0, k) ** 1.5
meter = pyln.Meter(SR); mus = mus * env[:, None]; mus *= 10 ** ((-25.0 - meter.integrated_loudness(mus)) / 20)
fxg = 10 ** (-3.5 / 20) / np.abs(fx).max(); mix = mus + fx * fxg
def limit(x, ceil=10 ** (-2.6 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); mm = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(mm, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(5): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix.wav', mix, SR, subtype='PCM_24')
lm, lf = meter.integrated_loudness(mus), meter.integrated_loudness(fx * fxg)
print(f'music window starts at {20 + START} s of the source | mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | pre-normalisation: music {lm:.1f} LUFS, foley {lf:.1f} LUFS (foley {lf - lm:+.1f} LU over music), foley peak over music peak {20*np.log10(np.abs(fx*fxg).max()/np.abs(mus).max()):+.1f} dB')
