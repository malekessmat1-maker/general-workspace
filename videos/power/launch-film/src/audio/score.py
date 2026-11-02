# POWER — original score + sound design (synthesised; no samples, no third-party audio). Writes stems + preview mix.
import numpy as np, json, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 160.0; N = int(SR * DUR); rng = np.random.default_rng(11)
tt = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.standard_normal(int(d * SR))
F = lambda x, k, f, o=2: sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
lp = lambda x, f: F(x, 'low', f); hp = lambda x, f: F(x, 'high', f); bp = lambda x, a, b: F(x, 'band', [a, b])
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
class Bus:
    def __init__(s): s.L = np.zeros(N); s.R = np.zeros(N)
    def add(s, t0, x, g=1., pan=0.):
        i = int(t0 * SR)
        if i >= N or i < 0: return
        x = x[:N - i] * g; s.L[i:i + len(x)] += x * np.sqrt(.5 * (1 - pan)) * 1.414; s.R[i:i + len(x)] += x * np.sqrt(.5 * (1 + pan)) * 1.414
music, sfx, amb = Bus(), Bus(), Bus()
env = lambda d, a=.01, r=.3: np.minimum(1, tt(d) / a) * np.clip((d - tt(d)) / r, 0, 1)
def piano(m, d=5., v=1.):
    x = tt(d); f = mtof(m); s = sum((.8 / k ** 1.3) * np.sin(2 * np.pi * f * k * np.sqrt(1 + .0003 * k * k) * x) * np.exp(-x * (.6 + k * .28)) for k in range(1, 9))
    return s * np.minimum(1, x / .004) * v
def strings(ms, d, att=1.5, rel=2., cut=1800):
    x = tt(d); s = sum(2 * ((mtof(m) * (1 + dt) * x) % 1) - 1 for m in ms for dt in (-.006, -.002, .003, .007)) / (4 * len(ms))
    vib = 1 + .003 * np.sin(2 * np.pi * 5 * x); return lp(s * vib * np.minimum(1, x / att) * np.clip((d - x) / rel, 0, 1), cut)
def drone(m, d, cut=300): x = tt(d); return lp(sum(np.sin(2 * np.pi * mtof(m) * k * x) / k for k in (1, 2, 3)) * env(d, 2, 3), cut)
def sub_hit(d=3., f0=70, f1=28): x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 4); return np.tanh(1.4 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.3)) + .4 * lp(noise(d), 600) * np.exp(-x * 6)
def kick(d=.5): x = tt(d); f = 45 + 110 * np.exp(-x * 25); return np.tanh(1.6 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 6))
def snare(d=.35): x = tt(d); return bp(noise(d), 800, 7000) * np.exp(-x * 14) * .8 + .4 * np.sin(2 * np.pi * 190 * x) * np.exp(-x * 25)
def hat(d=.08): x = tt(d); return bp(noise(d), 5000, 10000) * np.exp(-x * 50)
def tom(d=.6, f=90): x = tt(d); ff = f * (1 + .5 * np.exp(-x * 20)); return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-x * 7)
def whoosh(d, f0=300, f1=6000):
    n = noise(d); o = np.zeros_like(n); K = 24
    for k in range(K): a, b = int(k * len(n) / K), int((k + 1) * len(n) / K); fc = f0 * (f1 / f0) ** (k / (K - 1)); o[a:b] = bp(n[a:b], max(40, fc * .6), min(fc * 1.6, 20000))
    return o * np.sin(np.pi * tt(d) / d) ** 2
def click(d=.012, f=2500): x = tt(d); return hp(noise(d), f) * np.exp(-x * 500)
def heartbeat(): x = tt(.9); b = lambda o, a: a * np.sin(2 * np.pi * (48 + 30 * np.exp(-np.clip(x - o, 0, None) * 30)) * x) * np.exp(-np.clip(x - o, 0, None) * 14) * (x >= o); return lp(b(0, 1) + b(.28, .7), 200)
def ball_bounce(d=.35): x = tt(d); return (np.sin(2 * np.pi * (210 + 120 * np.exp(-x * 60)) * x) * np.exp(-x * 30) + .5 * bp(noise(d), 600, 3000) * np.exp(-x * 80)) * .9
def racket_hit(d=.5): x = tt(d); return (bp(noise(d), 900, 5000) * np.exp(-x * 45) * 1.3 + .6 * np.sin(2 * np.pi * 520 * x) * np.exp(-x * 35) + .5 * np.sin(2 * np.pi * 1380 * x) * np.exp(-x * 50))
def clay_step(d=.18): x = tt(d); return bp(noise(d), 700, 5000) * np.exp(-x * 25) * (1 + .5 * (rng.random(len(x)) < .02))
# ---------- ACT 1: projector, rumble, mystery ----------
amb.add(0, drone(26, 20.5, 180), .55)
x = tt(19.3); motor = (lp(noise(19.3), 400) * .3 + .25 * np.sin(2 * np.pi * 48 * x)) * np.minimum(1, x / 1.2)
sfx.add(.6, motor * np.clip((19.3 - x) / .8, 0, 1), .35)
for k in range(int(18.6 * 24)):  # the shutter: 24 clicks a second
    t0 = .9 + k / 24 * (1 if .9 + k / 24 < 19.0 else 1); sfx.add(t0, click(.01, 3000) * (.5 + .5 * rng.random()), .18 * min(1, k / 20), pan=.2)
x = tt(1.2); f = 48 * np.exp(-x * 2.5); sfx.add(19.0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.5) * .4 + lp(noise(1.2), 300) * np.exp(-x * 3) * .3, .5)  # motor winds down
sfx.add(2.4, np.sin(2 * np.pi * 1000 * tt(1 / 24)) * .5, .5)        # the "2-pop"
for t0, m in [(8.3, 62), (12.5, 65), (16.0, 57)]: music.add(t0, piano(m, 4, .45), .35, pan=-.2)
music.add(4.0, strings([38, 45, 50], 16, 4, 3, 700), .25)
# ---------- ACT 2: reflective piano, warm ----------
mel = [(21.0, 62), (22.4, 65), (23.6, 69), (25.6, 67), (27.0, 65), (29.6, 62), (31.4, 64), (32.8, 65), (34.6, 69), (36.0, 72), (37.4, 70), (39.4, 69)]
for t0, m in mel: music.add(t0, piano(m, 5, .7) + piano(m - 12, 5, .25), .5, pan=.1)
for t0, ch in [(20.4, [50, 57, 62, 65]), (25.6, [46, 53, 58, 62]), (30.8, [41, 48, 53, 57]), (36.0, [48, 55, 60, 64])]: music.add(t0, strings(ch, 5.6, 1.6, 1.6, 1500), .3)
amb.add(20.4, lp(noise(19.4), 2500) * .05 * (rng.random(int(19.4 * SR)) < .002) * 20, .2)  # faint vinyl texture
sfx.add(38.6, whoosh(3.0, 200, 3000), .3)
# ---------- ACT 3: building, the court ----------
x = tt(26); amb.add(42, lp(noise(26), 900) * .12 * np.minimum(1, x / 2), .5)       # open-air court ambience
for t0 in (43.0, 43.62, 44.2): sfx.add(t0, ball_bounce(), .45, pan=-.3)
for k in range(10): sfx.add(50.7 + k * .52, clay_step(), .3, pan=-.1 + .02 * k)
sfx.add(55.2, ball_bounce(), .35, pan=.2); sfx.add(56.0, ball_bounce(), .3, pan=.2)
sfx.add(61.5, clay_step(), .4); sfx.add(61.8, clay_step(), .4); sfx.add(62.1, racket_hit(), .9, pan=.1)
for i, t0 in enumerate(np.arange(46.0, 66.0, .75)):        # an ostinato that slowly gathers
    m = [50, 57, 53, 57][i % 4]; music.add(t0, piano(m, 1.6, .25 + .35 * (t0 - 46) / 20), .35)
for t0, ch in [(42.0, [50, 57, 62]), (48.0, [46, 53, 58]), (54.0, [41, 48, 53, 60]), (60.0, [43, 50, 55, 62])]: music.add(t0, strings(ch, 6.4, 2, 1.4, 1600 + (t0 - 42) * 60), .32)
sfx.add(66.2, whoosh(1.7, 500, 9000), .45, pan=-.5); sfx.add(67.9, ball_bounce(), .5, pan=.6)
# ---------- ACT 4: rhythmic, restrained ----------
x = tt(9.8); sfx.add(68.0, (lp(noise(9.8), 300) * .4 + .2 * np.sin(2 * np.pi * 60 * x)) * env(9.8, .5, .8), .3)   # treadmill motor
for t0 in np.arange(68.2, 77.6, 1 / 2.75): sfx.add(t0, lp(noise(.12), 900) * np.exp(-tt(.12) * 30), .35)          # footfalls
B = 60 / 84
for k in range(int((89 - 68.5) / (B / 2))):
    t0 = 68.5 + k * B / 2
    if k % 4 == 0: music.add(t0, kick(), .35)
    if k % 8 == 4: music.add(t0, tom(.6, 120) * .7, .25)
    music.add(t0, hat(), .05 + .03 * (k % 2))
for t0, ch in [(68.5, [50, 57, 62]), (74.2, [46, 53, 58]), (79.9, [43, 50, 55]), (85.6, [45, 52, 57])]: music.add(t0, strings(ch, 5.9, 1, 1.2, 1300), .28)
amb.add(77.2, bp(noise(8.4), 200, 2500) * .06 * env(8.4, 1, 1), .5)                       # gym room tone
for k in range(70): sfx.add(85.6 + k * 2.8 / 70 + rng.random() * .02, click(.015, 1800), .45, pan=.1)              # typing
# ---------- ACT 5: a brief lift ----------
for t0, ch in [(89.2, [46, 53, 58, 62]), (92.8, [41, 48, 53, 57, 65]), (96.4, [48, 55, 60, 64, 67]), (99.6, [50, 57, 62, 65])]: music.add(t0, strings(ch, 4.2, 1.2, 1.4, 2600), .42)
for t0, m in [(89.6, 70), (91.0, 69), (92.9, 72), (94.4, 74), (96.5, 76), (98.0, 74), (99.8, 69)]: music.add(t0, piano(m, 5, .65), .45)
amb.add(89.2, bp(noise(12.6), 300, 3000) * .04 * env(12.6, 2, 2), .4)                     # distant hall air
# ---------- ACT 6: dark, minimal, vulnerable ----------
amb.add(102.0, drone(26, 25.6, 160) * np.clip((25.6 - tt(25.6)) / 1.5, 0, 1), .5)
for t0, m in [(103.2, 62), (107.0, 60), (111.0, 58), (115.4, 57), (120.0, 53)]: music.add(t0, piano(m, 6, .5), .4)
for i in range(12): sfx.add(103.2 + i * .45, click(.02, 900) * .6, .25)
x = tt(.9); sfx.add(113.2, lp(noise(.9), 2000) * np.exp(-x * 4) * .5 + np.sin(2 * np.pi * np.cumsum(220 * np.exp(-x * 3)) / SR) * np.exp(-x * 3) * .3, .4)  # the sequence stalls
for k in range(30): sfx.add(117.4 + k * 3.0 / 30 + rng.random() * .02, click(.015, 1800), .4)
for k in range(30): sfx.add(121.0 + k * 1.6 / 30, click(.012, 2400) * .8, .3)              # backspace
d = 4.2; sfx.add(123.4, whoosh(d, 6000, 200) * .6, .3)
# 127.7–129.5: silence (drop-out #1)
# ---------- ACT 7: silence, heartbeat, the return ----------
for t0 in (129.9, 131.1, 132.3, 133.5, 134.7, 135.9, 137.0, 138.1): sfx.add(t0, heartbeat(), .55)
for t0 in (131.0, 134.0, 137.0): sfx.add(t0, sub_hit(2.0, 55, 26) * .45, .5)
x = tt(.42); sfx.add(138.95, np.sin(2 * np.pi * np.cumsum(400 + 2600 * (x / .42) ** 2) / SR) * (x / .42) * .25 + whoosh(.42, 400, 9000), .45)
# ---------- ACT 8: POWER — confident, cinematic ----------
sfx.add(139.35, sub_hit(4.0, 80, 26) * 1.1, 1.0); sfx.add(139.35, hp(noise(1.2), 3000) * np.exp(-tt(1.2) * 3), .25)
sfx.add(141.4, click(.02, 1500) * 2, .6); sfx.add(141.45, whoosh(.9, 300, 7000), .45)      # the folder is clicked open
B8 = 60 / 90
for k in range(int((152.4 - 140.0) / (B8 / 2))):
    t0 = 140.0 + k * B8 / 2
    if k % 4 == 0: music.add(t0, kick(), .7)
    if k % 4 == 2: music.add(t0, snare(), .38)
    music.add(t0, hat(), .07 + .04 * (k % 2))
for t0, ch in [(139.35, [38, 50, 57, 62, 66]), (142.0, [43, 50, 55, 59, 62]), (144.7, [47, 54, 59, 62, 66]), (147.3, [45, 52, 57, 61, 64]), (150.0, [43, 50, 55, 59, 62])]:
    music.add(t0, strings(ch, 2.9, .3, .9, 3000), .5)
for t0 in (146.0, 149.6): sfx.add(t0 - .3, whoosh(.6, 400, 7000), .35)
# the POWER sonic logo (152.45): a low hit, then a rising fifth that resolves — short, distinctive, red
def sonic_logo():
    d = 3.6; o = np.zeros(int(d * SR))
    def put(t, x, g): i = int(t * SR); o[i:i + len(x)] += x[:len(o) - i] * g
    put(0, sub_hit(3.0, 90, 30), .9); put(0, hp(noise(.08), 2000) * np.exp(-tt(.08) * 60), .5)
    for t, m, g in [(.05, 62, .55), (.17, 69, .5), (.29, 74, .6)]: put(t, piano(m, 3.2, 1) + piano(m + 12, 3.2, .3), g)
    put(.29, strings([50, 57, 62, 66, 69], 3.2, .05, 2.0, 3500), .45)
    return o
sfx.add(152.45, sonic_logo(), .9)
# end card: a quiet bed and a soft reprise of the motif
music.add(154.4, strings([38, 45, 50, 57, 62], 5.6, 1.2, 2.5, 1100), .35)
for t, m in [(157.0, 62), (157.12, 69), (157.24, 74)]: music.add(t, piano(m, 3, .5), .3)
# ---------- mix ----------
def verb(L, R, secs, mix):
    ir = noise(secs) * np.exp(-tt(secs) * (6.9 / secs)); ir = lp(ir, 7000); ir /= np.sqrt((ir ** 2).sum()); ir2 = np.roll(ir, 211)
    return L + mix * fftconvolve(L, ir)[:N], R + mix * fftconvolve(R, ir2)[:N]
mL, mR = verb(music.L, music.R, 3.2, .4); sL, sR = verb(sfx.L, sfx.R, 1.8, .2); aL, aR = amb.L, amb.R
def stem(L, R, path, g):
    sf.write(path, np.stack([L, R], 1) * g, SR, subtype='PCM_24')
pk = max(np.abs(mL).max(), np.abs(sL).max(), np.abs(aL).max())
import os; os.makedirs('production/audio', exist_ok=True)
stem(mL, mR, 'production/audio/stem_music.wav', .8 / pk); stem(sL, sR, 'production/audio/stem_sfx.wav', .8 / pk); stem(aL, aR, 'production/audio/stem_ambience.wav', .8 / pk)
# preview mix with the TEMP guide voice, music ducked under it
vo, vsr = sf.read('production/voiceover/temp-guide/TEMP_GUIDE_VO_FULL.wav'); vo = vo[:N] if len(vo) >= N else np.pad(vo, ((0, N - len(vo)), (0, 0)))
v = vo.mean(1); e = lp(np.abs(v), 6) * 8; duck = 1 - .45 * np.clip(e, 0, 1)
L = (mL * duck + sL + aL) / pk * .55 + vo[:, 0] * .9; R = (mR * duck + sR + aR) / pk * .55 + vo[:, 1] * .9
pk2 = max(np.abs(L).max(), np.abs(R).max()); L = np.tanh(L / pk2 * 1.3) * .9; R = np.tanh(R / pk2 * 1.3) * .9
sf.write('production/audio/preview_mix_raw.wav', np.stack([L, R], 1), SR, subtype='PCM_24'); print('ok')
