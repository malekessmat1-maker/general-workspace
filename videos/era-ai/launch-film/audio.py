# Score + sound design for "Footage in. Motion out." — synthesised, no samples. 120 BPM, D minor.
import numpy as np, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 54.0; N = int(SR * DUR); rng = np.random.default_rng(7)
BEAT = .5; DROP = 6.0; bar = lambda n: DROP + 2 * n
tt = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.standard_normal(int(d * SR))
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
lp = lambda x, f, o=2: filt(x, 'low', f, o); hp = lambda x, f, o=2: filt(x, 'high', f, o)
bp = lambda x, a, b, o=2: filt(x, 'band', [a, b], o)
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
class Bus:
    def __init__(s): s.L = np.zeros(N); s.R = np.zeros(N)
    def add(s, t0, x, g=1., pan=0.):
        i = int(round(t0 * SR));
        if i >= N: return
        if i < 0: x = x[-i:]; i = 0
        x = x[:N - i] * g; l, r = np.sqrt(.5 * (1 - pan)), np.sqrt(.5 * (1 + pan))
        s.L[i:i + len(x)] += x * l * 1.414; s.R[i:i + len(x)] += x * r * 1.414
drums, bass, synth, fx, ambi = Bus(), Bus(), Bus(), Bus(), Bus()
# ---------- instruments ----------
def kick(d=.5, f0=115, f1=46, drv=1.25):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 30); s = np.tanh(drv * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 6.5))
    return lp(s, 2500) + .04 * hp(noise(d), 4000) * np.exp(-x * 160)
def clap(d=.35):
    x = tt(d); e = sum(np.exp(-np.clip(x - o, 0, None) * 70) * (x >= o) for o in (0, .009, .019, .03))
    return bp(noise(d), 900, 6000) * (e * .4 + .5 * np.exp(-x * 11))
def hat(d=.07, o=False):
    d = .25 if o else d; x = tt(d); return bp(noise(d), 4500, 9500) * np.exp(-x * (14 if o else 55)) * (np.minimum(1, x / .006))
def rim(d=.12):
    x = tt(d); return (bp(noise(d), 1400, 3200) * np.exp(-x * 60) + .6 * np.sin(2 * np.pi * 1750 * x) * np.exp(-x * 70)) * .8
def rhodes(ms, d=1.6):
    x = tt(d); out = np.zeros_like(x)
    for m in ms:
        f = mtof(m); idx = 1.6 * np.exp(-x * 5) + .25
        out += np.sin(2 * np.pi * f * x + idx * np.sin(2 * np.pi * f * x)) * np.exp(-x * 1.4) + .15 * np.sin(2 * np.pi * f * 14 * x) * np.exp(-x * 30)
    return lp(out / len(ms) * (1 + .18 * np.sin(2 * np.pi * 4.8 * x)), 3200) * np.minimum(1, x / .004)
def saw(f, x): ph = f * x; return 2 * (ph - np.floor(ph + .5))
def sub(m, d):
    x = tt(d); f = mtof(m); s = np.sin(2 * np.pi * f * x) + .12 * np.sin(2 * np.pi * 2 * f * x)
    return s * np.minimum(1, x / .01) * np.clip((d - x) / .06, 0, 1)
def pluck(m, d=.4, bright=3500):
    x = tt(d); f = mtof(m); mod = np.sin(2 * np.pi * f * 2 * x) * 2.2 * np.exp(-x * 14)
    s = np.sin(2 * np.pi * f * x + mod) * np.exp(-x * 7)
    return lp(s, bright) * np.minimum(1, x / .002)
def stab(ms, d=1.2, cut=2600):
    x = tt(d); s = sum(saw(mtof(m) * (1 + dt), x) for m in ms for dt in (-.006, 0, .007)) / (3 * len(ms))
    e = np.minimum(1, x / .006) * np.exp(-x * 3.2); return lp(s * e, cut) * .9 + lp(s * e, 500) * .4
def pad(ms, d, att=.8, rel=1., cut=1600):
    x = tt(d); s = sum(saw(mtof(m) * (1 + dt), x) for m in ms for dt in (-.008, -.003, .004, .009)) / (4 * len(ms))
    return lp(s * np.minimum(1, x / att) * np.clip((d - x) / rel, 0, 1), cut)
def whoosh(d=.5, f0=400, f1=8000, shape='bell'):
    n = noise(d); out = np.zeros_like(n); K = 28
    for k in range(K):
        a, b = int(k * len(n) / K), int((k + 1) * len(n) / K); u = k / (K - 1); fc = f0 * (f1 / f0) ** u
        out[a:b] = bp(n[a:b], max(40, fc * .6), min(fc * 1.6, 22000))
    x = tt(d); e = np.sin(np.pi * x / d) ** 2 if shape == 'bell' else (x / d) ** 2.2 if shape == 'rise' else (1 - x / d) ** 2
    return out * e
def impact(d=2.5, f0=90, f1=28):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 4); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.5)
    return np.tanh(1.5 * s) + .6 * lp(noise(d), 1800) * np.exp(-x * 6) + .3 * hp(noise(d), 3000) * np.exp(-x * 25)
def blip(f, d=.12, k=30): x = tt(d); return np.sin(2 * np.pi * f * x * (1 + .3 * np.exp(-x * 40))) * np.exp(-x * k)
def click(d=.012): x = tt(d); return hp(noise(d), 2500) * np.exp(-x * 500)
def snip(): # scissor cut: metallic transient + short tape zip
    x = tt(.25); m = sum(np.sin(2 * np.pi * f * x) * np.exp(-x * k) for f, k in ((3100, 60), (4700, 80), (6900, 110)))
    z = np.sin(2 * np.pi * np.cumsum(np.linspace(900, 80, len(x))) / SR) * np.exp(-x * 18) * .5
    return .6 * m + hp(noise(.25), 2000) * np.exp(-x * 90) + z
def piano(m, d=6.):
    x = tt(d); f = mtof(m); s = sum((.8 / k ** 1.25) * np.sin(2 * np.pi * f * k * np.sqrt(1 + .00035 * k * k) * x) * np.exp(-x * (.5 + k * .25)) for k in range(1, 10))
    return s * np.minimum(1, x / .003)
def crash(d=2.2): x = tt(d); return hp(noise(d), 3500) * np.exp(-x * 2.2) * (1 + .3 * np.sin(2 * np.pi * 9 * x))
def riser(d, f0=200, f1=2400):
    x = tt(d); f = f0 * (f1 / f0) ** (x / d); s = saw(1, np.cumsum(f) / SR) * .5 + whoosh(d, 300, 12000, 'rise') * 1.4
    return lp(s, 6000) * (x / d) ** 1.6
# ---------- harmony: Dm  Bb  F  C (2 bars each... 1 bar each in fast sections) ----------
CH = [[50, 53, 57, 60, 64], [46, 50, 53, 57, 60], [41, 45, 48, 53, 57], [48, 52, 55, 59, 62]]
ROOT = [38, 34, 41, 36]
# ---------- INTRO 0-6: room tone, playhead, words, cuts ----------
ambi.add(0, lp(noise(6.2), 400) * .6 * np.minimum(1, tt(6.2) / 1.2), .5)
for k in range(12): fx.add(.6 + k * .25, click() * .5, .6, pan=-.2)          # playhead ticks
for st in [.7, 1.05, 1.3, 1.85, 2.15, 2.35, 2.55, 2.85, 3.0]: fx.add(st, blip(1800 + rng.random() * 400, .05, 80) * .4, .9, pan=rng.uniform(-.3, .3))
for k, st in enumerate([3.2, 3.23, 3.26]): fx.add(st + k * .03, blip(660, .1, 25), .35)  # filler flagged
for c0 in (3.55, 3.8, 4.05): fx.add(c0, snip(), .9, pan={3.55: -.3, 3.8: 0, 4.05: .3}[c0])
fx.add(4.6, pad([62, 65, 69, 72], 1.5, .8, .6, 2400), .5)
fx.add(4.6, riser(1.4, 150, 3000), .8); fx.add(5.3, whoosh(.7, 8000, 200, 'rise'), .6)
synth.add(4.62, piano(74, 3) * .5 + piano(69, 3) * .35, .55)                    # "idea" twinkle
ambi.add(0, np.sin(2 * np.pi * 36.7 * tt(6.0)) * np.minimum(1, tt(6.0) / 2) * .35, .6)
# ---------- DROP ----------
fx.add(DROP, impact(3.0, 75, 28), .9); fx.add(DROP, lp(crash(2.5), 6000), .2)
END_GROOVE = bar(17) + 4 * 2                                                       # groove runs to 56 -> clipped at logo
def section(t):
    if t < bar(11): return 'main'
    if t < bar(14): return 'aspect'
    if t < bar(16): return 'stats'
    if t < bar(17): return 'hype'
    if t < bar(19): return 'climax'
    if t < bar(21): return 'epoch'
    return 'end'
for n16 in range(int((bar(21) - DROP) / (BEAT / 4))):
    t0 = DROP + n16 * BEAT / 4 + (.028 if n16 % 2 else 0); sec = section(t0); b = n16 // 16; pos = n16 % 16; ch = (b // (2 if sec in ('aspect', 'stats') else 1)) % 4
    if sec == 'hype': continue
    four = pos % 4 == 0
    if four and sec != 'stats': drums.add(t0, kick(), 1.0)
    if sec == 'stats' and pos in (0, 8): drums.add(t0, kick(.5, 120, 40, 1.4), .7)
    if pos in (4, 12) and sec in ('main', 'climax', 'epoch'): drums.add(t0, rim(), .45, pan=.12)
    if sec in ('main', 'climax', 'aspect', 'epoch'):
        drums.add(t0, hat(), (.12 if pos % 2 else .07) * (1.15 if sec == 'climax' else 1), pan=.3)
        if pos % 8 == 6: drums.add(t0, hat(o=True), .08, pan=-.25)
    if sec == 'stats' and pos % 2 == 0: drums.add(t0, hat(), .1, pan=.3)
    # rolling sub on 16ths that avoid the kick
    if sec != 'stats' and pos in (2, 6, 10, 14): bass.add(t0, sub(ROOT[ch], BEAT * .8), .5)
    if sec != 'stats' and pos == 15: bass.add(t0, sub(ROOT[ch] + 7, BEAT * .2), .3)
    if sec == 'stats' and pos in (0, 8): bass.add(t0, sub(38, BEAT * 1.8), .5)
    # arp sparkle in the looks montage + climax
    if sec in ('main', 'climax') and t0 >= bar(2):
        seq = CH[ch]; m = seq[[0, 2, 4, 1, 3, 2, 4, 0][pos % 8]] + 12
        if pos % 2 == 0: synth.add(t0, pluck(m, .45, 1700 + 500 * (pos % 3)), .1, pan=[-.4, .4][(pos // 2) % 2])
for b in range(int((bar(21) - DROP) / 2)):
    t0 = DROP + 2 * b; sec = section(t0); ch = b % 4
    if sec in ('main', 'climax', 'aspect', 'epoch'): synth.add(t0, rhodes(CH[ch], 1.8), .5); synth.add(t0 + 1.25, rhodes(CH[ch][1:], .7), .3)
    if sec in ('main', 'aspect', 'climax', 'epoch'): synth.add(t0, pad(CH[ch], 2.05, .4, .6, 1000), .16)
# ---------- LOOK-by-LOOK sound design ----------
for n in range(1, 17): fx.add(bar(n) - .3, whoosh(.6, 400, 6000), .24); fx.add(bar(n), impact(.8, 110, 45) * .5, .22)
fx.add(bar(2) + .4, whoosh(1.4, 200, 2500), .5, pan=-.5); fx.add(bar(1) + .5, whoosh(1.4, 250, 3000), .4, pan=.5)   # chrome passes
x = tt(2.0); fx.add(bar(3), bp(noise(2.0), 1000, 4500) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 24 * x))) * .25, .5)  # projector flutter
for bb in (1, 3): fx.add(bar(3) + bb * BEAT, whoosh(.4, 3000, 400), .4); fx.add(bar(3) + bb * BEAT, crash(.8) * .4, .4)
x = tt(.45); fx.add(bar(4), (saw(120, x) * .3 + hp(noise(.45), 3000) * .2) * (np.floor(x * 40) % 3 != 0), .35)    # neon ignition buzz
x = tt(1.5); fx.add(bar(4) + .45, lp(saw(120, x), 900) * .08 * np.minimum(1, x * 4), .5); fx.add(bar(4), bp(noise(2), 4000, 12000) * .12, .5)  # hum + rain
for k in range(4): fx.add(bar(5) + k * BEAT, impact(.6, 150, 50) + lp(crash(.6), 5000) * .3, .32, pan=[-.3, .3][k % 2])  # impact frames
fx.add(bar(6), whoosh(.55, 300, 9000, 'rise'), .6); x = tt(.95)
fx.add(bar(6) + .55, np.sin(2 * np.pi * 55 * x) * (1 + .4 * np.sin(2 * np.pi * 2.5 * x)) * .5 * np.exp(-x * .8), .6)  # slow-mo drone
fx.add(bar(6) + 1.5, whoosh(.45, 900, 14000), .65, pan=-.6)
for k in range(4): fx.add(bar(7) + k * BEAT, blip(880 * 2 ** (k * 3 / 12), .18, 18), .35, pan=[-.5, .5, -.5, .5][k])  # pop-ups
for i in range(7): fx.add(bar(8) + .08 + i * .12, blip(mtof(74 + [0, 2, 3, 5, 7, 9, 12][i]), .2, 16), .25)          # data bars
fx.add(bar(9) + .25, whoosh(1.3, 300, 5000), .4); fx.add(bar(9) + .1, blip(1568, .5, 6), .2); fx.add(bar(9) + 1.45, blip(2093, .6, 5), .25)
for k in range(4): fx.add(bar(10) + k * BEAT, stab([m + 12 for m in CH[k][:3]], .5, 4000), .25); fx.add(bar(10) + k * BEAT, whoosh(.2, 2000, 9000), .25)
# aspect: mechanical reframes
for tA in (bar(12) - .25, bar(13) - .25, bar(14) - .5):
    for k in range(3): fx.add(tA + k * .07, click(.08) * 3 + blip(220 + 40 * k, .08, 40), .45)
    fx.add(tA, impact(1.2, 70, 30), .6); fx.add(tA - .2, whoosh(.3, 300, 3000), .35)
# stats: odometer rolls
for k in range(4):
    t0 = bar(14) + k * 1.0
    for j in range(14): fx.add(t0 + j * .035 * (1 + j * .06), click(.008) * 1.5, .3, pan=.1)
    fx.add(t0 + .6, blip(mtof(62 + [0, 3, 7, 12][k]), .3, 10), .3)
fx.add(bar(15) + 1, riser(1.0, 150, 1200), .3)
# hype: hits on 8ths + snare roll + riser
for i in range(8):
    t0 = bar(16) + i * .25; drums.add(t0, kick(.3), .7); synth.add(t0, rhodes([m + 12 + [0, 2, 3, 5, 7, 9, 10, 12][i] for m in CH[0][:3]], .5), .4)
for j in range(16): drums.add(bar(16) + j * 2 / 16, rim(.1), .1 + .3 * j / 16)
fx.add(bar(16), lp(riser(2.0, 200, 2500), 5000), .35)
# climax
fx.add(bar(17), impact(3.0, 70, 26), .7); fx.add(bar(17), lp(crash(3.0), 5000), .18)
synth.add(bar(18), pad([50, 57, 62, 65, 69, 74], 2.0, .05, 1.0, 3500), .45)
# epoch chapter: transition swell, clip landings, ETS typing, render-done chime
fx.add(bar(19) - .3, whoosh(.6, 400, 6000), .24); fx.add(bar(19), impact(.8, 110, 45) * .5, .22)
for li, n in enumerate((5, 3, 3, 1)):
    for ci in range(n): fx.add(bar(19) + .45 + li * .12 + ci * BEAT * .5, blip(mtof(74 + [0, 3, 7, 10][li] + ci * 2), .14, 26), .16, pan=-.4 + .2 * ci)
for k in range(46): fx.add(bar(19) + 1.0 + k * 1.6 / 46 + rng.random() * .01, click(.01), .22, pan=-.3)
fx.add(bar(19) + 3.5, blip(1568, .7, 5) * .6 + blip(2349, .7, 6) * .4, .3)
# logo
fx.add(bar(21), whoosh(.47, 9000, 300, 'rise'), .7)
LT = bar(21) + .47
fx.add(LT, impact(4.0, 60, 24), .6)
for m in (50, 57, 62, 65, 69): synth.add(LT, piano(m, 5.5), .32 if m > 55 else .45)
synth.add(LT, pad([38, 45, 50, 57, 62], 50 - LT, 1.2, 2.5, 1100), .35)
x = tt(1.2); fx.add(bar(21) + 1.2, sum(np.sin(2 * np.pi * (5000 + 4000 * rng.random()) * x) * np.exp(-((x - rng.random() * 1.2) ** 2) / .002) for _ in range(30)) * .08, .5)
crk = np.zeros(N); pos_ = rng.integers(0, N, 2600); crk[pos_] = rng.standard_normal(2600) * (rng.random(2600) ** 3) * 3
ambi.add(0, bp(crk, 800, 7000) + lp(noise(DUR), 3000) * .015, .35)
# ---------- mix ----------
def verb(L, R, secs, mix):
    ir = noise(secs) * np.exp(-tt(secs) * (6.9 / secs)); ir = lp(ir, 7000); ir /= np.sqrt((ir ** 2).sum()); ir2 = np.roll(ir, 211)
    return L + mix * fftconvolve(L, ir)[:N], R + mix * fftconvolve(R, ir2)[:N]
# sidechain from the kick
kenv = np.zeros(N)
for n in range(int((bar(21) - DROP) / BEAT)):
    t0 = DROP + n * BEAT
    if section(t0) in ('main', 'aspect', 'climax', 'epoch'):
        i = int(t0 * SR); e = 1 - .7 * np.exp(-tt(BEAT) * 14); kenv[i:i + len(e)] = np.minimum(kenv[i:i + len(e)] if kenv[i:i + len(e)].any() else 1, e)
kenv[kenv == 0] = 1
sL, sR = verb(synth.L, synth.R, 2.6, .35); fL, fR = verb(fx.L, fx.R, 1.8, .22); dL, dR = verb(drums.L, drums.R, .9, .08)
music_L = (sL * kenv + bass.L * kenv * .9 + dL); music_R = (sR * kenv + bass.R * kenv * .9 + dR)
# aspect section: low-pass sweep closing then opening (filter in chunks)
def sweep(x, t0, t1, f0, f1):
    i0, i1 = int(t0 * SR), int(t1 * SR); K = 40; out = x.copy()
    for k in range(K):
        a, b = i0 + (i1 - i0) * k // K, i0 + (i1 - i0) * (k + 1) // K; fc = f0 * (f1 / f0) ** (k / (K - 1)); out[a:b] = lp(x[max(0, a - 2000):b], fc)[-(b - a):]
    return out
for arr in ('music_L', 'music_R'):
    v = globals()[arr]; v = sweep(v, bar(11), bar(12), 18000, 900); v = sweep(v, bar(12), bar(14) - .5, 900, 2200); v = sweep(v, bar(14) - .5, bar(14), 2200, 18000); globals()[arr] = v
L = music_L * .85 + fL + ambi.L; R = music_R * .85 + fR + ambi.R
L = lp(L, 11000); R = lp(R, 11000)
L = np.tanh(L / np.max(np.abs(L)) * 1.5) ; R = np.tanh(R / np.max(np.abs(R)) * 1.5)
fo = np.clip((DUR - np.arange(N) / SR) / 1.2, 0, 1); L *= fo; R *= fo
st = np.stack([L, R], 1) * .9; pcm = (st * 32767).astype(np.int16)
w = wave.open('build/audio_raw.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('ok')
# ---------- stems for the narrated Epoch cut (Epoch mixes, ducks and normalises) ----------
import soundfile as _sf
_pk = max(np.abs(music_L).max(), np.abs(fL + ambi.L).max(), 1e-9)
_sf.write('build/stem_music.wav', np.stack([music_L, music_R], 1) / _pk * .8, SR, subtype='PCM_24')
_sf.write('build/stem_fx.wav', np.stack([fL + ambi.L, fR + ambi.R], 1) / _pk * .8, SR, subtype='PCM_24')
# the product chapter's own sound design (8 s): screen arrives, prompt typing, the flip, the land
P = Bus.__new__(Bus); P.L = np.zeros(int(8.6 * SR)); P.R = np.zeros(int(8.6 * SR))
def padd(t0, x, g=1.):
    i = int(t0 * SR); x = x[:len(P.L) - i] * g; P.L[i:i + len(x)] += x; P.R[i:i + len(x)] += x
padd(0, whoosh(.5, 400, 6000), .3); padd(.3, impact(.8, 110, 45) * .5, .25)
for k in range(46): padd(.55 + k * 2.9 / 46 + rng.random() * .02, click(.012), .35)
padd(3.6, whoosh(.6, 300, 9000), .45); padd(4.25, blip(1568, .5, 8), .2); padd(4.3, impact(.6, 120, 50) * .5, .25)
_sf.write('build/product_fx.wav', np.stack([P.L, P.R], 1) / max(1e-9, np.abs(P.L).max()) * .5, SR, subtype='PCM_24')
print('stems ok')
