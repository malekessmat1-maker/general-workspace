#!/usr/bin/env python3
"""v2 sound mix: Funkorama (CC BY) + printer / tear / stamp sounds derived only from the recorded SFX library (trim, layer, pitch, reverse, filter, loop). -> production/audio/mix_v2.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'
C = json.load(open(R + '/production/cues_v2.json')); B = C['B']; D = C['D']; SR = 48000; N = int(round(D * SR))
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
    y = filt(y, hp, lp); k = max(1, int(fade * SR)); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = max(2, int(fin * SR)); y[:k2] *= np.linspace(0, 1, k2)[:, None]; pk = np.abs(y).max(); return y / pk if pk > 0 else y
prn = np.zeros((N + SR, 2)); fx = np.zeros((N + SR, 2))
def put(y, t, g=1.0, pan=0.0, bus=None):
    bus = fx if bus is None else bus; i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(bus) - i]; bus[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); bus[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
rs = np.random.RandomState(4); bt = lambda b: b * B; F30 = 1 / 30
# print head: keyboard_typing slices (pitched up) + a short stamp thunk (the mechanism) + a paper rasp, locked to sixteenths while paper moves
kt = sfx('keyboard_typing'); e = np.abs(kt).max(1); pk, _ = signal.find_peaks(e, height=.25 * e.max(), distance=int(.05 * SR)); starts = [max(0, p - 96) / SR for p in pk][:8] or [0]
ticks = [cut('keyboard_typing', a, .07, r, .03, hp=700) for a in starts for r in (1.45, 1.75, 2.1)]
thunk = [cut('stamp', 2.17 - .006, .06, r, .03, hp=180, lp=3500) for r in (1.6, 1.9, 2.2)]
rasp = [cut('dust_gust', a, .11, 1.7, .05, hp=1500, lp=7000, fin=.01) for a in (.5, .9, 1.3, 1.7)]
h = C['header']; fl = C['flashes']
moving = [(h['start'], h['rule'], 4, 1), (8, 28, 4, 1), (31, C['rule2'], 4, 1), (C['rule2'], C['total1'], 2, 1.5), (C['total1'] + .5, C['total'], 2, 1.9), (C['total'] + 1, C['tip'], 4, 1), (C['gag1a'], C['gag1'], 4, 1.1), (C['gag2a'], C['gag2'], 4, 1.1), (C['sendA'], C['sendB'], 4, .8)]
for a, b, div, wt in moving:
    for k in range(int(round((b - a) * div))):
        q = a + k / div; acc = 1.0 if abs(q - round(q)) < 1e-6 else (.8 if abs(q * 2 - round(q * 2)) < 1e-6 else .6); infl = any(f['a'] <= q < f['b'] for f in fl); g = acc * wt * (.3 if infl else 1)
        put(ticks[rs.randint(len(ticks))], bt(q), .50 * g, rs.uniform(-.2, .2), prn); put(thunk[rs.randint(3)], bt(q), .34 * g * (1.6 if wt > 1.4 else 1), 0, prn); put(rasp[rs.randint(4)], bt(q) + .008, .16 * g, 0, prn)
# paper-feed motor: looped tape_rewind, band-passed, gated by the same intervals
tr = filt(sfx('tape_rewind'), 250, 3800); i0 = int(.25 * SR); seg = tr[i0:i0 + int(.9 * SR)].copy(); xf = int(.1 * SR); seg[:xf] = seg[:xf] * np.linspace(0, 1, xf)[:, None] + seg[-xf:] * np.linspace(1, 0, xf)[:, None]; loop = seg[:-xf]; loop /= np.abs(loop).max()
mot = np.tile(loop, (N // len(loop) + 2, 1))[:N + SR]; gate = np.zeros(N + SR)
for a, b, div, wt in moving[:-1] + [(C['endFeedA'], C['endFeedB'], 0, 1.8)]: gate[int(bt(a) * SR):int(bt(b) * SR)] = .55 * min(wt, 1.8)
for f in fl: gate[int(f['fa'] * F30 * SR):int(f['fb'] * F30 * SR)] *= .3
gate = signal.filtfilt(np.ones(1440) / 1440, [1], gate); prn += mot * gate[:, None] * .30
fast = signal.resample_poly(loop, 2, 3, axis=0); ff = np.tile(fast, (8, 1)); a_, b_ = int(bt(C['endFeedA']) * SR), int(bt(C['endFeedB']) * SR); env = np.sin(np.linspace(0, np.pi, b_ - a_)) ** .5; prn[a_:b_] += ff[:b_ - a_] * env[:, None] * .32
for k in range(28): put(ticks[rs.randint(len(ticks))], bt(C['endFeedA'] + k / 16), .30, rs.uniform(-.3, .3), prn)
# opening: status light clicks, power-up breath
mc = cut('mouse_click', 1.61 - .005, .12, 1.3)
for b in (0.03 / B, 1): put(mc, bt(b), .45, -.3)
put(cut('whoosh_fast', None, .5, 1.3, .2, hp=300), bt(h['start']) - .05, .5)
# flashes: shutter on the cut in, step-specific hits, soft thump on the cut back
sh = cut('camera_shutter', .85 - .005, .16, 1.15); pu = cut('impact_punch', None, .35, 1.1, .2); st = cut('stamp', 2.17 - .008, .30, 1.35, .15); mk = cut('marker_strike_write', None, .12, 1.4, .05, hp=600)
for f in fl:
    t0 = f['fa'] * F30; put(sh, t0, .6); put(pu, f['fb'] * F30, .25); T = lambda n: t0 + n * F30; nm = f['name']
    if nm == 'hook': [put(ticks[k % len(ticks)], T(k), .5) for k in list(range(6, 11)) + list(range(11, 17))]; put(pu, T(17), .5)
    if nm == 'deadair': [put(mc, T(k), .65) for k in (7, 11, 15, 19)]; [put(cut('whoosh_fast', None, .12, 2.0, .05, hp=600), T(k), .3) for k in (7, 11, 15, 19)]
    if nm == 'colour': put(cut('whoosh_fast', None, .5, 1.5, .2, hp=500), T(5), .6)
    if nm == 'captions': [put(mk, T(k), .7) for k in (3, 9, 14, 19)]
    if nm == 'sound': [put(pu, T(k), .6) for k in (3, 9, 14, 19)]
    if nm == 'motion': put(cut('whoosh_heavy', None, .5, 1.5, .2), T(0), .45); put(sh, T(13), .55)
    if nm == 'strategy': [put(mc, T(1.4 * k), .5) for k in range(7)]
    if nm == 'posting': [put(mc, T(4 + 4 * k), .7) for k in range(3)]
    if nm == 'revisions': [put(st, T(5 * k), .7) for k in range(3)]
put(cut('impact_deep', None, 1.1, .9, .6), bt(C['total']), 1.0); put(cut('impact_punch', None, .5, .8, .3), bt(C['total']), .5)
put(cut('glass_ring', None, .5, 1.5, .4, hp=800), bt(C['gag2']), .16)
# cutter clunk, progressive tear (grains of dust_gust getting denser and louder + marker scrape), slap on the board, magnet
put(cut('stamp', 2.17 - .008, .25, .72, .1, lp=2500), bt(C['clunk']), .8); put(cut('impact_punch', None, .2, 1.3, .1), bt(C['clunk']), .35)
ta, tb = bt(C['tearA']), bt(C['tearB'])
for k in range(22): u = (k / 21) ** .8; put(cut('dust_gust', .4 + rs.uniform(0, 1.2), .07 + .05 * u, 2.0 + u * .9, .03, hp=1300, fin=.004), ta + u * (tb - ta) * .93, .35 + .65 * u, rs.uniform(-.5, .5) * (1 - u))
put(cut('marker_strike_write', None, .5, 1.7, .1, hp=900), ta + .05, .5); put(cut('dust_gust', .6, .3, 2.6, .08, hp=1500), tb - .1, .8)
slapT = bt(C['slap']) + .13; put(cut('whoosh_fast', None, .2, 1.4, .08, hp=300), bt(C['slap']), .5); put(cut('impact_punch', None, .5, .95, .3), slapT, .9); put(cut('dust_gust', 1.0, .12, 1.8, .06, hp=900), slapT, .4); put(cut('mouse_click', 1.61 - .005, .12, .7), slapT + .02, .8)
put(cut('marker_strike_write', None, .45, 1.0, .15, hp=300), bt(C['strikeA']), .9)
for tb_ in (C['tick1'], C['tick2']): put(cut('marker_strike_write', None, .2, 1.5, .08, hp=500), bt(tb_), .8)
put(cut('stamp', 2.17 - .008, .9, 1.0, .4), bt(C['stamp']), 1.1); put(cut('impact_punch', None, .6, .8, .4), bt(C['stamp']), .7); put(cut('impact_deep', None, .8, 1.0, .5), bt(C['stamp']), .45); put(cut('liquid_splash', None, .35, 1.5, .2, hp=700), bt(C['stamp']) + .03, .3)
fx = fx[:N]; prn = prn[:N]
mus = load(R + '/assets/music/Funkorama.mp3', C['MUSIC_OFFSET'], D + .1)[:N]; mus = np.pad(mus, ((0, N - len(mus)), (0, 0)))
k = int(.7 * SR); mus[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5; mus[:480] *= np.linspace(0, 1, 480)[:, None]
env = np.ones(N); env[:int(bt(8) * SR)] = 1.6                                                         # lift the sparse intro
a_, b_ = int(bt(C['total1'] + .1) * SR), int(bt(C['total']) * SR); env[a_:b_] = .14                     # the held beat of near-silence before THEIR ATTENTION lands
sm = signal.filtfilt(np.ones(2400) / 2400, [1], env); sm[b_ - 200:] = env[b_ - 200:]; env = sm          # smooth the duck in, snap back on the hit
MG, PG, FG = .40, .62, .42
mix = mus * env[:, None] * MG + prn * PG + fx * FG
meter = pyln.Meter(SR)
def limit(x, ceil=10 ** (-4.4 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); m = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(4): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix_v2.wav', mix, SR, subtype='PCM_24')
lm = meter.integrated_loudness(mus * env[:, None] * MG); a8, b28 = int(bt(8) * SR), int(bt(28) * SR)
print(f'mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | vs music: printer {meter.integrated_loudness(prn * PG) - lm:+.1f} LU, other fx {meter.integrated_loudness(fx * FG) - lm:+.1f} LU, all fx {meter.integrated_loudness(prn * PG + fx * FG) - lm:+.1f} LU | items section printer-vs-music {meter.integrated_loudness((prn * PG)[a8:b28]) - meter.integrated_loudness((mus * MG)[a8:b28]):+.1f} LU')
