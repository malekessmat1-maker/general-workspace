#!/usr/bin/env python3
"""ERA AI "remarkable" — synthesised 120 BPM score + SFX (numpy only), mixed to -14 LUFS / <= -1 dBTP with ffmpeg.

Grid: 1 beat = 0.5 s, 1 bar = 2 s. Cue sheet (seconds) = STORYBOARD.md:
  0.0  projector whirr + tape start, low pulse, "1888"          2.0  montage: kick on every cut, hats, bass, risers per bar
  7.0  snare roll (quarter-beat cuts)   8.0 filter-down "camera roll"   10-15 tension drone, clock ticks, heartbeat
  15-16 TRUE SILENCE   16.0 spark zap + shimmer, riser   17.0 "Until now." sub   18.0 THE DROP
  18-36 full groove; typing + enter + wipe swish per prompt (18, 21, 24, 27, 29, 31.5); scratch 29.75; slams 34-35.5
  36-40 climax: accelerating hits + riser, 39.5 slam, HARD STOP 40.0
  40-41.75 silence + typewriter "One more thing."   41.75 TAPE REWIND (the score itself reversed at ~27x) + scrub
  43.25 UI land   44.0 reveal hit   46.6 scrub-back   47.5 FLIP: logo hit + shimmer   50.1 pill pop   50.9 morph   fade -> 52
Usage: python3 scripts/make_track.py   (writes assets/audio/era-remarkable.wav)
"""
import os, subprocess, json, wave
import numpy as np

SR = 48000
DUR = 52.0
N = int(SR * DUR)
BEAT = 0.5
rng = np.random.default_rng(11)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_DIR = os.path.join(ROOT, "assets", "audio")
TMP = os.path.join(ROOT, "renders", "audio")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
L = np.zeros(N)
R = np.zeros(N)

def t_(d):
    return np.arange(int(SR * d)) / SR


def add(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    gl = gain * np.sqrt(0.5 * (1 - pan))
    gr = gain * np.sqrt(0.5 * (1 + pan))
    L[i : i + len(sig)] += sig * gl
    R[i : i + len(sig)] += sig * gr


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for k in range(len(x)):
        acc = (1 - a) * x[k] + a * acc
        y[k] = acc
    return y


def lp_fast(x, fc):
    # FFT brick-ish lowpass with soft knee (fast, fine for synthesis)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / fc) ** 4)
    return np.fft.irfft(X, len(x))


def hp_fast(x, fc):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (fc / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X, len(x))


def bp_sweep(noise, f0, f1, q=3.0, blocks=64):
    """time-varying bandpass by processing blocks in the FFT domain."""
    out = np.zeros_like(noise)
    n = len(noise)
    bs = n // blocks + 1
    for b in range(blocks):
        s, e = b * bs, min(n, (b + 1) * bs)
        if s >= e:
            break
        seg = noise[max(0, s - 256) : min(n, e + 256)]
        fc = f0 * (f1 / f0) ** (b / max(1, blocks - 1))
        X = np.fft.rfft(seg)
        f = np.fft.rfftfreq(len(seg), 1 / SR)
        bw = fc / q
        X *= np.exp(-0.5 * ((f - fc) / bw) ** 2)
        y = np.fft.irfft(X, len(seg))
        off = s - max(0, s - 256)
        out[s:e] = y[off : off + (e - s)]
    return out


def env_exp(d, tau):
    return np.exp(-t_(d) / tau)


# ---------- instruments ----------
def kick(big=False):
    d = 0.6 if big else 0.42
    t = t_(d)
    f = 45 + (150 if big else 120) * np.exp(-t / 0.045)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / (0.32 if big else 0.2))
    click = rng.standard_normal(len(t)) * np.exp(-t / 0.004) * 0.35
    return np.tanh(1.6 * (body + click))


def clap():
    d = 0.35
    t = t_(d)
    n = rng.standard_normal(len(t))
    e = np.zeros(len(t))
    for o in (0.0, 0.011, 0.022):
        i = int(o * SR)
        e[i:] += np.exp(-(t[: len(t) - i]) / 0.012)
    e += 0.6 * np.exp(-t / 0.09) * (t > 0.03)
    return bp_sweep(n, 1400, 1100, q=1.4, blocks=8) * e * 2.2


def hat(open_=False):
    d = 0.18 if open_ else 0.05
    t = t_(d)
    n = hp_fast(rng.standard_normal(len(t)), 7000)
    return n * np.exp(-t / (0.06 if open_ else 0.012))


def saw(freq, d, detune=0.0, harmonics=12):
    t = t_(d)
    y = np.zeros(len(t))
    for h in range(1, harmonics + 1):
        y += np.sin(2 * np.pi * freq * (1 + detune) * h * t) / h
    return y


def pad_chord(freqs, d, bright=900):
    t = t_(d)
    y = np.zeros(len(t))
    for fq in freqs:
        for dt in (-0.004, 0.0, 0.005):
            y += saw(fq, d, dt, 8)
    y = lp_fast(y, bright)
    att = np.minimum(1, t / 0.25)
    rel = np.minimum(1, (d - t) / 0.3)
    return y * att * rel * 0.06


def bass_note(freq, d):
    t = t_(d)
    y = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)
    return np.tanh(1.3 * y) * np.exp(-t / 0.25) * np.minimum(1, (d - t) / 0.02)


def riser(d, f0=300, f1=6000):
    n = rng.standard_normal(int(SR * d))
    y = bp_sweep(n, f0, f1, q=2.5, blocks=96)
    t = t_(d)
    tone_f = 110 * (8 ** (t / d))
    tone = np.sin(2 * np.pi * np.cumsum(tone_f) / SR) * 0.25
    e = (t / d) ** 2.2
    return (y * 1.6 + tone) * e


def whoosh(d=0.6, up=True):
    n = rng.standard_normal(int(SR * d))
    y = bp_sweep(n, 400 if up else 5000, 5000 if up else 400, q=1.8, blocks=48)
    t = t_(d)
    e = np.sin(np.pi * t / d) ** 2
    return y * e * 2.0


def boom():
    d = 2.2
    t = t_(d)
    f = 38 + 60 * np.exp(-t / 0.08)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7)
    return np.tanh(1.5 * y)


def crash():
    d = 2.5
    t = t_(d)
    n = hp_fast(rng.standard_normal(len(t)), 3500)
    return n * np.exp(-t / 0.7) * 0.5


def shimmer(d=1.6, base=1318.5):
    t = t_(d)
    y = np.zeros(len(t))
    notes = [base, base * 1.25, base * 1.5, base * 2.0, base * 2.5]
    for k, fq in enumerate(notes):
        st = k * 0.07
        tt = np.clip(t - st, 0, None)
        g = (t >= st) * np.exp(-tt / 0.5)
        y += np.sin(2 * np.pi * fq * tt) * g * (1 + 0.3 * np.sin(2 * np.pi * 6 * tt))
    return y * 0.22


def blip(freq=880, d=0.09):
    t = t_(d)
    return np.sin(2 * np.pi * freq * t * (1 + 0.5 * np.exp(-t / 0.02))) * np.exp(-t / 0.03)


def tick():
    d = 0.03
    t = t_(d)
    return hp_fast(rng.standard_normal(len(t)), 3000) * np.exp(-t / 0.004)


def glitch(d=0.4):
    t = t_(d)
    y = np.sign(np.sin(2 * np.pi * (220 + 900 * (np.floor(t * 40) % 5)) * t))
    gate = (np.floor(t * 60) % 3 != 0)
    return y * gate * np.exp(-t / 0.2) * 0.3



# ---------- extra instruments for this film ----------
def projector(d):
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 1800, 1600, q=1.2, blocks=16)
    flutter = 0.55 + 0.45 * (np.sin(2 * np.pi * 24 * t) > 0.6)
    motor = 0.25 * np.sin(2 * np.pi * 96 * t) * (1 + 0.2 * np.sin(2 * np.pi * 3 * t))
    return (n * 0.6 * flutter + motor) * np.minimum(1, t / 0.15) * np.minimum(1, (d - t) / 0.2)

def tape_start(d=0.8):
    t = t_(d)
    f = 40 + 180 * (t / d) ** 0.6
    return np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, t / 0.05) * np.exp(-np.maximum(0, t - d * 0.7) / 0.1) * 0.5

def snare():
    d = 0.22
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 2500, 1800, q=0.9, blocks=6) * np.exp(-t / 0.06)
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04)
    return (n * 1.6 + body * 0.6)

def drone(d, base=55.0):
    t = t_(d)
    y = np.zeros(len(t))
    for k, (m, dt) in enumerate([(1, 0), (1, 0.006), (1.5, -0.004), (2.0, 0.003), (2.13, 0)]):  # minor-2nd rub on top
        y += saw(base * m, d, dt, 10) * (0.7 if k < 3 else 0.35)
    y = lp_fast(y, 420)
    sw = 0.6 + 0.4 * np.sin(2 * np.pi * 0.35 * t)
    return y * sw * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 0.15) * 0.18

def heartbeat():
    d = 0.5
    t = t_(d)
    def thump(o, g):
        tt = np.clip(t - o, 0, None)
        return np.sin(2 * np.pi * (48 + 30 * np.exp(-tt / 0.03)) * tt) * np.exp(-tt / 0.09) * (t >= o) * g
    return np.tanh(2 * (thump(0, 1.0) + thump(0.16, 0.7)))

def clock_tick(hi=True):
    d = 0.04
    t = t_(d)
    return (np.sin(2 * np.pi * (3200 if hi else 2400) * t) * 0.5 + hp_fast(rng.standard_normal(len(t)), 2500) * 0.5) * np.exp(-t / 0.005)

def key_click():
    d = 0.035
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 3800, 2600, q=1.5, blocks=4)
    thock = np.sin(2 * np.pi * (300 + 80 * rng.random()) * t) * np.exp(-t / 0.008)
    return (n * np.exp(-t / 0.006) * 1.2 + thock * 0.4)

def typewriter():
    d = 0.09
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 2200, 1200, q=1.0, blocks=4) * np.exp(-t / 0.012)
    clunk = np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.02)
    return n * 1.8 + clunk * 0.7

def ding():
    t = t_(1.2)
    return (np.sin(2 * np.pi * 2093 * t) + 0.4 * np.sin(2 * np.pi * 5230 * t)) * np.exp(-t / 0.35) * 0.4

def zap(d=0.5):
    t = t_(d)
    f = 3000 * np.exp(-t / 0.08) + 200
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
    cr = hp_fast(rng.standard_normal(len(t)), 4000) * (rng.random(len(t)) > 0.97) * np.exp(-t / 0.2) * 3
    return y * 0.6 + cr

def scratch(d=0.35):
    t = t_(d)
    # vinyl scratch: noise + tone through a fast back-and-forth pitch wobble
    w = np.sin(2 * np.pi * 7 * t)
    f = 600 + 900 * w
    tone = np.sin(2 * np.pi * np.cumsum(np.abs(f)) / SR)
    n = bp_sweep(rng.standard_normal(len(t)), 900, 2600, q=1.5, blocks=12)
    return (tone * 0.5 + n) * np.abs(w) ** 0.5 * np.exp(-t / 0.25)

def tape_stop(d=0.45):
    t = t_(d)
    f = 220 * (1 - t / d) ** 2 + 20
    return np.tanh(2 * saw(1, d, 0, 1) * 0) + np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - t / d) * 0.6

# ---------- harmony ----------
def hz(n):
    return 440 * 2 ** ((n - 69) / 12)
MINOR = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
MAJOR = [[48, 52, 55, 59], [55, 59, 62], [57, 60, 64], [53, 57, 60, 64]]
BASS_MIN = [45, 41, 36, 43]
BASS_MAJ = [36, 43, 45, 41]

def beats(a, b, step=BEAT):
    x = a
    while x < b - 1e-6:
        yield round(x, 4)
        x += step

def gap(a, b, fade=0.02):
    g0, g1 = int(a * SR), int(b * SR)
    f = np.linspace(1, 0, int(fade * SR))
    L[g0 - len(f):g0] *= f; R[g0 - len(f):g0] *= f
    L[g0:g1] = 0; R[g0:g1] = 0

def pads(a, b, chords, bright, g=1.0):
    st = a; k = 0
    while st < b - 1e-6:
        d = min(2.0, b - st)
        ch = chords[k % len(chords)]
        add(pad_chord([hz(n + 12) for n in ch], d + 0.1, bright), st, g, -0.25)
        add(pad_chord([hz(n) for n in ch], d + 0.1, bright * 0.8), st, g * 0.8, 0.25)
        st += 2.0; k += 1

# ===== 1. cold open 0-10 =====
add(tape_start(0.7), 0.0, 0.5)
add(projector(2.1), 0.0, 0.35)
add(boom(), 0.05, 0.35)
pads(0.0, 2.0, MINOR, 400, 0.6)
for b in beats(0.0, 2.0, 1.0):
    add(kick(), b, 0.35)
add(riser(1.4, 300, 6000), 0.6, 0.35)
add(whoosh(0.5, up=True), 1.62, 0.5)
# montage 2-8
pads(2.0, 8.0, MINOR, 900, 0.85)
for b in beats(2.0, 7.0):
    add(kick(), b, 0.85)
for b in beats(2.25, 7.0):
    add(hat(), b, 0.13, 0.3)
for b in beats(3.0, 7.0, 1.0):
    add(clap(), b, 0.45)
for b in beats(2.0, 7.0, 0.25):
    add(bass_note(hz(BASS_MIN[int(b // 2) % 4]), 0.22), b, 0.3)
for bar_t, w in ((2.0, 1.0), (3.0, 0.9), (4.0, 1.1), (5.5, 1.2)):  # word slams
    add(kick(big=True), bar_t, 0.55 * w)
    add(crash(), bar_t, 0.16)
for st in (3.2, 5.2):
    add(riser(0.8, 400, 6000), st, 0.25)
# snare roll on quarter-beat cuts 7-8
for k, b in enumerate(beats(7.0, 8.0, 0.125)):
    add(snare(), b, 0.25 + 0.04 * k)
for b in beats(7.0, 8.0, 0.25):
    add(kick(), b, 0.7)
add(riser(1.0, 500, 9000), 7.0, 0.45)
# camera roll 8-10: filtered, hollow
pads(8.0, 10.0, [[57, 60, 64], [53, 57, 60]], 350, 0.9)
add(boom(), 8.0, 0.55)
add(whoosh(1.6, up=False), 8.0, 0.3)
add(kick(big=True), 9.0, 0.35)
for k in range(10):
    add(blip(1400 - 60 * k, 0.05), 8.1 + k * 0.17, 0.05, (k % 5 - 2) / 2.5)

# ===== 2. the wall 10-15 =====
add(drone(5.0, 55.0), 10.0, 1.0, -0.1)
add(drone(5.0, 82.4), 10.0, 0.45, 0.2)
for b in beats(10.0, 15.0, 1.0):
    add(heartbeat(), b, 0.55)
for k, b in enumerate(beats(10.0, 12.5)):
    add(clock_tick(k % 2 == 0), b, 0.22, 0.35)
for k, b in enumerate(beats(12.5, 13.5, 1 / 12)):  # spinning clock: frantic ticks
    add(clock_tick(k % 2 == 0), b, 0.16, 0.35)
for k, b in enumerate(beats(13.5, 15.0)):
    add(clock_tick(k % 2 == 0), b, 0.2, 0.35)
add(riser(2.0, 120, 2400), 12.9, 0.3)
add(whoosh(0.55, up=False), 14.45, 0.45)   # the suck into silence
gap(15.0, 16.0)

# ===== 3. spark 16-18 =====
add(zap(0.6), 16.0, 0.6)
add(shimmer(1.2, 987.8), 16.05, 0.45)
for k in range(10):
    add(blip(1760 + 160 * (k % 4), 0.04), 16.1 + k * 0.04, 0.05, (k % 7 - 3) / 3.5)
add(kick(big=True), 16.6, 0.4)
add(shimmer(1.0, 1318.5), 16.6, 0.4)
add(boom(), 17.0, 0.4)
add(riser(0.95, 200, 11000), 17.0, 0.6)
add(whoosh(0.4, up=True), 17.55, 0.4)
gap(17.92, 18.0, 0.01)

# ===== 4. transformations 18-36 =====
pads(18.0, 36.0, MINOR, 1400, 0.9)
for b in beats(18.0, 36.0):
    add(kick(), b, 0.92)
for b in beats(18.5, 36.0, 1.0):
    add(clap(), b, 0.55)
for b in beats(18.25, 36.0):
    add(hat(open_=(int(b * 2) % 4 == 3)), b, 0.17, 0.35)
for b in beats(18.125, 36.0, 0.25):
    add(hat(), b, 0.06, -0.4)
for b in beats(18.0, 36.0, 0.25):
    add(bass_note(hz(BASS_MIN[int(b // 2) % 4]), 0.22), b, 0.36)
add(kick(big=True), 18.0, 1.0); add(boom(), 18.0, 0.9); add(crash(), 18.0, 0.6)
PROMPTS = [(18.05, 18.62, 18.75), (21.05, 21.6, 21.75), (24.05, 24.62, 24.75), (27.05, 27.4, 27.5), (29.05, 29.6, 29.75), (31.55, 32.12, 32.25)]
for a, b, enter in PROMPTS:
    n = int((b - a) / 0.034)
    for k in range(n):
        add(key_click(), a + k * 0.034 + 0.006 * ((k * 7) % 3), 0.22, 0.25)
    add(blip(520, 0.1), enter, 0.35)
    add(whoosh(0.45, up=True), enter - 0.05, 0.45)
for c in (21.0, 24.0, 27.0, 29.0, 31.5, 34.0):
    add(whoosh(0.4, up=True), c - 0.32, 0.45)
    add(crash(), c, 0.16)
# skate: slow-mo swell during the ramp
add(riser(0.9, 300, 3000), 19.0, 0.2)
# tiktok stickers
for i, at in enumerate([25.3, 25.6, 25.95, 26.25, 26.5]):
    add(blip(784 + 110 * i, 0.08), at, 0.22, (-0.6 + 0.3 * i))
# real-output chip
add(shimmer(0.8, 1318.5), 27.55, 0.3)
# concert: scratch + glitch
add(scratch(0.38), 29.72, 0.6)
add(glitch(0.35), 30.5, 0.6)
add(glitch(0.25), 31.0, 0.4)
# rocket: telemetry ticks
for k in range(22):
    add(tick(), 32.3 + k * 0.075, 0.1, 0.3)
add(blip(1046.5, 0.1), 32.9, 0.25)
# giant-word slams 34-35.5
for i, at in enumerate([34.0, 34.5, 35.0, 35.5]):
    add(kick(big=True), at, 0.6)
    add(boom(), at, 0.3 + 0.05 * i)
    add(crash(), at, 0.12)

# ===== 5. climax 36-40 =====
pads(36.0, 40.0, MINOR, 2200, 1.0)
for b in beats(36.0, 38.0, 0.25):
    add(kick(), b, 0.85)
for b in beats(38.0, 39.5, 0.125):
    add(kick(), b, 0.5 + 0.3 * (b - 38.0) / 1.5)
    add(snare(), b, 0.15 + 0.25 * (b - 38.0) / 1.5)
for b in beats(36.0, 39.5, 0.25):
    add(bass_note(hz(BASS_MIN[int(b // 2) % 4]), 0.2), b, 0.36)
for b in beats(36.0, 39.5, 0.125):
    add(hat(), b, 0.1, 0.3)
add(riser(3.4, 200, 12000), 36.1, 0.65)
add(kick(big=True), 39.5, 1.0); add(boom(), 39.5, 1.0); add(crash(), 39.5, 0.7)
add(shimmer(0.5, 1760), 39.5, 0.4)
gap(39.985, 41.75, 0.012)

# ===== 6. twist 40-47.5 =====
for k in range(15):  # "One more thing."  typed 40.4-41.2
    add(typewriter(), 40.4 + k * 0.055 + 0.01 * ((k * 5) % 3), 0.32, 0.1)
add(ding(), 41.3, 0.35)
# TAPE REWIND: the film's own score (0-40 s) reversed at ~27x, plus hiss and wow
src_a, src_b = 0, int(40.0 * SR)
rev = (L[src_a:src_b] + R[src_a:src_b])[::-1] * 0.5
d_rw = 1.5
idx = np.linspace(0, len(rev) - 1, int(d_rw * SR))
rw = np.interp(idx, np.arange(len(rev)), rev)
t = t_(d_rw)
rw = hp_fast(rw, 300) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t))
hiss = hp_fast(rng.standard_normal(len(t)), 3000) * 0.12
env = np.minimum(1, t / 0.08) * np.minimum(1, (d_rw - t) / 0.06)
add((rw * 1.4 + hiss) * env, 41.75, 0.75)
add(tape_stop(0.3), 41.72, 0.4)
add(glitch(0.3), 41.75, 0.5)
add(scratch(0.3), 43.0, 0.35)
# editor lands
add(kick(big=True), 43.25, 0.6); add(boom(), 43.25, 0.4)
pads(43.25, 47.4, [[48, 52, 55, 59], [45, 48, 52, 55]], 900, 0.7)
for b in beats(44.0, 47.0, 1.0):
    add(kick(), b, 0.35)
add(boom(), 44.0, 0.7); add(crash(), 44.0, 0.35); add(shimmer(1.4, 1318.5), 44.0, 0.5)
add(blip(1046.5, 0.1), 45.2, 0.25); add(blip(1318.5, 0.1), 45.3, 0.22)
add(whoosh(0.5, up=False), 46.55, 0.6)
add(scratch(0.25), 46.6, 0.35)
add(riser(0.7, 400, 9000), 46.75, 0.4)
gap(47.42, 47.5, 0.01)

# ===== 7. FLIP + end card 47.5-52 =====
F = 47.5
add(kick(big=True), F, 1.0); add(boom(), F, 0.85); add(crash(), F, 0.6)
add(shimmer(2.0, 1318.5), F + 0.9, 0.8)
pads(F, 52.0, MAJOR, 1800, 1.0)
for b in beats(F + 1.0, 51.5, 1.0):
    add(kick(), b, 0.6)
for b in beats(F + 2.0, 51.5, 2.0):
    add(clap(), b, 0.4)
for b in beats(F + 0.5, 51.5):
    add(hat(), b, 0.1, 0.3)
for b in beats(F, 51.5, 0.5):
    add(bass_note(hz(BASS_MAJ[int((b - F) // 2) % 4]), 0.4), b, 0.24)
add(blip(659, 0.14), 50.1, 0.4)
add(whoosh(0.4, up=True), 50.7, 0.3)
add(shimmer(1.2, 1760), 50.9, 0.35)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.1) / 1.1
fo = int(0.8 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
raw = os.path.join(TMP, "track-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"): p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "era-remarkable.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), wav_out], check=True)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
