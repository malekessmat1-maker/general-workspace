"""mix.py: original synthesised score + procedural foley for "Idea In" (Era AI) -> out/mix.wav
Score shape: the beat divides (quarters -> eighths -> sixteenths) while the dots multiply,
digital silence, chip hit, pulse + arpeggio, a Dmaj9 snap, a breath, one final chord.
Disorder (raw clips) = scattered, detuned, random pan. Era = one family, in D lydian, centred.
Run: $LIB/.venv/bin/python mix.py   (LIB must point at the Lemo-Opuscar library)
"""
import os, sys, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB', os.path.expanduser('~/lemo-opuscar'))
sys.path.insert(0, LIB)
from core.audio.sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, brown, add, limit

EVJ = json.load(open(os.path.join(HERE, 'events.json'))); DUR = EVJ['dur']; EV = EVJ['ev']
N = int(DUR * SR)
mus = np.zeros((N, 2)); fol = np.zeros((N, 2)); amb = np.zeros((N, 2))
rng = np.random.default_rng(12)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
LYD = [62, 64, 66, 68, 69, 71, 73]                     # D lydian
def lyd(k): return LYD[k % 7] + 12 * (k // 7)

def sine(f, d, tau, ph=0): return np.sin(2 * np.pi * f * t_(d) + ph) * env_exp(d, tau)
# ── instruments ──
def mallet(m, v=1.0, d=1.2):          # marimba-like modal mallet
    f = hz(m); x = sine(f, d, .45) + sine(f * 3.93, d, .08) * .35 + sine(f * 9.2, d, .02) * .12
    x[:int(.002 * SR)] *= np.linspace(0, 1, int(.002 * SR)); return norm(x) * v
def felt(m, v=1.0, d=1.6):            # felt piano-ish
    f = hz(m); x = sine(f, d, .6) + sine(2 * f, d, .25) * .3 + sine(3 * f, d, .1) * .1 + lp(noise(d), 900) * env_exp(d, .01) * .15
    a = int(.006 * SR); x[:a] *= np.linspace(0, 1, a); return norm(x) * v
def glock(m, v=1.0, d=1.8):
    f = hz(m); x = sine(f, d, .7) + sine(f * 2.76, d, .25) * .3 + sine(f * 5.4, d, .08) * .15; return norm(x) * v
def pad(ms, d, v=1.0, att=.8, rel=1.2):
    tt = t_(d); x = np.zeros_like(tt)
    for m in ms:
        for det in (-0.07, 0.0, 0.07):
            f = hz(m + det); x += np.sin(2 * np.pi * f * tt) + .3 * np.sin(4 * np.pi * f * tt) + .1 * np.sin(6 * np.pi * f * tt)
    e = np.minimum(1, tt / att) * np.minimum(1, (d - tt) / rel).clip(0); return norm(lp(x, 2400)) * e * v
def pulse(m, v=1.0, d=.35):
    f = hz(m); x = sine(f, d, .12) + sine(2 * f, d, .06) * .5 + sine(3 * f, d, .03) * .25; return norm(x) * v

# ── score ──
def M(t, x, g, pan=0.0): add(mus, x, t, g, pan)
for i, t in enumerate(np.arange(0, 5.5, .5)):                      # quarters on D, A joins in bar 3
    M(t, felt(62 if (t < 4 or i % 2 == 0) else 69), .16, 0)
for i, t in enumerate(np.arange(5.5, 7.0, .25)):                    # eighths, climbing
    M(t, mallet(lyd(i % 7 + 3)), .14 + .02 * i / 6, (i % 2 - .5) * .3)
for i, t in enumerate(np.arange(7.0, 8.0, .125)):                   # sixteenths, crescendo
    M(t, mallet(lyd(7 + i)), .14 + .1 * i / 8, (i % 2 - .5) * .4)
arp = [74, 69, 78, 76, 73, 69, 80, 76]
for i, t in enumerate(np.arange(9.0, 14.0, .25)):                   # pulse + arpeggio
    M(t, mallet(arp[i % 8], d=.8), .12 + .04 * (t > 11), (i % 2 - .5) * .3)
for t in np.arange(9.0, 14.0, .5): M(t, pulse(38), .22)
D9 = [50, 54, 57, 61, 64]
for k, m in enumerate(D9): M(14.0 + k * .03, mallet(m + 12, d=2.0), .2)
M(14.0, pad([50, 57, 61, 64, 66], 7.6, att=.3, rel=.4), .11)        # pad 14.0 -> 21.6 (cut for the breath)
for t in np.arange(14.0, 21.5, .25): M(t, pulse(38 if int(t * 4) % 2 == 0 else 50, d=.22), .14)
for i, t in enumerate(np.arange(14.0, 21.5, .25)): M(t, mallet(arp[(i + 3) % 8] + (12 if t > 17 else 0), d=.6), .07, (i % 2 - .5) * .5)
for t, m in [(17.5, 93), (19.5, 88), (20.25, 90), (21.0, 93)]: M(t, glock(m), .16)
for t, m in [(22.0, 81), (22.125, 78), (22.25, 86)]: M(t, mallet(m), .2)   # the locks
for i, t in enumerate(np.arange(22.5, 25.5, .5)): M(t, felt(62 if i % 2 == 0 else 69, d=1.0), .12)
M(22.5, pad([50, 57], 3.2, att=1.0, rel=.6), .06)
for k, m in enumerate([38, 50] + D9 + [69, 73, 76]):               # final chord at 26.5
    M(26.5 + k * .025, felt(m, d=3.5) if m < 60 else mallet(m, d=3.0), .2 if m < 60 else .15)
M(26.5, pad([50, 57, 61, 64, 66, 69], 3.5, att=.05, rel=2.6), .14)
M(26.5, glock(88, d=3.0), .12)

# ── foley ──
def tick(v=1): d = .03; return norm(bp(noise(d), 1500, 3200) * env_exp(d, .0025) + sine(2100, d, .004) * .6) * v
def key(v=1):
    d = .06; p = 1 + rng.uniform(-.08, .08)
    return norm(bp(noise(d), 1400 * p, 5200 * p) * env_exp(d, .004) + sine(200 * p, d, .01) * .4) * v
def glass(f, v=1, d=.5): return norm(sine(f, d, d * .35) + sine(2 * f, d, d * .18) * .35 + sine(2.76 * f, d, d * .1) * .2 + hp(noise(d), 5000) * env_exp(d, .002) * .3) * v
def whoosh(d=.4, lo=400, hi=5000, up=True):
    n = noise(d); out = np.zeros_like(n); L = len(n); st = 480
    for i in range(0, L, st):
        u = i / L; u = u if up else 1 - u; f = lo * (hi / lo) ** u; w = min(st, L - i)
        out[i:i + w] = bp(n[max(0, i - 1500):i + w], f * .75, min(f * 1.3, SR / 2 - 100))[-w:]
    return norm(out * np.sin(np.pi * t_(d) / d) ** 1.5)
def pluck_raw(f, det):                   # scattered detuned pluck (disorder)
    d = .35; f = f * 2 ** (det / 1200); x = sine(f, d, .06) + sine(f * 2.03, d, .03) * .5 + bp(noise(d), 1500, 6000) * env_exp(d, .004) * .4
    return norm(x)
def thump(f=60, d=.4): tt = t_(d); return norm(np.sin(2 * np.pi * f * tt * (1 - .25 * tt)) * env_exp(d, .09) + lp(noise(d), 260) * env_exp(d, .02) * .6)
def doom():
    d = 2.6; tt = t_(d); f = 40 + 16 * np.exp(-tt / .35)
    return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .55) + lp(noise(d), 700) * env_exp(d, .012) * .9 + sine(147, d, .06) * .5)
def shimmer(d=1.6):
    x = whoosh(d, 3000, 9500) * .6; tt = t_(d)
    for m in (86, 90, 93, 97): x = x + np.sin(2 * np.pi * hz(m) * tt) * np.sin(np.pi * tt / d) ** 2 * .08
    return norm(x)
def crt(): d = .25; tt = t_(d); f = 9000 * np.exp(-tt / .05) + 200; return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .07) + hp(noise(d), 3000) * env_exp(d, .02) * .3)
def grains(d=.6):
    x = np.zeros(int(d * SR))
    for k in range(int(d * 24)):
        s = int(k / 24 * SR); g = bp(noise(.02), 2500, 7000) * env_exp(.02, .003); x[s:s + len(g)] += g[:len(x) - s] * rng.uniform(.4, 1)
    return norm(x)
def F(t, x, g, pan=0.0): add(fol, x, t, g, pan)

for e in EV:
    t, ty = e['t'], e['type']
    if ty == 'tick': F(t, tick(), .18 * e.get('v', .5) * 2)
    elif ty == 'nodehit': F(t, glass(hz(74), d=.6), .22)
    elif ty == 'cardpop': F(t, thump(140, .12), .2)
    elif ty == 'key': F(t, key(), .16, rng.uniform(-.1, .1))
    elif ty == 'send': F(t, glass(hz(81), d=.4), .2)
    elif ty == 'clip': F(t, pluck_raw(e['f'], e['det']), .14, e['pan'])
    elif ty == 'swatch': F(t, glass(hz(lyd(7 + e['i'])), d=.35), .14, (e['i'] - 2.5) * .12)
    elif ty == 'run': F(t, whoosh(1.0, 300, 3000), .1)
    elif ty == 'whoosh': F(t, whoosh(.5, 600, 6000), .3)
    elif ty == 'chip': F(t, doom(), .5)
    elif ty == 'outnode': F(t, glass(hz([81, 85, 88][e['i']]), d=.5), .18)
    elif ty == 'expand': F(t - .05, whoosh(.3, 800, 5000), .18)
    elif ty == 'stream': F(t, glass(hz(lyd(7 + e['row'] * 2)), d=.25), .1, (e['row'] - 1.5) * .2)
    elif ty == 'snap': F(t, thump(55, .5), .45); F(t, glass(hz(86), d=.8), .15)
    elif ty == 'shimmer': F(t, shimmer(), .2)
    elif ty == 'lower': F(t, whoosh(.25, 1500, 7000), .1)
    elif ty == 'caption': F(t, thump(180, .1), .2)
    elif ty == 'ratio': F(t, glass(hz(93), d=.3), .13); F(t, thump(90, .15), .15)
    elif ty == 'crt': F(t, crt(), .2)
    elif ty == 'grains': F(t, grains(.55), .12)
    elif ty == 'lock': F(t, tick(), .3)
    elif ty == 'label': F(t, grains(.35), .05)
    elif ty == 'chipend': F(t, thump(110, .2), .25)
    elif ty == 'button': F(t, thump(70, .6), .35)

# ── ambience ──
room = lp(brown(DUR), 400) * .02; fan = bp(noise(DUR), 120, 900) * .006
tt = t_(DUR); whine = np.sin(2 * np.pi * 6800 * tt) * .0025 * np.clip((tt - 4.25) / 3.5, 0, 1) * (tt < 8.5)
a = room + fan + whine; amb[:, 0] += a; amb[:, 1] += np.roll(a, 300)

mix = mus * 1.0 + fol * 1.0 + amb
# digital zero 8.5–9.0 (the held breath), near-silence 21.5–21.75
def mute(t0, t1, keep=0.0, fade=.01):
    i0, i1, f = int(t0 * SR), int(t1 * SR), int(fade * SR)
    mix[i0:i1] *= keep
    mix[i0 - f:i0] *= np.linspace(1, keep, f)[:, None] if keep < 1 else 1
mute(8.5, 9.0, 0.0, .03)
seg_ = slice(int(21.5 * SR), int(21.75 * SR)); mix[seg_] = amb[seg_] * .1
# end fade (audio only, last .6 s)
f = int(.6 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None]
for c in range(2): mix[:, c] = limit(mix[:, c], .9)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
print('mix.wav', DUR, 's peak', float(np.abs(mix).max()))
