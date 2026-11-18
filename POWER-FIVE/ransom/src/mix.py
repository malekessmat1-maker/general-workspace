#!/usr/bin/env python3
"""Sound mix: "Spy Glass" (Kevin MacLeod, CC BY 4.0) edited to the picture + paper / tape / scissor / marker / stamp sounds built only from the recorded SFX library (trim, layer, pitch, reverse, filter). -> production/audio/mix.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'
C = json.load(open(R + '/production/cues.json')); B = C['B']; D = C['D']; T = C['T']; SR = 48000; N = int(round(D * SR))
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
    y = filt(y, hp, lp); k = max(1, int(fade * SR)); k = min(k, len(y)); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = min(len(y), max(2, int(fin * SR))); y[:k2] *= np.linspace(0, 1, k2)[:, None]; pk = np.abs(y).max(); return y / pk if pk > 0 else y
fx = np.zeros((N + SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
rs = np.random.RandomState(7); bt = lambda b: b * B
# the kit
paper = [cut('dust_gust', a, .09, r, .05, hp=1400, lp=9000, fin=.001) for a in (.45, .8, 1.15, 1.5, 1.85) for r in (1.6, 2.0, 2.5)]          # a scrap slapping down
thunk = [cut('stamp', 2.17 - .006, .07, r, .04, hp=120, lp=2600) for r in (1.3, 1.6, 1.9, 2.3)]                                                  # the desk under it
slide = [cut('dust_gust', a, .30, r, .15, hp=900, lp=6000, fin=.08) for a in (.5, 1.1) for r in (1.2, 1.5)]                                    # paper sliding in
rip = [cut('tape_rewind', a, .16, r, .05, hp=1800, fin=.004) for a in (.3, .7, 1.1) for r in (1.5, 1.9)]                                       # tape off the roll
snip = [cut('camera_shutter', .85 - .004, .05, r, .02, hp=1500) for r in (1.5, 1.8, 2.1)]                                                      # scissors: two shutter blades, pitched up
mk = sfx('marker_strike_write'); mo = onset(mk) / SR
squeak = [cut('marker_strike_write', mo + a, d, r, .06, hp=500, fin=.01) for a, d, r in ((0, .34, 1.15), (.12, .3, 1.35), (.3, .28, 1.0), (.05, .5, .9))]
shut = cut('camera_shutter', .85 - .005, .2, 1.0, .08); click = cut('mouse_click', 1.61 - .005, .12, .8)
def slap(b, n=1, size=1.0, pan=0.0, stag=1 / 24):
    for k in range(n):
        t = bt(b) + k * stag + (rs.uniform(-.006, .006) if k else 0); g = size * (1.0 if k == 0 else rs.uniform(.45, .8)); p = pan + rs.uniform(-.25, .25)
        put(paper[rs.randint(len(paper))], t, .8 * g, p); put(thunk[rs.randint(len(thunk))], t, .55 * g, p)
def snp(b, g=.5, pan=0): put(snip[rs.randint(3)], bt(b) - .16, g, pan); put(snip[rs.randint(3)], bt(b) - .07, g * .9, pan)
def tp(b, g=.6, pan=0): put(rip[rs.randint(len(rip))], bt(b) - .12, g, pan); slap(b, 1, .5, pan)
def mark(b, i=0, g=.7, pan=0): put(squeak[i], bt(b), g, pan)
def move(b0, b1, g=.4): put(cut('whoosh_fast', None, .45, 1.2, .2, hp=250, lp=5000, fin=.05), bt(b0), g); put(slide[rs.randint(4)], bt(b0) + .05, g * .8)
# room + lamp
rt = sfx('room_tone'); room = np.tile(rt, (int(np.ceil(N / len(rt))) + 1, 1))[:N + SR]; fx += filt(room, 80, 6000) * .05 / max(1e-6, np.abs(room).max())
put(click, bt(T['lamp']), 1.0, -.4); put(cut('stamp', 2.17 - .006, .12, 1.8, .06, hp=300), bt(T['lamp']), .35, -.4); put(cut('glass_ring', None, .5, 2.2, .45, hp=2500), bt(T['lamp']) + .02, .05, -.4)
# Z1
slap(T['we'], 6, 1.1, -.3); slap(T['your'], 4, 1.0, -.4); slap(T['footage'], 8, 1.1, .2)
put(slide[0], bt(T['pol0']) - .17, .7, .5); slap(T['pol0'], 1, 1.3, .5); put(shut, bt(T['pol0']) + .12, .35, .5); tp(T['pol0'] + .5, .5, .3); snp(T['take'], .5, .5); slap(T['take'], 1, .7, .5); slap(T['safe'], 3, 1.1, 0, 1 / 12)
# Z2
move(C['CAM'][1][0], 0); slap(T['demands'], 11, 1.0, -.1)
for k, n in (('d1', 4), ('d2', 6), ('d3', 4), ('d4', 3)): slap(T[k], n, 1.0, -.15, 1 / 12); put(rip[rs.randint(len(rip))], bt(T[k]) - .14, .28, -.3)
slap(T['d4b'], 1, 1.35, .4); put(cut('impact_punch', None, .3, 1.2, .2, lp=3000), bt(T['d4b']), .35, .3)
# Z3
move(C['CAM'][2][0], 0); slap(T['proof'], 12, 1.0)
for a, b_, la, lb, pn in (('s1a', 's1b', 's1la', 's1lb', 0), ('s2a', 's2b', 's2la', 's2lb', 0), ('s3a', 's3b', 's3la', 's3lb', -.2)):
    for k, p in ((a, -.4), (b_, .4)): put(slide[rs.randint(4)], bt(T[k]) - .17, .6, p + pn); slap(T[k], 1, 1.3, p + pn); put(shut, bt(T[k]) + .2, .28, p + pn)
    tp(T[b_] + .5, .55, pn); snp(T[la], .4, -.4); slap(T[la], 1, .6, -.4); snp(T[lb], .4, .4); slap(T[lb], 1, .6, .4)
move(C['CAM'][3][0], 0); move(C['CAM'][4][0], 0)
for k, i in (('cut', 0), ('graded', 1), ('captioned', 2), ('scored', 1)): slap(T[k], 1, 1.1); mark(T[k] + .3, i, .75)
slap(T['tag'], 1, 1.1, .4); put(thunk[0], bt(T['tag']), .5, .4)
# Z4
move(C['CAM'][5][0], 0); slap(T['want'], 10, 1.0); slap(T['ret'], 9, 1.0)
put(slide[1], bt(T['blank']) - .17, .9); slap(T['blank'], 1, 1.7); put(cut('impact_punch', None, .4, .9, .3, lp=2500), bt(T['blank']), .7); put(cut('impact_deep', None, .7, 1.2, .5), bt(T['blank']), .3)
for k in range(4): put(click if k % 2 == 0 else cut('mouse_click', 1.61 - .005, .1, 1.05), bt(T['blank'] + 1 + k * .75), .10 + .02 * k, .6)       # a clock, waiting
slap(T['next'], 13, .75, 0, 1 / 12)
for i, b_ in enumerate(T['cards']): snp(b_, .45, (i % 3 - 1) * .5); slap(b_, 1, 1.0, (i % 3 - 1) * .5)
move(C['CAM'][6][0], 0, .3); slap(T['police'], 5, 1.0, 0, 1 / 12); put(squeak[3], bt(T['strike']), .95); put(squeak[0], bt(T['strike']) + .1, .4, .4)
slap(T['friends'], 3, 1.15, 0, 1 / 12); slap(T['theyll'], 3, 1.15, 0, 1 / 12)
# Z5
move(C['CAM'][7][0], 0); slap(T['leave'], 16, 1.0)
put(slide[0], bt(T['url']) - .17, 1.0); slap(T['url'], 1, 1.9); put(cut('impact_punch', None, .5, .85, .35), bt(T['url']), .9); put(cut('impact_deep', None, .8, 1.1, .5), bt(T['url']), .4); tp(T['url'] + .5, .6, -.6); tp(T['url'] + .75, .6, .6)
slap(T['hours'], 7, 1.0, -.2, 1 / 12); slap(T['unlimited'], 2, 1.25, -.2, 1 / 12); put(slide[2], bt(T['card']) - .17, .6, .5); slap(T['card'], 1, 1.1, .5)
put(cut('stamp', 2.17 - .008, .9, 1.0, .4), bt(T['stamp']), 1.2, .3); put(cut('impact_punch', None, .6, .8, .4), bt(T['stamp']), .7, .3); put(cut('impact_deep', None, .8, 1.0, .5), bt(T['stamp']), .4)
put(slide[3], bt(T['ps']) - .17, .6, -.3); slap(T['ps'], 1, 1.1, -.3); put(rip[0], bt(T['ps']) - .1, .3, -.3)
fx = fx[:N]
# music: the stab intro under the first card, the groove from demand 1, a dead stop for the comic pause, the stab again on the stamp
MF = R + '/assets/music/Spy Glass.mp3'; G0 = 0.012; mus = np.zeros((N, 2))
def seg(film_a, film_b, track_at_a, fin=.02, fout=.05, g=1.0):
    a = int(film_a * SR); n = int((film_b - film_a) * SR); n = min(n, N - a); x = load(MF, max(0, track_at_a), (film_b - film_a) + .2)[:n] * g; n = len(x)
    k = max(1, int(fin * SR)); x[:k] *= np.linspace(0, 1, k)[:, None]; k = max(1, int(fout * SR)); x[-k:] *= np.linspace(1, 0, k)[:, None]; mus[a:a + n] += x
tA = bt(T['we']) - 0.412                                  # the first stab (0.412 s into the track) lands with WE HAVE
seg(tA, bt(11.5), 0.0, .005, .5, 1.25)
seg(bt(11), bt(T['blank']) + .12, G0 + 71 * B, .25, .09)   # groove: film beat 12 = track beat 72 (39.28 s)
seg(bt(T['next']) - .01, bt(T['stamp']) - .06, G0 + (T['next'] + 60) * B - .01, .008, .05)
seg(bt(T['stamp']) - .05, D, 74.722 - .05, .02, .7, 1.2)   # the stab that opens the next section of the track, as the last word
MG, FG = .50, .21
mix = mus * MG + fx * FG
meter = pyln.Meter(SR)
def limit(x, ceil=10 ** (-1.6 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); m = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(5): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix.wav', mix, SR, subtype='PCM_24')
lm = meter.integrated_loudness(mus * MG); a, b = int(bt(12) * SR), int(bt(44) * SR)
print(f'mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | fx vs music {meter.integrated_loudness(fx * FG) - lm:+.1f} LU | groove section fx vs music {meter.integrated_loudness((fx * FG)[a:b]) - meter.integrated_loudness((mus * MG)[a:b]):+.1f} LU')
