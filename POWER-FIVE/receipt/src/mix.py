#!/usr/bin/env python3
"""Sound mix: Funkorama (CC BY) + printer/tear/stamp sounds derived only from the recorded SFX library (trim, layer, pitch, reverse, filter). -> production/audio/mix.wav at -14 LUFS, TP <= -1 dBTP."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'
C = json.load(open(R + '/production/cues.json')); B = C['B']; D = C['D']; SR = 48000; N = int(round(D * SR))
def load(f, ss=0, d=None):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
S = {}
def sfx(n):
    if n not in S: S[n] = load(SFX + n + '.mp3')
    return S[n]
def onset(x, thr=.2): e = np.abs(x).max(1); return int(np.argmax(e > thr * e.max()))
def cut(n, a=None, d=.3, rate=1.0, fade=.02, rev=False, hp=None, lp=None):
    x = sfx(n); a0 = onset(x) - int(.004 * SR) if a is None else int(a * SR); a0 = max(0, a0); y = x[a0:a0 + int(d * SR * rate)].copy()
    if rev: y = y[::-1].copy()
    if rate != 1: m = int(len(y) / rate); y = signal.resample_poly(y, 1000, int(round(1000 * rate)), axis=0)[:m]
    if hp: y = signal.sosfilt(signal.butter(2, hp, 'hp', fs=SR, output='sos'), y, axis=0)
    if lp: y = signal.sosfilt(signal.butter(2, lp, 'lp', fs=SR, output='sos'), y, axis=0)
    k = max(1, int(fade * SR)); y[-k:] *= np.linspace(1, 0, k)[:, None]; y[:48] *= np.linspace(0, 1, 48)[:, None]; pk = np.abs(y).max(); return y / pk if pk > 0 else y
fx = np.zeros((N + SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR));
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
rs = np.random.RandomState(4); bt = lambda b: b * B
# print head: looped, pitched keyboard_typing slices on the sixteenth grid while the paper moves, plus a short feed rasp per step
kt = sfx('keyboard_typing'); e = np.abs(kt).max(1); pk, _ = signal.find_peaks(e, height=.25 * e.max(), distance=int(.05 * SR)); starts = [max(0, p - 96) / SR for p in pk][:8] or [0]
ticks = [cut('keyboard_typing', a, .07, r, .03, hp=900) for a in starts for r in (1.5, 1.8, 2.15)]
rasp = [cut('dust_gust', a, .11, 1.7, .05, hp=1500, lp=7000) for a in (.5, .9, 1.3, 1.7)]
h = C['header']; fl = C['flashes']
moving = [(h['start'], h['rule']), (8, C['rule2']), (C['rule2'] + .5, C['total']), (C['totalHold'], C['small2']), (C['sendA'], C['sendB'])]
for a, b in moving:
    for k in range(int(round((b - a) * 4))):
        q = a + k / 4; acc = 1.0 if abs(q - round(q)) < 1e-6 else (.75 if abs(q * 2 - round(q * 2)) < 1e-6 else .55); inflash = any(f['a'] <= q < f['b'] for f in fl)
        put(ticks[rs.randint(len(ticks))], bt(q), .30 * acc * (.35 if inflash else 1), rs.uniform(-.25, .25)); put(rasp[rs.randint(4)], bt(q) + .01, .10 * (.3 if inflash else 1))
# intro: status light clicks, first feed
mc = cut('mouse_click', 1.61 - .005, .12, 1.3)
for b in (0.02 / B, 1, 2): put(mc, bt(b), .35, -.4)
put(cut('whoosh_fast', None, .5, 1.3, .2, hp=300), bt(.5), .35)
# flashes: shutter on the cut in, step-specific hits inside, soft thump on the cut back to paper
sh = cut('camera_shutter', .85 - .005, .16, 1.15); pu = cut('impact_punch', None, .35, 1.1, .2); st = cut('stamp', 2.17 - .008, .30, 1.35, .15); mk = cut('marker_strike_write', None, .12, 1.4, .05, hp=600)
for f in fl:
    t0 = f['fa'] / 30; put(sh, t0, .55); put(pu, f['fb'] / 30, .22); F = lambda n: t0 + n / 30
    if f['name'] == 'deadair': [put(mc, F(3 * k), .5) for k in range(1, 6)]
    if f['name'] == 'hook': [put(ticks[k % len(ticks)], F(k), .45) for k in range(0, 15)]; put(pu, F(14), .4)
    if f['name'] == 'colour': put(cut('whoosh_fast', None, .5, 1.6, .2, hp=500), F(1), .5)
    if f['name'] == 'captions': [put(mk, F(k), .6) for k in (0, 5, 8, 11)]
    if f['name'] == 'sound': [put(pu, F(k), .5) for k in (2, 6, 10, 14)]
    if f['name'] == 'motion': put(cut('whoosh_heavy', None, .5, 1.5, .2), F(0), .4); put(sh, F(9), .5)
    if f['name'] == 'strategy': [put(mc, F(1.5 * k), .45) for k in range(7)]
    if f['name'] == 'posting': [put(mc, F(2 + 3 * k), .6) for k in range(3)]
    if f['name'] == 'revisions': [put(st, F(4 * k), .6) for k in range(3)]
put(cut('impact_deep', None, .9, 1.0, .5), bt(C['total']), .55)
# end card feed, tear, lift, marker strike, stamp
put(cut('whoosh_heavy', None, 1.1, .9, .5, hp=200), bt(C['endFeedA']), .45)
for k in range(16): put(ticks[rs.randint(len(ticks))], bt(C['endFeedA'] + k / 8), .2)
put(cut('dust_gust', .6, .42, 2.2, .1, hp=1200), bt(C['tear']), .9); put(cut('marker_strike_write', None, .4, 1.9, .1, hp=900), bt(C['tear']) + .02, .6); put(cut('dust_gust', 1.2, .25, 2.6, .1, hp=2000, rev=True), bt(C['tear']) - .2, .4)
put(cut('whoosh_fast', None, .6, 1.0, .3), bt(C['tear'] + .5), .5)
put(cut('marker_strike_write', None, .45, 1.0, .15, hp=300), bt(C['strikeA']), .8)
put(cut('stamp', 2.17 - .008, .9, 1.0, .4), bt(C['stamp']), 1.0); put(cut('impact_punch', None, .6, .8, .4), bt(C['stamp']), .55)
fx = fx[:N]
mus = load(R + '/assets/music/Funkorama.mp3', C['MUSIC_OFFSET'], D + .1)[:N]; mus = np.pad(mus, ((0, N - len(mus)), (0, 0)))
k = int(.6 * SR); mus[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5; mus[:480] *= np.linspace(0, 1, 480)[:, None]
env = np.ones(N); i0 = int(bt(8) * SR); env[:i0] = 1.6                      # lift the sparse intro a little so the opening is not silent under the printer
mix = mus * env[:, None] * .5 + fx * .5
meter = pyln.Meter(SR)
def limit(x, ceil=10 ** (-3.4 / 20)):                                         # look-ahead peak limiter
    pk = np.abs(x).max(1); w = int(.004 * SR); m = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(4): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix.wav', mix, SR, subtype='PCM_24')
fl_ = meter.integrated_loudness(fx * .5) - meter.integrated_loudness(mus * .5)
print(f'mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS; sfx-vs-music {fl_:+.1f} LU; ticks {len(ticks)} slices')
