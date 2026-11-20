#!/usr/bin/env python3
"""Sound for UNBOXING YOUR NEXT VIDEO, v2. Foley leads and is rebuilt on the new recorded library POWER-FIVE/sfx2 (paper_seal_tear, box_lid_lift, box_lid_set_down, tissue_rustle, glass_on_stone,
card_flip, envelope_open, booklet_pages, box_close), trimmed to the true onsets and placed on the picture events with stereo position; the older library only adds air and small ticks underneath. No synthesis.
Music: a CC0 ambient piano bed kept low, lifted at the flat-lay. -> production/audio/mix.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'; SFX2 = WS + '/POWER-FIVE/sfx2/'
C = json.load(open(R + '/production/cues_v2.json')); D = C['D']; SR = 48000; N = int(round(D * SR)); IT = C['items']
def load(f, ss=0, d=None):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
S = {}
def sfx(n):
    if n not in S: S[n] = load((SFX2 if os.path.exists(SFX2 + n + '.mp3') else SFX) + n + '.mp3')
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
for a, p in ((0.05, 0), (1.3, .3), (2.6, -.2)): air(a, a + 1.2, .13, p, lp=900); tick(a + .0 if a > 1 else .12, .16, p)
# seal tears left to right: the recorded tear in three overlapping pieces that travel across, a few grains for texture, the recorded final rip as it lets go
t0, t1 = C['tear0'], C['tear1']
for k, (a, pan) in enumerate(((.03, -.45), (.28, 0.0), (.52, .4))): put(cut('paper_seal_tear', a, .36, 1.0, .12, hp=250, fin=.02 if k else .004), t0 + k * .21, .85, pan)
grains(t0, t1, 10, -.45, .45, 2200, .28, .03, .07, (1.8, 2.8), .85, .08)
put(cut('paper_seal_tear', 1.1, .34, 1.0, .1, hp=250), t1 - .12, .8, .4)
# lid: the card unsticks, air swells under it (vacuum), the recorded lift thunk on release, slide away, recorded set-down on the stone
l0, l1, l2 = C['lid0'], C['lid1'], C['lid2']; rel = l0 + .82 * (l1 - l0)
put(cut('box_lid_lift', .6, .14, .8, .06, lp=3000), l0 + .02, .3)
air(l0, l1 + .25, .42, 0, lp=700, rate=.5); put(swell(cut('dust_gust', .2, l1 - l0, .8, .05, rev=True, hp=300, lp=2600, fin=.3), 1.6), l0, .38, 0)
put(cut('box_lid_lift', .58, .2, 1.0, .1), rel, .95); put(cut('impact_deep', None, .7, 1.0, .5, lp=140), rel, .35)
air(l1, l2, .26, -.4, lp=1500, hp=300, name='dust_gust', rate=.9)
put(cut('box_lid_set_down', .0, .32, .92, .18), l2 - .05, .9, -.7)
# items: a breath of air on the lift, a soft tick as it stops in front of the lens, its own recorded action, a set-down with the right weight
PAN = dict(card=-.6, slab=.5, vert=.75, hooks=.05, plan=.55, env=-.65)
flip2 = lambda t, g=.6, pan=0, rate=1.0: put(cut('card_flip', 1.44, .22, rate, .1, hp=300), t, g, pan)
def paper_down(t, g, pan, rate=1.25): put(cut('box_lid_set_down', .0, .16, rate, .09, hp=350), t, g, pan)
def glass_down(t, g, pan, a=.02, d=.62, rate=1.0): put(cut('glass_on_stone', a, d, rate, d * .5, hp=120), t, g, pan); put(cut('stamp', 2.17 - .008, .16, .8, .1, lp=500), t, g * .22, pan)
for n, c in IT.items():
    air(c['l0'], c['l1'] + .1, .17, 0, lp=1800, hp=400, name='dust_gust', rate=1.1); tick(c['l1'] - .04, .14, 0, .8)
    air(c['v0'], c['v1'], .14, PAN[n] * .6, lp=1500, hp=300, name='dust_gust', rate=1.1); air(c['r0'], c['r1'], .12, PAN[n] * .5, lp=1500, hp=300, name='dust_gust', rate=1.2)
    (glass_down(c['r1'] - .03, .32, 0, .7, .22, 1.1) if n in ('slab', 'vert') else paper_down(c['r1'] - .03, .3, 0, 1.4))
c = IT['card']; put(cut('card_flip', .04, .5, 1.0, .2, hp=200), c['a0'] + .08, .85, 0); flip2(c['l0'] + .05, .3, 0, 1.2); paper_down(c['v1'] - .03, .42, PAN['card'])
for k, (pan, rate) in enumerate(((-.55, 1.0), (.55, 1.12))): put(cut('tissue_rustle', .9, .54, rate, .2, hp=400, fin=.03), C['tissue0'] + .05 + k * .22, .8, pan)       # tissue parts: one sheet each side
grains(C['tissue0'], C['tissue1'] + .1, 12, 0, 0, 2800, .22, .03, .07, (1.8, 3.0), 1.0, .7)
for k, pan in enumerate((-.45, .45)): put(cut('tissue_rustle', .9, .5, 1.2, .2, hp=400, fin=.03), C['tissueR0'] + k * .15, .55, pan)
c = IT['slab']; put(cut('glass_on_stone', .7, .22, .9, .12, hp=200), c['l0'] + .02, .28, 0); air(c['a0'], c['a1'], .2, 0, lp=1400); glass_down(c['v1'] - .04, .95, PAN['slab'])
c = IT['vert']; put(cut('glass_on_stone', .7, .2, 1.1, .1, hp=250), c['l0'] + .02, .22, 0); glass_down(c['v1'] - .04, .75, PAN['vert'], .7, .28, 1.12)
c = IT['hooks']; put(cut('booklet_pages', 1.64, .3, 1.2, .12, hp=300), c['l0'] + .03, .4, 0)
for k in range(5): flip2(c['a0'] + .05 + k * (c['a1'] - c['a0'] - .1) / 5, .5 + .06 * k, -.4 + .2 * k, 1.25 + .09 * k)                               # the strip fans out, panel by panel
paper_down(c['v1'] - .03, .4, PAN['hooks']); [flip2(c['r0'] - .1 + k * .07, .28, .05, 1.5) for k in range(3)]
c = IT['plan']; put(cut('booklet_pages', .8, .55, 1.0, .2, hp=200), c['a0'] - .04, .9, .1); put(cut('booklet_pages', 1.64, .4, 1.0, .15, hp=200), c['a0'] + .4, .5, -.2); paper_down(c['v1'] - .03, .55, PAN['plan'], 1.05)
put(cut('booklet_pages', 1.64, .3, 1.15, .12, hp=200), c['r0'] - .15, .35, PAN['plan'])
c = IT['env']; put(cut('envelope_open', .0, .64, 1.0, .2, hp=200), c['a0'] - .3, .9, 0)                                                              # the recorded flap: its peak (0.4 s in) lands as the flap swings
put(cut('dust_gust', .5, c['a1'] - c['a0'] - .4, 1.5, .15, hp=900, lp=6000, fin=.1), c['a0'] + .4, .34, 0); tick(c['a1'], .18, 0, 1.2); paper_down(c['v1'] - .03, .42, PAN['env'])
# base print, flat-lay, labels
air(C['base0'], C['base1'] + .2, .22, 0, lp=800); tick(C['base1'] + .25, .22, -.15, .8); tick(C['base1'] + .5, .22, .15, .9)
air(C['flat0'], C['flat1'] + .3, .36, 0, lp=700, rate=.5); put(cut('impact_deep', None, 1.2, .9, .9, lp=140), C['flat1'] - .05, .3)
for i in range(7): tick(C['flat1'] - .05 + i * .07, .12, [-.5, .5, .7, .5, 0, -.6, -.6][i], 1.3)
# back in the box, lid down on a cushion of air (the recorded box close, its thud on the frame the lid seats), label lands
air(C['ret0'], C['lidR0'] + .3, .26, 0, lp=900, rate=.5)
r0, r1 = C['lidR0'], C['lidR1']; air(r0, r0 + .7, .26, -.4, lp=1500, hp=300, name='dust_gust', rate=.9); put(swell(cut('dust_gust', .2, .5, .8, .04, rev=True, hp=250, lp=2200, fin=.2), 1.3), r1 - .52, .36)
put(cut('box_close', 1.0, .75, 1.0, .3, fin=.05), r1 - .58, 1.0); put(cut('impact_deep', None, .9, 1.0, .6, lp=150), r1, .4)
put(cut('card_flip', .04, .3, 1.1, .12, hp=250), C['label0'] + .02, .4, .4); paper_down(C['label1'], .8, .05, 1.1); flip2(C['label1'] + .01, .4, .05, .9)
glass(C['end0'] + .1, .12, 0, 1.0, 1.6); put(cut('impact_deep', None, 1.4, .85, 1.0, lp=130), C['end0'] + .1, .3)
fx = fx[:N]
# music: choose a steady 40 s window of the CC0 piano soundscape (deterministic: lowest level variance among windows above the median level)
MF = R + '/assets/music/bassimat-859546.mp3'; whole = load(MF, 20, 900); m = whole.mean(1); hop = SR; rms = np.sqrt(np.array([np.mean(m[i:i + hop] ** 2) for i in range(0, len(m) - hop, hop)]) + 1e-12)
win = int(D) + 2; cand = [(np.std(20 * np.log10(rms[i:i + win])), i) for i in range(0, len(rms) - win) if np.mean(rms[i:i + win]) >= np.median(rms)]; START = min(cand)[1]
mus = whole[START * SR:START * SR + N].copy(); mus = filt(mus, 60, 9000)
env = np.ones(N) * .8; a, b = int(C['flat0'] * SR), int(C['ret0'] * SR); env[a:b] = 1.25; env[int(C['end0'] * SR):] = 1.1; cs = np.cumsum(np.pad(env, (SR // 2, SR // 2), 'edge')); env = (cs[SR:] - cs[:-SR])[:N] / SR; env = np.pad(env, (0, N - len(env)), 'edge')
k = int(1.2 * SR); env[:k] *= np.linspace(0, 1, k) ** 1.5; k = int(1.0 * SR); env[-k:] *= np.linspace(1, 0, k) ** 1.5
meter = pyln.Meter(SR); mus = mus * env[:, None]; mus *= 10 ** ((-28.0 - meter.integrated_loudness(mus)) / 20)
fxg = 10 ** (-3.5 / 20) / np.abs(fx).max(); mix = mus + fx * fxg
def limit(x, ceil=10 ** (-3.8 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); mm = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(mm, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(5): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix_v2.wav', mix, SR, subtype='PCM_24')
lm, lf = meter.integrated_loudness(mus), meter.integrated_loudness(fx * fxg)
print(f'music window starts at {20 + START} s of the source | mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | pre-normalisation: music {lm:.1f} LUFS, foley {lf:.1f} LUFS (foley {lf - lm:+.1f} LU over music), foley peak over music peak {20*np.log10(np.abs(fx*fxg).max()/np.abs(mus).max()):+.1f} dB')
