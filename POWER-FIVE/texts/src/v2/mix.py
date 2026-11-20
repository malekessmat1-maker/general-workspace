#!/usr/bin/env python3
"""Sound mix for A TEXT FROM YOU, NEXT MONTH v2: the night room, the computer fan, keys, the phone buzzing on wood, touchscreen taps, sends and the laptop lid from the second recorded library
(POWER-FIVE/sfx2), a few layers from the first, and "Lucid" (HoliznaCC0, CC0) with its drop on the photo message. The stock clips are silent, so all room sound is built. -> production/audio/mix2.wav at -14 LUFS."""
import json, os, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R)); S1 = WS + '/POWER-MEANING/production/sfx-gen/'; S2 = WS + '/POWER-FIVE/sfx2/'
C = json.load(open(R + '/production/cues2.json')); D = C['D']; T = C['T']; M = C['M']; SR = 48000; N = int(round(D * SR))
def load(f, ss=0, d=None):
    c = ['ffmpeg', '-v', '0', '-ss', str(ss)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
S = {}
def sfx(n):
    if n not in S: S[n] = load((S2 if os.path.exists(S2 + n + '.mp3') else S1) + n + '.mp3')
    return S[n]
def filt(y, hp=None, lp=None):
    if hp: y = signal.sosfilt(signal.butter(2, hp, 'hp', fs=SR, output='sos'), y, axis=0)
    if lp: y = signal.sosfilt(signal.butter(2, lp, 'lp', fs=SR, output='sos'), y, axis=0)
    return y
def cut(n, a=0, d=.3, rate=1.0, fade=.02, hp=None, lp=None, fin=.003, norm=True):
    x = sfx(n); a0 = int(a * SR); y = x[a0:a0 + int(d * SR * rate)].copy()
    if rate != 1: m = int(len(y) / rate); y = signal.resample_poly(y, 1000, int(round(1000 * rate)), axis=0)[:m]
    y = filt(y, hp, lp); k = min(len(y), max(1, int(fade * SR))); y[-k:] *= np.linspace(1, 0, k)[:, None]; k2 = min(len(y), max(2, int(fin * SR))); y[:k2] *= np.linspace(0, 1, k2)[:, None]; pk = np.abs(y).max(); return y / pk if (pk > 0 and norm) else y
def loop(n, dur, xf=.25, a=0, b=None):
    x = sfx(n); x = x[int(a * SR):int(b * SR) if b else len(x)]; k = int(xf * SR); body = x[k:] .copy(); body[-k:] = body[-k:] * np.linspace(1, 0, k)[:, None] + x[:k] * np.linspace(0, 1, k)[:, None]
    y = np.tile(body, (int(np.ceil(dur * SR / len(body))) + 1, 1))[:int(dur * SR)]; return y / np.abs(y).max()
fx = np.zeros((N + 3 * SR, 2))
def put(y, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i < 0 or i >= N: return
    y = y[:len(fx) - i]; fx[i:i + len(y), 0] += y[:, 0] * g * (1 - max(0, pan)); fx[i:i + len(y), 1] += y[:, 1] * g * (1 + min(0, pan))
rs = np.random.RandomState(4); tt = np.arange(len(fx)) / SR
# the room: night air, the computer fan until the lid shuts, his keys until the phone goes
room = loop('night_room', D + 2, .6); fx[:len(room)] += filt(room, 60, 7000) * .10
fan = loop('computer_fan_night', D + 2, .3); fx[:len(fan)] += filt(fan, 70, 2500) * .11 * np.clip((T['lid'][1] + .2 - tt[:len(fan)]) / .7, 0, 1)[:, None]
keys = loop('keyboard_typing_long', 4.2, .1, .05, 1.75); keys *= (np.clip((np.arange(len(keys)) / SR) / .3, 0, 1) * np.clip((3.9 - np.arange(len(keys)) / SR) / .25, 0, 1))[:, None]; put(keys, 0, .34, -.2)
# the phone
vib = sfx('phone_vibrate_wood')
buzz1 = lambda: cut('phone_vibrate_wood', 0, .46, 1.0, .03); buzz2 = lambda: cut('phone_vibrate_wood', 0, .97, 1.0, .03)
tx = sfx('touchscreen_typing').mean(1); env = np.abs(signal.hilbert(tx)); pk = signal.find_peaks(env, height=.12 * env.max(), distance=int(.07 * SR))[0]
taps = [cut('touchscreen_typing', max(0, p / SR - .006), .06, 1.0, .03) for p in pk]; print('  taps found', len(taps))
send = cut('message_send', .12, .62, 1.0, .25, fin=.05)
P = .25
put(buzz2(), T['buzz'], .85, P)                                              # it buzzes on the desk before he picks it up
for m in M:
    if m['who'] == 'U':
        big = m.get('kind') == 'photo'
        if m['t'] > T['buzz'] + 1: put(filt(buzz2() if big else buzz1(), None, 1400), m['t'], .5 if big else .34, P)   # in the hand now: shorter, duller
    else:
        segs = ([(m['draft']['typ'], len(m['draft']['text'])), (m['draft']['dele'], 9)] if 'draft' in m else []) + [(m['typ'], len(m['text']))]
        for (a, b), n in segs:
            for k in range(n): put(taps[rs.randint(len(taps))], a + (b - a) * (k + rs.uniform(-.25, .25)) / n, rs.uniform(.3, .5), P)
        put(send, m['t'] - .1, .34, P)
put(cut('upload_whoosh', .05, .8, 1.0, .3, lp=6000, fin=.1), T['preview'][0] - .25, .22, -.3); put(cut('upload_whoosh', .05, .8, 1.3, .3, lp=5000, fin=.1), T['preview'][1] - .3, .13, -.2)
put(cut('notification_chime', 0, 1.4, 1.0, .9), T['rename'] + .2, .2, P)
# the laptop
put(cut('whoosh_fast', .0, .5, .8, .25, hp=150, lp=2500, fin=.12), T['lid'][0] - .1, .16, .2)
put(cut('laptop_lid_close', .754 - .02, .7, 1.0, .3), T['lid'][1] - .05, .8, .2); put(cut('stamp', 2.17 - .006, .25, .8, .18, lp=900), T['lid'][1] - .04, .35, .2)
put(cut('power_down', 0, .9, 1.0, .5, lp=1800), T['lid'][1], .12, .2)
put(cut('whoosh_heavy', 0, .9, 1.0, .5, lp=5000, fin=.12), T['card'] - .05, .4); put(cut('impact_deep', 0, .9, 1.0, .6), T['card'] + .62, .3)
put(filt(buzz1(), None, 1400), T['sleep'], .45, -.4)
fx = fx[:N]
# music: the track's last two intro bars as a swell from 3.4 s, its intro from the top at 9.8 s, its drop (12.9 s in) on the photo
MF = R + '/assets/music/Lucid.mp3'; DROP = 12.9; BEAT = 60 / 74.55; tPhoto = [m['t'] for m in M if m.get('kind') == 'photo'][0]; t0 = tPhoto - DROP; tPre = t0 - 8 * BEAT
trk = load(MF); mus = np.zeros((N, 2)); xf = int(.06 * SR)
a = int(tPre * SR); seg = trk[int((DROP - 8 * BEAT) * SR):int(DROP * SR) + xf].copy(); seg[-xf:] *= np.linspace(1, 0, xf)[:, None]; mus[a:a + len(seg)] += seg
a = int(t0 * SR); seg = trk[:N - a].copy(); seg[:xf] *= np.linspace(0, 1, xf)[:, None]; mus[a:a + len(seg)] += seg
t = np.arange(N) / SR; pre = filt(mus, None, 3800) * 1.0; x = np.clip((t - (tPhoto - .05)) / .08, 0, 1)[:, None]; mus = pre * (1 - x) + mus * x
mus *= (np.clip((t - tPre) / 3.5, 0, 1) ** 1.3 * np.clip((D - t) / 1.8, 0, 1))[:, None]
MG, FG = .5, .5
mix = mus * MG + fx * FG
meter = pyln.Meter(SR)
def limit(x, ceil=10 ** (-1.6 / 20)):
    pk = np.abs(x).max(1); w = int(.004 * SR); m = np.array([pk[max(0, i - w):i + w + 1].max() for i in range(0, len(pk), 16)]).repeat(16)[:len(pk)]
    g = np.minimum(1, ceil / np.maximum(m, 1e-9)); g = signal.filtfilt(np.ones(96) / 96, [1], np.minimum.reduce([g, np.roll(g, 48), np.roll(g, -48)])); return x * np.minimum(g, ceil / np.maximum(pk, 1e-9))[:, None]
for _ in range(6): mix = mix * 10 ** ((-14.0 - meter.integrated_loudness(mix)) / 20); mix = limit(mix)
os.makedirs(R + '/production/audio', exist_ok=True); sf.write(R + '/production/audio/mix2.wav', mix, SR, subtype='PCM_24')
i0 = int(tPhoto * SR); i1 = int(8 * SR)
print(f'mix LUFS {meter.integrated_loudness(mix):.2f} peak {20*np.log10(np.abs(mix).max()):.2f} dBFS | first 8 s {meter.integrated_loudness(mix[:i1]):.1f} LUFS, before photo {meter.integrated_loudness(mix[:i0]):.1f} LUFS, after {meter.integrated_loudness(mix[i0:]):.1f} LUFS | fx vs music after photo {meter.integrated_loudness((fx*FG)[i0:]) - meter.integrated_loudness((mus*MG)[i0:]):+.1f} LU')
