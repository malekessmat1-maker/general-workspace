# Synthesised score + sound design + VO mix for the ERA AI ad. Pure numpy/scipy, no samples.
import numpy as np, json, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 90.0; N = int(SR * DUR)
rng = np.random.default_rng(42)
BEAT = 60 / 128; B0 = 18.0
bt = lambda n: B0 + n * BEAT
T = dict(slabs=[4.9, 5.85, 6.75, 7.55, 8.45], mont=9.0, mA=10.73, mB=12.46, maya=14.2, macro=16.4, impact=17.95, drop=18.0,
         w=[bt(12), bt(14), bt(16), bt(20), bt(22)], wClear=bt(19), skate=30.6, flash=bt(30), land=bt(38), sticker=bt(39),
         looks=bt(44), lk2=bt(48), lk3=bt(52), lk4=bt(54), data=bt(62), aspect=bt(80), a916=bt(84), a11=bt(90), aOut=bt(96),
         cres=bt(104), tab=[bt(104), bt(109), bt(114), bt(119)], freeze=bt(124), touch=77.6, dissolve=77.9, gather=82.0, lock=84.6)

def tt(d): return np.arange(int(d * SR)) / SR
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def env(d, a=0.005, r=None, k=6):
    x = tt(d); e = np.minimum(1, x / max(a, 1e-4))
    return e * np.exp(-x * k) if r is None else e * np.clip(1 - (x - (d - r)) / r, 0, 1)
class Bus:
    def __init__(s): s.L = np.zeros(N); s.R = np.zeros(N)
    def add(s, t0, x, g=1.0, pan=0.0):
        i = int(t0 * SR)
        if i >= N: return
        if i < 0: x = x[-i:]; i = 0
        x = x[:N - i]
        s.L[i:i + len(x)] += x * g * np.sqrt(0.5 * (1 - pan)) * 1.414
        s.R[i:i + len(x)] += x * g * np.sqrt(0.5 * (1 + pan)) * 1.414
    def mono(s): return (s.L + s.R) / 2

music, sfx, amb = Bus(), Bus(), Bus()

# ---------------- instruments ----------------
def kick(d=0.5, f0=150, f1=42, drive=1.6):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.tanh(np.sin(ph) * np.exp(-x * 7) * drive) + 0.3 * hp(noise(d), 3000) * np.exp(-x * 120)
def snare(d=0.35):
    x = tt(d); n = bp(noise(d), 900, 7000) * np.exp(-x * 16)
    return 0.8 * n + 0.5 * np.sin(2 * np.pi * 190 * x) * np.exp(-x * 25)
def clap(d=0.3):
    x = tt(d); n = bp(noise(d), 1100, 5000); e = np.zeros_like(x)
    for o in (0, .011, .022): e += np.exp(-np.clip(x - o, 0, None) * 60) * (x >= o)
    return n * (e * .5 + np.exp(-x * 12) * .4)
def hat(d=0.06, open_=False):
    x = tt(d if not open_ else .25); return hp(noise(len(x) / SR), 7000) * np.exp(-x * (60 if not open_ else 14))
def shutter(d=0.08):  # tuned 35mm camera shutter click
    x = tt(d); return (hp(noise(d), 2500) * np.exp(-x * 200) + 0.6 * np.sin(2 * np.pi * 2400 * x) * np.exp(-x * 90)) * .7
def bass808(freq, d, glide_from=None):
    x = tt(d); f = np.full_like(x, freq)
    if glide_from: f = freq + (glide_from - freq) * np.exp(-x * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.tanh(1.8 * np.sin(ph)) * np.exp(-x * 2.2) * np.minimum(1, x / .004)
def saw(f, x, det=0):
    ph = (f * (1 + det)) * x; return 2 * (ph - np.floor(ph + .5))
def brass(freqs, d=0.6, cutoff=2500, sw=True):
    x = tt(d); s = sum(saw(f, x, dd) for f in freqs for dd in (-.004, 0, .005)) / (3 * len(freqs))
    e = np.minimum(1, x / .02) * np.exp(-x * 3.5)
    out = lp(s * e, cutoff, 2) if not sw else lp(s * e, cutoff, 2) * .6 + lp(s * e, 600, 2) * .6
    return out
def pad(freqs, d, att=0.6, rel=1.5, cut=1800):
    x = tt(d); s = sum(saw(f, x, dd) for f in freqs for dd in (-.006, -.002, .003, .007)) / (4 * len(freqs))
    e = np.minimum(1, x / att) * np.clip((d - x) / rel, 0, 1)
    return lp(s * e, cut, 2)
def bell(f, d=2.0):
    x = tt(d); return sum(a * np.sin(2 * np.pi * f * m * x) * np.exp(-x * k) for m, a, k in ((1, 1, 2.5), (2.76, .5, 4), (5.4, .25, 7), (8.9, .12, 10)))
def boom(d=3.0, f0=70, f1=26):
    x = tt(d); f = f1 + (f0 - f1) * np.exp(-x * 3); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-x * 1.4) * np.minimum(1, x / .003) + 0.4 * lp(noise(d), 200) * np.exp(-x * 4)
def thud(d=1.2):  # hydraulic / concrete impact
    x = tt(d); return 0.9 * kick(d, 120, 35, 2.5) + 0.7 * lp(noise(d), 900) * np.exp(-x * 9) + 0.3 * bp(noise(d), 200, 2000) * np.exp(-x * 25)
def whoosh(d=0.5, f0=300, f1=6000, rev=False):
    x = tt(d); n = noise(d); out = np.zeros_like(n); steps = 24
    for k in range(steps):
        a, b = int(k * len(n) / steps), int((k + 1) * len(n) / steps); u = k / (steps - 1); u = 1 - u if rev else u
        fc = f0 * (f1 / f0) ** u; out[a:b] = bp(n[a:b], fc * .7, min(fc * 1.4, 20000))
    return out * np.sin(np.pi * x / d) ** 2
def metal(d=3.0, f=330):  # inharmonic clang
    x = tt(d); return sum(a * np.sin(2 * np.pi * f * m * x) * np.exp(-x * k) for m, a, k in ((1, 1, 1.2), (1.48, .8, 1.6), (2.31, .6, 2.2), (3.17, .5, 2.8), (4.73, .35, 3.6), (6.1, .2, 5))) * np.minimum(1, x / .001) + .5 * hp(noise(d), 4000) * np.exp(-x * 40)
def piano(f, d=7.0):
    x = tt(d); s = np.zeros_like(x)
    for m in range(1, 9): s += (0.8 / m ** 1.3) * np.sin(2 * np.pi * f * m * np.sqrt(1 + .0004 * m * m) * x) * np.exp(-x * (0.45 + m * .22))
    return s * np.minimum(1, x / .004) + .05 * lp(noise(d), 2000) * np.exp(-x * 60)

# ---------------- ACT I: purgatory ----------------
for k in range(15):  # clock tick
    t0 = 0.2 + k * 1.0; x = tt(.08)
    sfx.add(t0, (bp(noise(.08), 1500, 6000) * np.exp(-x * 90) + .5 * np.sin(2 * np.pi * 1800 * x) * np.exp(-x * 120)) * (1.0 if k % 2 == 0 else .7), .55, pan=-.1 if k % 2 else .1)
hum_d = 14.3; x = tt(hum_d)
hum = (sum(np.sin(2 * np.pi * f * x) / (i + 1) for i, f in enumerate((50, 100, 150, 200))) * .15 + bp(noise(hum_d), 300, 3000) * .25) * np.minimum(1, x / 1.5) * np.clip((hum_d - x) / .2, 0, 1)
amb.add(0, hum, .35)
for s in T['slabs']:
    sfx.add(s - .2, whoosh(.6, 200, 1200), .25); sfx.add(s + .42, thud(1.4), .95)
    sfx.add(s + .42, lp(noise(1.6), 600) * np.exp(-tt(1.6) * 2.2), .35)  # grinding settle
# stutter VO echoing across the canyon
def readwav(p):
    w = wave.open(p); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
    return a
amb.add(4.6, readwav('vo/stutter.wav'), .6, pan=.3)
# mechanical clacking + montage
for k in range(60): sfx.add(9.0 + k * .087 + rng.random() * .02, shutter(.06) * (.5 + rng.random() * .5), .35, pan=rng.uniform(-.6, .6))
for tc in (T['mont'], T['mA'], T['mB'], T['maya']): sfx.add(tc - .25, whoosh(.5, 400, 9000), .55)
x = tt(1.3); sfx.add(T['mA'] + .2, np.sin(2 * np.pi * (1800 + 600 * np.sin(x * 9)) * x) * np.sin(np.pi * x / 1.3) * .15 * (np.sin(x * 40) > 0), .4)  # glass squeak
sfx.add(T['mB'], lp(noise(1.8), 1200) * (0.6 + .4 * np.sin(tt(1.8) * 25)) * np.sin(np.pi * tt(1.8) / 1.8), .35)  # chain drag
for k in range(7): sfx.add(T['mB'] + k * .25, metal(.4, 900 + rng.random() * 400) * .3, .25)
# Shepard riser 9.0 -> 14.2
d = 5.2; x = tt(d); sh = np.zeros_like(x)
for o in range(6):
    u = (o + x / d * 1.6) % 6; f = 40 * 2 ** u; a = np.exp(-((u - 3) ** 2) / 2)
    sh += a * np.sin(2 * np.pi * np.cumsum(f) / SR)
music.add(9.0, sh * np.minimum(1, x / 2) * np.clip((d - x) / .08, 0, 1), .18)
# vacuum silence: only low drone + shears falling whisper
x = tt(3.7); amb.add(14.25, lp(noise(3.7), 120) * np.minimum(1, x) * .5, .25)
sfx.add(T['macro'], whoosh(1.55, 3000, 400) * .5, .35)
sfx.add(T['impact'], metal(3.5, 410), .55); sfx.add(T['impact'], metal(3.0, 617), .3, pan=.3)
x = tt(1.2); sfx.add(T['impact'] + .02, sum(np.sin(2 * np.pi * (2000 + 3000 * rng.random()) * x) * np.exp(-x * (8 + 10 * rng.random())) for _ in range(12)) * .05, .5)  # liquid mercury shimmer

# ---------------- ACT II/III: the beat ----------------
root = 73.42  # D2
prog = [1.0, 1.0, 2 ** (-2 / 12), 2 ** (3 / 12)]  # D D C F  (per 2 bars)
sfx.add(T['drop'], boom(4.0), 1.1); x = tt(.05); sfx.add(T['drop'] - .01, hp(noise(.05), 2000) * np.exp(-x * 80), .8)
end_beat = 124
def vacuum(n):  # micro silence: last eighth of every 4th bar
    b = n % 16; return b >= 15.5
for n2 in range(0, end_beat * 2):  # eighth notes
    n = n2 / 2; t0 = bt(n); bar = int(n // 4); pos = n % 4
    if vacuum(n): continue
    cres = n >= 104
    dens = 1.0
    if pos in (0, 2) or (pos == 2.5 and bar % 2 == 1) or (pos == 3.5 and bar % 4 == 3):
        music.add(t0, kick(), .95)
        ch = prog[(bar // 2) % 4]
        if pos in (0, 2.5): music.add(t0, bass808(root * ch, BEAT * 1.6, root * ch * 1.5 if pos == 0 and bar % 4 == 0 else None), .55)
    if pos in (1, 3): music.add(t0, snare(.3) * .6 + clap(.3) * .7, .55, pan=.05)
    music.add(t0, hat(open_=(pos % 1 == .5 and bar % 2 == 1)), .16 if not cres else .22, pan=.35)
    if cres: music.add(t0 + BEAT / 4, hat(), .14, pan=-.35)
    if rng.random() < (.45 if not cres else .8): music.add(t0 + BEAT / 4 * rng.integers(0, 2), shutter(), .22, pan=rng.uniform(-.7, .7))
for bar in range(0, end_beat // 4):  # brass stabs on bar starts (every 2 bars) + vacuum impacts
    t0 = bt(bar * 4); ch = prog[(bar // 2) % 4]
    if bar % 2 == 0: music.add(t0, brass([root * 2 * ch, root * 2 * ch * 2 ** (3 / 12), root * 2 * ch * 2 ** (7 / 12), root * 4 * ch], .55), .5)
    if bar % 4 == 3: music.add(t0 + 3.5 * BEAT + BEAT / 2 - .02, thud(1.0), .55)  # hydraulic hit after the vacuum
# drop-intro brass swell
music.add(T['drop'], brass([root * 2, root * 3, root * 4, root * 2 * 2 ** (3 / 12) * 2], 2.0, 3000), .55)
# word slams
for w in T['w']: sfx.add(w - .22, whoosh(.25, 500, 3000), .35); sfx.add(w, thud(1.2), .85)
sfx.add(T['w'][-1], metal(1.5, 220) * .4, .35)
sfx.add(T['wClear'], whoosh(.4, 3000, 200), .45)
# skate: turbine wind-up -> flash -> underwater slow-mo -> ping -> slam
d = T['flash'] - T['skate']; x = tt(d); f = 200 + 1600 * (x / d) ** 2
sfx.add(T['skate'], np.sin(2 * np.pi * np.cumsum(f) / SR) * (x / d) * .35 + hp(noise(d), 2000) * (x / d) ** 2 * .3, .5)
sfx.add(T['flash'], whoosh(.3, 8000, 2000) * 1.2, .6)
x = tt(T['land'] - T['flash']); sfx.add(T['flash'], np.sin(2 * np.pi * 45 * x) * (1 + .5 * np.sin(2 * np.pi * 3 * x)) * .35 * np.exp(-x * .3), .6)  # bass warble
sfx.add(T['flash'] + .35, bell(2637, 1.6), .25, pan=-.3)  # tracked arrow lock PING
sfx.add(T['land'], thud(1.6) * 1.2, 1.0); sfx.add(T['land'], boom(1.5, 90, 30), .6)
sfx.add(T['sticker'], hp(noise(.12), 800) * np.exp(-tt(.12) * 40), .7); sfx.add(T['sticker'], metal(.6, 520) * .3, .7)  # slap + dent
# looks: textures per wipe
x = tt(T['lk2'] - T['looks']); sfx.add(T['looks'], bp(noise(len(x) / SR), 1000, 5000) * (0.5 + .5 * np.sign(np.sin(2 * np.pi * 24 * x))) * .18, .5)  # projector flutter
for tl in (T['looks'], T['lk2'], T['lk3']): sfx.add(tl - .05, whoosh(.4, 2000, 12000), .5)
x = tt(2.5); sfx.add(T['lk2'], lp(noise(2.5), 300) * np.exp(-x * 1.2) * 1.2, .6)  # thunder
sfx.add(T['lk2'], lp(saw(55, x) * np.exp(-x * 1.5), 900), .4)  # synth growl
x = tt(2.0); sfx.add(T['lk2'], bp(noise(2.0), 2000, 9000) * .3 * np.minimum(1, x * 3), .25)  # rain hiss
sfx.add(T['lk3'], hp(noise(.5), 1500) * np.exp(-tt(.5) * 12) * 1.3, .7)  # lightning crack
sfx.add(T['lk3'] + .05, whoosh(.25, 9000, 1500), .6)  # anime sword slash
sfx.add(T['lk4'], pad([root * 2, root * 3, root * 4 * 2 ** (4 / 12), root * 6], 3.5, .15, 2.0, 3000), .55)  # lush chord
sfx.add(T['lk4'], hp(noise(.06), 2000) * np.exp(-tt(.06) * 60), .7)  # finger snap
# data viz: stone slides + glass chimes + molten sizzle
for i in range(6): t0 = T['data'] + .8 + i * BEAT; sfx.add(t0, lp(noise(.6), 400) * np.sin(np.pi * tt(.6) / .6), .35); sfx.add(t0 + .3, bell(880 * 2 ** (i * 2 / 12), 2.0), .14, pan=-.5 + i * .2)
d = 3.0; sfx.add(T['data'] + 2.6, hp(noise(d), 3000) * (rng.random(int(d * SR)) < .02) * 3 * np.sin(np.pi * tt(d) / d), .3)
# aspect: rumble, horns, clacks, explosion
x = tt(1.0); sfx.add(T['a916'] - 1.0, lp(noise(1.0), 150) * x * 2, .8)
for tA in (T['a916'], T['a11'], T['aOut']):
    sfx.add(tA, brass([root, root * 1.5, root * 2, root * 3], 2.6, 900, False) * 1.6, .75)
    sfx.add(tA, boom(2.0, 60, 28), .7)
for tA in (T['a916'], T['a11']):
    for k in range(3): sfx.add(tA + k * .09, metal(.3, 1400 + 200 * k) * .5, .45)
sfx.add(T['aOut'], whoosh(.6, 200, 8000), .6)
x = tt(T['cres'] - T['aspect']); sfx.add(T['aspect'] + .4, lp(noise(len(x) / SR), 80) * .4 * np.minimum(1, x), .3)
# crescendo: choir + strings + whips
d = T['freeze'] - T['cres']; x = tt(d)
choir = sum(bp(saw(f, x, dt), 500, 1400) for f in (root * 4, root * 4 * 2 ** (3 / 12), root * 6, root * 8) for dt in (-.003, .004))
music.add(T['cres'], choir * np.minimum(1, x / 2) * (0.6 + .4 * x / d) * .25, .55)
strings = sum(saw(f, x, dt) for f in (root * 8, root * 12, root * 16 * 2 ** (3 / 12)) for dt in (-.004, .005)) * (0.6 + .4 * np.sin(2 * np.pi * 14 * x))
music.add(T['cres'], lp(strings, 4000) * np.minimum(1, x / 3) * .07, .6)
for tb in T['tab'][1:]: sfx.add(tb - .13, whoosh(.26, 800, 10000), .55)
for k in range(int(d / BEAT)): music.add(T['cres'] + k * BEAT, kick(.3, 180, 50, 2), .4)  # extra drive
# ---------------- finale ----------------
FZ = T['freeze']
for tb in (FZ, FZ + .32): sfx.add(tb, kick(.6, 70, 32, 3) * .9, .9)  # heartbeat
d = 90 - FZ; amb.add(FZ, np.sin(2 * np.pi * 32 * tt(d)) * .25 * np.minimum(1, tt(d) / .5) * np.clip((90 - FZ - tt(d)) / 4, 0, 1), .5)
crack = hp(noise(6.0), 1500) * (rng.random(int(6 * SR)) < .0025) * 2.5
sfx.add(FZ + .4, crack, .35)
sfx.add(T['touch'], bell(1318.5, 3.0), .25)
x = tt(4.0); sp = sum(np.sin(2 * np.pi * (3000 + 4000 * rng.random()) * x) * np.exp(-((x - rng.random() * 4) ** 2) / .003) for _ in range(60))
sfx.add(T['dissolve'], sp * .06, .5)
d = T['lock'] - T['gather']; x = tt(d); sfx.add(T['gather'], whoosh(d, 200, 9000) * (x / d) ** 2 * 1.4, .55)
sfx.add(T['gather'], pad([root * 2, root * 3, root * 4], d, d * .9, .1, 2400) * .8, .5)
music.add(T['lock'], piano(293.66, 5.4) + .6 * piano(146.83, 5.4) + .4 * piano(440.0, 5.4), .5)
music.add(T['lock'], pad([root, root * 1.5, root * 2 * 2 ** (4 / 12), root * 3], 90 - T['lock'], .4, 3.0, 1200), .45)

# ---------------- VO + mixing ----------------
vo = Bus()
cues = json.load(open('build/cues.json'))
for c in cues: vo.add(c['at'], readwav(f"vo/{c['id']}.wav"), 1.0 if c['id'][0] == 'N' else .95)
voE = lp(np.abs(vo.mono()), 8) * 6; duck = 1 - 0.55 * np.clip(voE, 0, 1)
def reverb(L, R, secs=2.2, mix=.18):
    ir = noise(secs) * np.exp(-tt(secs) * 3.2); ir = lp(ir, 6000); ir /= np.sqrt((ir ** 2).sum())
    return L + mix * fftconvolve(L, ir)[:N], R + mix * fftconvolve(R, ir[::-1] if False else np.roll(ir, 37))[:N]
mL, mR = reverb(music.L, music.R, 2.4, .25); sL, sR = reverb(sfx.L, sfx.R, 1.6, .22); aL, aR = amb.L, amb.R
vL, vR = reverb(vo.L, vo.R, 1.0, .07)
L = (mL * .8 + sL * .9) * duck + aL * .8 + vL * 1.25
R = (mR * .8 + sR * .9) * duck + aR * .8 + vR * 1.25
# hard cut-to-silence at freeze for music tails
fz = int(FZ * SR); fade = np.ones(N); fade[fz:fz + 600] = np.linspace(1, 0, 600); fade[fz + 600:] = 0; fade[int(T['gather'] * SR):] = 1
mL2 = mR2 = None
L = (mL * .8 * fade + sL * .9) * duck + aL * .8 + vL * 1.25
R = (mR * .8 * fade + sR * .9) * duck + aR * .8 + vR * 1.25
pk = max(np.abs(L).max(), np.abs(R).max()); L /= pk / 1.6; R /= pk / 1.6
L = np.tanh(L) * .93; R = np.tanh(R) * .93
# fade in/out
fo = np.clip((90 - np.arange(N) / SR) / 0.8, 0, 1); L *= fo; R *= fo
st = np.stack([L, R], 1); pcm = (st * 32767).astype(np.int16)
w = wave.open('build/era_ad_audio_raw.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()
print('ok')
