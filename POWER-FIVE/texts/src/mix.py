#!/usr/bin/env python3
"""Sound mix for A TEXT FROM YOU, NEXT MONTH: "Lucid ( Lofi , Dreamy , Chill )" (HoliznaCC0, CC0) placed so its drop lands on the photo message + phone buzzes, key taps, send swishes, the laptop lid,
built only from the recorded SFX library (trim, layer, pitch, reverse, filter). -> production/audio/mix.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); WS = os.path.dirname(os.path.dirname(R)); SFX = WS + '/POWER-MEANING/production/sfx-gen/'
C = json.load(open(R + '/production/cues.json')); D = C['D']; T = C['T']; M = C['M']; SR = 48000; N = int(round(D * SR))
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
fx = np.zeros((N + 3 * SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
rs = np.random.RandomState(4)
# the kit
th = cut('stamp', 2.17 - .004, .05, .62, .03, lp=420)                       # one low knock of the phone body on the desk
def buzz(n=7, hz=21):                                                        # a vibration: the knock repeated at motor rate, dying away
    y = np.zeros((int((n / hz + .2) * SR), 2))
    for k in range(n): i = int(k / hz * SR); y[i:i + len(th)] += th * (1 - .08 * k) * (1 + .15 * rs.randn())
    return y
tap = [cut('mouse_click', 1.61 - .003, .035, r, .02, hp=900, lp=7000) for r in (1.9, 2.1, 2.3, 2.6)]
ping = lambda r=2.0, d=.5: cut('glass_ring', None, d, r, d * .8, hp=600)
swish = cut('whoosh_fast', None, .2, 1.9, .12, hp=600, lp=9000, fin=.03)
P = .32
put(buzz(9), T['wake'], 1.0, P)
for m in M:
    if m['who'] == 'U':
        big = m.get('kind') == 'photo'; put(buzz(9 if big else 6), m['t'], 1.0 if (big or m['t'] < 1) else .7, P); put(ping(2.4 if not big else 1.6, .35 if not big else .9), m['t'] + .01, .10 if not big else .22, P)
    else:
        segs = ([(m['draft']['typ'], len(m['draft']['text'])), (m['draft']['dele'], 9)] if 'draft' in m else []) + [(m['typ'], len(m['text']))]
        for (a, b), n in segs:
            for k in range(n): put(tap[rs.randint(4)], a + (b - a) * (k + rs.uniform(-.25, .25)) / n, rs.uniform(.25, .42), P)
        put(swish, m['t'] - .05, .30, P); put(tap[0], m['t'], .5, P)
# the photo opens beside the phone, and closes
put(cut('whoosh_fast', None, .4, 1.1, .2, hp=250, lp=6000, fin=.05), T['preview'][0] - .05, .4, -.2); put(cut('whoosh_fast', None, .3, 1.4, .15, hp=300, lp=6000, fin=.05, rev=True), T['preview'][1] - .1, .25, 0)
put(ping(1.5, 1.2), T['rename'] + .2, .3, P); put(ping(2.25, 1.0), T['rename'] + .26, .2, P); put(tap[1], T['rename'] + .2, .5, P)
# the laptop: a fan the whole time, then the lid
amb = sfx('room_tone'); room = np.tile(amb, (int(np.ceil(len(fx) / len(amb))) + 1, 1))[:len(fx)]; tt = np.arange(len(fx)) / SR
fan = filt(room, 90, 900); fan /= np.abs(fan).max(); fx += fan * .16 * np.clip((T['lid'][1] + .15 - tt) / .5, 0, 1)[:, None] + filt(room, 80, 5000) / np.abs(room).max() * .02
put(cut('whoosh_fast', None, .5, .8, .25, hp=150, lp=3000, fin=.1), T['lid'][0], .4, -.5); put(cut('stamp', 2.17 - .006, .3, .8, .2, lp=1800), T['lid'][1] - .04, .9, -.5); put(cut('camera_shutter', .85 - .004, .06, 1.2, .03), T['lid'][1] - .04, .3, -.5); put(cut('power_down', None, .9, 1.0, .5, lp=2500), T['lid'][1] - .05, .22, -.5)
put(cut('whoosh_heavy', None, .9, 1.0, .5, lp=5000, fin=.1), T['card'] - .05, .5); put(cut('impact_deep', None, .9, 1.0, .6), T['card'] + .6, .35)
put(buzz(6), T['sleep'], .7, -.4); put(ping(2.4, .35), T['sleep'], .1, -.4)
fx = fx[:N]
# music: nothing until "you're on export attempt 4"; the track's quiet opening under the story; its drop (12.9 s into the track) on the photo; full from there
MF = R + '/assets/music/Lucid.mp3'; DROP = 12.9; tPhoto = [m['t'] for m in M if m.get('kind') == 'photo'][0]; off = DROP - tPhoto
trk = load(MF); mus = np.zeros((N, 2)); a = int(T['musicIn'] * SR); src = int((T['musicIn'] + off) * SR); seg = trk[src:src + N - a]; mus[a:a + len(seg)] = seg
t = np.arange(N) / SR; pre = filt(mus, None, 3000) * .8; x = np.clip((t - (tPhoto - .05)) / .08, 0, 1)[:, None]; mus = pre * (1 - x) + mus * x
mus *= (np.clip((t - T['musicIn']) / 3.0, 0, 1) ** 1.5 * np.clip((D - t) / 1.6, 0, 1))[:, None]
MG, FG = .5, .62
mix = mus * MG + fx * FG
meter = pyln.Meter(SR)
def limit(x, ceil=10 ** (-1.6 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); m = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(6): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix.wav', mix, SR, subtype='PCM_24')
i0 = int(tPhoto * SR); sc = np.abs(mix).max() and 1
print(f'mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | before photo {meter.integrated_loudness(mix[:i0]):.1f} LUFS, after {meter.integrated_loudness(mix[i0:]):.1f} LUFS | fx vs music after photo {meter.integrated_loudness((fx*FG)[i0:]) - meter.integrated_loudness((mus*MG)[i0:]):+.1f} LU')
