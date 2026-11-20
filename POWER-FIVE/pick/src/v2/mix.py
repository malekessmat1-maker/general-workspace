#!/usr/bin/env python3
"""Sound mix for PICK ONE v2 (game-show ticks, ding, audience from POWER-FIVE/sfx2 on top of the v1 kit): "Slam Funk" (John Bartmann, CC BY 4.0) cut to the picture + timer ticks, lock-in hits, reveal stings, stamps built only from the recorded SFX library
(trim, layer, pitch, reverse, filter). -> production/audio/mix.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'; SFX2 = WS + '/POWER-FIVE/sfx2/'
C = json.load(open(R + '/production/cues2.json')); B = C['B']; D = C['D']; T = C['T']; RD = C['ROUNDS']; SR = 48000; N = int(round(D * SR))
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
    y = filt(y, hp, lp); k = max(1, int(fade * SR)); k = min(k, len(y)); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = min(len(y), max(2, int(fin * SR))); y[:k2] *= np.linspace(0, 1, k2)[:, None]; pk = np.abs(y).max(); return y / pk if pk > 0 else y
fx = np.zeros((N + 2 * SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
bt = lambda b: b * B
# the kit
tick = lambda r: cut('mouse_click', 1.61 - .004, .09, r, .04, hp=400)
thud = lambda r=1.0: cut('stamp', 2.17 - .006, .35, r, .2, lp=2400)
shut = cut('camera_shutter', .85 - .005, .2, 1.0, .08)
def chord(base=1.0, d=1.3, notes=(1.0, 1.26, 1.5, 2.0)):          # a glass ring pitched to a major chord: the reveal sting
    y = None
    for k, r in enumerate(notes):
        c = cut('glass_ring', None, d, base * r, d * .7, hp=300) * (1.0 if k == 0 else .75); c = np.pad(c, ((int(k * .028 * SR), 0), (0, 0)))
        if y is None: y = c
        else: n = max(len(y), len(c)); y = np.pad(y, ((0, n - len(y)), (0, 0))) + np.pad(c, ((0, n - len(c)), (0, 0)))
    return y / np.abs(y).max()
wh = lambda r=1.0, d=.45: cut('whoosh_fast', None, d, r, .2, hp=200, lp=6000, fin=.04)
whH = cut('whoosh_heavy', None, 1.1, 1.0, .5, fin=.1)
punch = lambda r=1.0, lp=3500: cut('impact_punch', None, .45, r, .3, lp=lp)
deep = cut('impact_deep', None, .9, 1.0, .6)
rise = cut('riser_short', None, .8, 1.0, .03, fin=.2)
gtick = lambda r=1.0: cut('gameshow_tick', 0.0, .16, r, .08, hp=300)                      # one tick of the game-show clock
ding = lambda r=1.0: cut('gameshow_ding', 0.0, 1.5, r, 1.0)
ooh = cut('audience_ooh', 0.0, 1.7, 1.0, .8, fin=.05); clap = cut('audience_applause', 0.0, 5.6, 1.0, 2.2, fin=.08)
tapk = cut('touchscreen_typing', .49, .06, 1.0, .03); swipe = cut('upload_whoosh', .1, .5, 1.5, .25, hp=500, fin=.05)
cityb = sfx('city_evening'); cafe = sfx('cafe_chatter')
# title
for k in range(4): put(swipe, .12 + k * .95, .16, .1); put(tapk, .1 + k * .95, .3, .1)
put(punch(.9), bt(0) + .02, .9); put(deep, bt(0) + .02, .5); put(wh(1.3), bt(T['sub']) - .1, .35); put(tick(1.3), bt(T['sub']), .5); put(thud(1.4), bt(T['sub']), .3); put(tick(1.5), bt(T['rules']), .35)
for r in RD:
    k = r['n'] - 1; pa = -.45 if r['edit'] == 'A' else .45
    put(wh(1.1 + .1 * k), bt(r['a']) - .12, .5); put(thud(1.3), bt(r['a']) + .05, .35)
    put(wh(1.6, .25), bt(r['react'][0]) - .08, .3); put(cut('camera_shutter', .85 - .005, .12, 1.0, .05), bt(r['react'][0]), .35); put(ding(1.5), bt(r['react'][0]) + .02, .3)       # a real viewer
    if r['hover']: put(swipe, bt(r['hover'][0]) - .05, .22, .1); put(tapk, bt(r['hover'][0]) + .1, .4, .1); put(tapk, bt(r['hover'][0]) + .3, .3, .1)
    for j, cb in enumerate(r['c']):
        put(gtick(1.0 + .08 * j), bt(cb), 1.0); put(tick(1.0 + .12 * j), bt(cb), .5); put(thud(2.2), bt(cb), .22)   # 3, 2, 1
        put(gtick(1.35), bt(cb + 1), .45 + .06 * j)                                              # the half-second in between
    put(gtick(1.6), bt(r['zero'] - .5), .5)
    put(punch(1.0), bt(r['zero']), 1.0); put(thud(.75), bt(r['zero']), .8); put(shut, bt(r['zero']), .5)     # lock in: a soft, low hit, no buzzer
    hb = sfx('heartbeat'); o = onset(hb) / SR; put(cut('heartbeat', o - .01, min(.5, (r['rev'] - r['zero']) * B - .04), 1.0, .1, lp=1800), bt(r['zero']) + .1, .9)
    put(wh(1.5, .3), bt(r['rev']) - .16, .5, pa); put(chord(1.0 * 2 ** (2 * k / 12)), bt(r['rev']), .45, pa * .6); put(ding(1.0 * 2 ** (2 * k / 12)), bt(r['rev']), .9, pa * .5); put(ooh, bt(r['rev']) + .05, .42 + .06 * k); put(punch(1.3, 5000), bt(r['rev']), .5, pa)
    put(cut('tv_off', None, .35, 1.0, .2, lp=3000), bt(r['raw']), .3, -pa)
    put(cut('stamp', 2.17 - .008, .7, 1.0, .35), bt(r['stamp']), 1.1, pa); put(punch(.85), bt(r['stamp']), .5, pa)
    put(cut('camera_shutter', .85 - .005, .08, 1.7, .03, hp=800), bt(r['stamp']) + .14, .5, .7); put(tick(1.6), bt(r['stamp']) + .2, .5, .7)   # tally flip
# the turn
put(whH, bt(T['pull']) - .1, .7); put(cut('whoosh_heavy', None, .8, .8, .4, rev=True, lp=3000), bt(T['pull']) + .1, .3)
for j, lb in enumerate(T['lines']): put(punch(.8, 2200), bt(lb), .55); put(thud(1.1), bt(lb), .4); put(wh(1.4, .25), bt(lb) - .1, .22)
put(chord(1.0, 1.0, (1.0, 1.5)), bt(T['lines'][3]), .3)
# the offer
put(wh(1.0), bt(T['offer']) - .08, .5); put(thud(1.2), bt(T['offer']) + .25, .4)
put(cut('whoosh_fast', None, .4, .8, .1, rev=True, hp=200, lp=5000), bt(T['drop']) + .05, .5); put(thud(.7), bt(T['drop']) + .42, .7); put(cut('tv_off', None, .3, 1.2, .15), bt(T['drop']) + .44, .3)
put(rise, bt(T['back']) - .8, .35); put(chord(1.26, 1.4), bt(T['back']), .8); put(punch(1.2, 5000), bt(T['back']), .6); put(wh(1.2), bt(T['back']), .4)
put(cut('stamp', 2.17 - .008, .7, 1.0, .35), bt(T['back'] + 1.5), .9, -.3)
put(punch(.9), bt(T['promise']), .5); put(tick(1.2), bt(T['promise']), .5); put(tick(1.5), bt(T['promise']) + .35 * B, .4)
# end card
put(wh(.9), bt(T['card']) - .15, .5); put(punch(.85), bt(T['card']), .9); put(deep, bt(T['card']), .5); put(clap, bt(T['card']) + .1, .55)
put(wh(1.3, .3), bt(T['url']) - .1, .35); put(thud(1.0), bt(T['url']) + .08, .6); put(tick(1.4), bt(T['btn']), .35)
put(ding(2.0), bt(T['press']) + .02, .6); put(tick(.9), bt(T['press']), 1.0); put(punch(1.0), bt(T['press']) + .01, .9); put(deep, bt(T['press']) + .01, .5); put(chord(1.5, 1.8), bt(T['press']) + .03, .9); put(tick(1.1), bt(T['press']) + .12, .6)
amb = np.tile(cityb, (6, 1)); n0 = int(bt(T['pull']) * SR); L = int((bt(T['offer']) - bt(T['pull'])) * SR); a = amb[:L] / np.abs(amb).max(); a *= (np.clip(np.arange(L) / (SR * .4), 0, 1) * np.clip((L - np.arange(L)) / (SR * .4), 0, 1))[:, None]; fx[n0:n0 + L] += a * .10
rt = sfx('room_tone'); room = np.tile(rt, (int(np.ceil(len(fx) / len(rt))) + 1, 1))[:len(fx)]; fx += filt(room, 80, 6000) * .012 / max(1e-6, np.abs(room).max())
fx = fx[:N]
# music: film beat b = track beat b until the splice, then track beat b + 32, so the track's own final hit (beat 101) lands on the button press (beat 69)
MF = R + '/assets/music/Slam_Funk.mp3'; TP = 0.28; trk = load(MF); mus = np.zeros((N, 2)); OFF = 101 - T['press']
def chroma(a, b):
    x = trk[int(a * SR):int(b * SR)].mean(1); f = np.abs(np.fft.rfft(x * np.hanning(len(x)))); fr = np.fft.rfftfreq(len(x), 1 / SR); m = (fr > 60) & (fr < 4000); pc = np.round(12 * np.log2(fr[m] / 440)).astype(int) % 12
    c = np.bincount(pc, f[m] ** 2, 12); return c / np.linalg.norm(c)
best = None
for s in (40, 44, 48, 52, 56, 60, 64):
    sim = sum(float(chroma(TP + (s - 4 + j) * B, TP + (s - 3 + j) * B) @ chroma(TP + (s - 4 + j + OFF) * B, TP + (s - 3 + j + OFF) * B)) for j in range(4)) / 4
    print(f'  splice candidate beat {s}: bar-before similarity {sim:.3f}')
    if best is None or sim > best[0]: best = (sim, s)
SP = best[1]; xf = int(.03 * SR); a = int((bt(SP) - .04) * SR)
n1 = a + xf; mus[:n1] = trk[int(TP * SR):int(TP * SR) + n1]; mus[a:n1] *= np.linspace(1, 0, xf)[:, None]
src = int((TP + OFF * B) * SR) + a; seg = trk[src:src + (N - a)].copy(); seg[:xf] *= np.linspace(0, 1, xf)[:, None]; mus[a:a + len(seg)] += seg
# dynamics: music ducks under the lock-in suspense and under the turn's lines, opens on each reveal
env = np.ones(N); tt = np.arange(N) / SR
def duck(t0, t1, g, a=.03, r=.06): 
    global env; e = 1 - (1 - g) * np.clip((tt - t0) / a, 0, 1) * np.clip((t1 - tt) / r, 0, 1); env = np.minimum(env, e)
for r in RD: duck(bt(r['zero']) + .02, bt(r['rev']) - .02, .22)
duck(bt(T['pull']) + .2, bt(T['offer']) - .1, .62, .5, .3)
mus *= env[:, None]; k = int(1.2 * SR); mus[-k:] *= np.linspace(1, 0, k)[:, None] ** .7
MG, FG = .5, .30
mix = mus * MG + fx * FG
meter = pyln.Meter(SR)
def limit(x, ceil=10 ** (-1.6 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); m = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(5): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix2.wav', mix, SR, subtype='PCM_24')
print(f'splice at film beat {SP} ({bt(SP):.2f} s) | mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | fx vs music {meter.integrated_loudness(fx * FG) - meter.integrated_loudness(mus * MG):+.1f} LU')
