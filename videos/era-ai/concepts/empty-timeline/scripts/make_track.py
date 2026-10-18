#!/usr/bin/env python3
"""ERA AI - THE EMPTY TIMELINE - synthesised 120 BPM track (numpy), mixed to -14 LUFS / -1 dBTP with ffmpeg.
Instruments adapted from ../../launch-v2/scripts/make_track.py. Block-landing snaps are read from the BLOCKS JSON in
compositions/scenes/s1-world.html, so every visual landing has a sound on the same frame.
Cue sheet (s): 0-7 room tone + ticking playhead | 3.7 fall, 4.0 THUD (clip drops) | 6.0 riser, 6.4 streak, 7.0 IMPACT + groove
  7-17 groove, snaps per block, tings per keyframe diamond, card pops 9.0/14.0 | 15.5 riser -> 17.0 CRESCENDO | 18.5 riser, 19.2 suck
  19.5 HIT (preview window) groove | 21.1 fold whoosh | 23.0 riser, 23.3 suck | 23.5 breakdown, lanes, 23.9 fold, 24.3 LOGO SHIMMER
  24.88-25.0 silence | 25.0 FLIP HIT (C major) | 25.7 letters, 26.0 AI pop, 27.0 pill, 28.2 morph | 29.0 last kick, fade -> 30
"""
import os, subprocess, json, wave
import numpy as np

SR = 48000
DUR = 30.0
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


# ---------- harmony ----------
def hz(n):
    return 440 * 2 ** ((n - 69) / 12)

MINOR = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
MAJOR = [[48, 52, 55, 59], [55, 59, 62], [57, 60, 64], [53, 57, 60, 64]]  # Cmaj7 G Am Fadd9
BASS_MIN = [45, 41, 36, 43]
BASS_MAJ = [36, 43, 45, 41]
FLIP = 25.0

def beats(a, b, step=BEAT):
    x = a
    while x < b - 1e-6:
        yield round(x, 4)
        x += step

def gap(a, b):
    g0, g1 = int(a * SR), int(b * SR)
    f = np.linspace(1, 0, int(0.025 * SR))
    L[g0 - len(f):g0] *= f; R[g0 - len(f):g0] *= f
    L[g0:g1] = 0; R[g0:g1] = 0


import re as _re
_html = open(os.path.join(ROOT, "compositions", "scenes", "s1-world.html")).read()
BLOCKS = json.loads(_html[_html.index("/*BLOCKS*/") + 10 : _html.index("/*BLOCKS-END*/")])
KF = [round(12.0 + 0.125 * k, 3) for k in range(16)] + [round(15.0 + 0.25 * k, 3) for k in range(7)]

def pink(d, fc=500):
    return lp_fast(rng.standard_normal(int(SR * d)), fc)

def snap(freq):
    d = 0.12
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 3200, 2200, q=1.5, blocks=6) * np.exp(-t / 0.008) * 1.6
    b = blip(freq, 0.09) * 0.6
    n[: len(b)] += b
    return n

def ting(freq):
    t = t_(0.35)
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.01 * t)) * np.exp(-t / 0.09)

def thud():
    d = 1.6
    t = t_(d)
    f = 32 + 70 * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.45)
    knock = lp_fast(rng.standard_normal(len(t)), 900) * np.exp(-t / 0.03) * 2.5
    return np.tanh(2.0 * (y + knock))

def drone(d, f0=55):
    t = t_(d)
    y = np.sin(2 * np.pi * f0 * t) + 0.5 * np.sin(2 * np.pi * f0 * 1.5 * t + 0.3) + 0.25 * np.sin(2 * np.pi * f0 * 2.003 * t)
    return y * np.minimum(1, t / 1.0) * np.minimum(1, (d - t) / 0.3)

def groove(a, b, clap_on=True, hats16=False, bassg=0.32, kickg=0.9):
    for x in beats(a, b):
        add(kick(), x, kickg)
    if clap_on:
        for x in beats(a + 0.5, b, 1.0):
            add(clap(), x, 0.55)
    for x in beats(a + 0.25, b):
        add(hat(open_=(int(round(x * 4)) % 8 == 7)), x, 0.17, 0.35)
    if hats16:
        for x in beats(a, b, 0.125):
            add(hat(), x, 0.05, -0.4)
    for x in beats(a, b, 0.25):
        bar = int(x // 2)
        add(bass_note(hz(BASS_MIN[bar % 4]), 0.22), x, bassg)

# ---- 0-7 near-silence: room tone, low drone, ticking playhead ----
add(pink(7.2, 400), 0.0, 0.05)
add(drone(7.1, 55), 0.0, 0.05)
for k in range(14):
    at = k * 0.5
    add(tick(), at, 0.32 if k % 2 == 0 else 0.12, 0.15)
    if k % 2 == 0:
        add(blip(2637, 0.04), at, 0.05, 0.15)
for i, at in enumerate([0.5, 0.68, 1.0, 1.18]):
    add(blip(880 * (1, 1.12, 1.33, 1.5)[i], 0.07), at, 0.07, (-0.3, 0.3, -0.2, 0.2)[i])
add(whoosh(1.0, up=False), 2.6, 0.12)
add(whoosh(0.34, up=False), 3.66, 0.35)
# 4.0 THUD
add(thud(), 4.0, 1.0)
add(kick(big=True), 4.0, 0.6)
add(crash(), 4.0, 0.1)
for i in range(4):
    add(blip(660 * (1, 1.12, 1.26, 1.5)[i], 0.07), 4.45 + 0.14 * i, 0.08)
# dark pad creeping in
add(pad_chord([hz(n) for n in MINOR[0]], 3.0, 450), 4.0, 0.6, -0.2)
add(pad_chord([hz(n + 12) for n in MINOR[0]], 3.0, 600), 4.0, 0.35, 0.2)
add(riser(1.0, 300, 7000), 6.0, 0.45)
add(whoosh(0.62, up=True), 6.4, 0.6)
gap(6.97, 7.0)

# ---- 7.0 IMPACT + groove 7-17 ----
add(kick(big=True), 7.0, 1.0)
add(boom(), 7.0, 0.8)
add(crash(), 7.0, 0.5)
groove(7.0, 17.0, hats16=False)
for x in beats(10.0, 17.0, 0.125):
    add(hat(), x, 0.045, -0.4)
for bar in range(5):
    st = 7.0 + bar * 2.0
    ch = MINOR[bar % 4]
    add(pad_chord([hz(n + 12) for n in ch], 2.1, 1200), st, 0.8, -0.25)
    add(pad_chord([hz(n) for n in ch], 2.1, 900), st, 0.65, 0.25)
SNAPF = {"CC": 1568.0, "V2": 1174.7, "V1": 784.0}
for b in BLOCKS:
    if b["k"] == "grade":
        add(whoosh(0.25, up=True), b["t"] - 0.08, 0.18, 0.3)
        add(blip(2093, 0.06), b["t"], 0.1, 0.3)
    else:
        add(snap(SNAPF[b["tr"]]), b["t"], 0.3, {"CC": -0.35, "V2": 0.35, "V1": 0.0}[b["tr"]])
for k, t in enumerate(KF):
    add(ting((2637, 3136, 3520, 2794)[k % 4]), t, 0.07, (k % 5 - 2) / 3)
for at in (9.0, 14.0):  # floating preview cards
    add(whoosh(0.35, up=True), at - 0.1, 0.4, 0.5)
    add(blip(1318.5, 0.1), at + 0.3, 0.2, 0.5)
for at in (10.3, 15.3):
    add(whoosh(0.3, up=False), at, 0.3, 0.5)
for i, at in enumerate([7.1, 7.5, 10.0, 10.5, 12.0]):  # pills
    add(blip(988 + 110 * i, 0.07), at + 0.02, 0.12, -0.6)
for at in (10.5, 12.2, 15.6):  # monitor cuts
    add(tick(), at, 0.25, -0.5)
add(whoosh(0.4, up=True), 10.9, 0.25, -0.5)
add(riser(1.5, 250, 9000), 15.5, 0.55)
for x in beats(16.5, 17.0, 0.0625):
    add(kick(), x, 0.2 + 0.4 * (x - 16.5) / 0.5)

# ---- 17.0 CRESCENDO, top-down 17-19.5 ----
add(kick(big=True), 17.0, 1.0)
add(boom(), 17.0, 0.9)
add(crash(), 17.0, 0.6)
add(pad_chord([hz(n + 12) for n in MINOR[2]], 2.5, 2000), 17.0, 1.0, -0.25)
add(pad_chord([hz(n) for n in MINOR[2]], 2.5, 1600), 17.0, 0.8, 0.25)
for x in (18.0,):
    add(kick(), x, 0.8)
for x in beats(17.0, 19.0, 0.25):
    add(hat(), x, 0.08, 0.3)
add(clap(), 18.5, 0.5)
for i, f in enumerate([1318.5, 1661.2, 1975.5]):
    add(blip(f, 0.12), 17.5 + i * 0.2, 0.16)
add(shimmer(1.0, 1318.5), 17.9, 0.25)
add(riser(1.0, 400, 9000), 18.5, 0.5)
add(whoosh(0.3, up=False), 19.2, 0.6)
gap(19.44, 19.5)

# ---- 19.5 HIT: preview window, groove 19.5-23.0 ----
add(kick(big=True), 19.5, 1.0)
add(boom(), 19.5, 0.6)
add(crash(), 19.5, 0.45)
groove(19.5, 23.0, hats16=True)
for bar in range(2):
    st = 19.5 + bar * 2.0
    ch = MINOR[(bar + 2) % 4]
    add(pad_chord([hz(n + 12) for n in ch], 2.1, 1400), st, 0.8, -0.25)
    add(pad_chord([hz(n) for n in ch], 2.1, 1000), st, 0.6, 0.25)
add(shimmer(0.8, 1318.5), 20.2, 0.25)  # the wipe inside f02
add(whoosh(0.5, up=True), 20.9, 0.5)
add(blip(1046.5, 0.08), 21.5, 0.25)
add(kick(big=True), 21.6, 0.4)
add(blip(784, 0.1), 21.6, 0.18)
add(blip(1174.7, 0.1), 21.95, 0.2)
add(riser(0.5, 500, 8000), 23.0, 0.35)
add(whoosh(0.25, up=False), 23.25, 0.5)

# ---- 23.5 breakdown: lanes -> logo ----
add(boom(), 23.5, 0.35)
add(whoosh(0.3, up=True), 23.48, 0.35)
for i in range(4):
    add(blip(523.3 * (1, 1.25, 1.5, 2)[i], 0.12), 23.52 + i * 0.035, 0.12, (-0.4, -0.1, 0.1, 0.4)[i])
add(pad_chord([hz(n + 12) for n in MAJOR[3]], 1.4, 1800), 23.5, 0.7)
add(whoosh(0.4, up=False), 23.82, 0.35)
add(kick(big=True), 24.33, 0.45)
add(shimmer(1.6, 1318.5), 24.33, 0.9)
add(shimmer(1.2, 2637.0), 24.42, 0.25)
gap(24.88, FLIP)

# ---- 25.0 FLIP + outro ----
add(kick(big=True), FLIP, 1.0)
add(boom(), FLIP, 0.8)
add(crash(), FLIP, 0.65)
for k, st in enumerate([FLIP, 27.0]):
    ch = MAJOR[k % 4]
    add(pad_chord([hz(n + 12) for n in ch], 2.1, 1800), st, 1.0, -0.25)
    add(pad_chord([hz(n) for n in ch], 2.1, 1500), st, 0.8, 0.25)
add(pad_chord([hz(n + 12) for n in MAJOR[0]], 1.1, 1500), 29.0, 0.8)
for x in beats(26.0, 29.0, 1.0):
    add(kick(), x, 0.7)
for x in beats(27.0, 29.0, 2.0):
    add(clap(), x + 0.5, 0.4)
for x in beats(25.5, 29.0):
    add(hat(), x + 0.25, 0.1, 0.3)
for x in beats(FLIP, 29.0, 0.5):
    bar = int((x - FLIP) // 2)
    add(bass_note(hz(BASS_MAJ[bar % 4]), 0.4), x, 0.24)
for i in range(3):
    add(blip(784 * (1, 1.26, 1.5)[i], 0.07), 25.7 + 0.08 * i, 0.12)
add(blip(1568, 0.12), 26.0, 0.25)
add(shimmer(1.2, 1760), 26.0, 0.3)
add(blip(659, 0.14), 27.0, 0.4)
add(blip(988, 0.08), 27.25, 0.2)
add(whoosh(0.5, up=True), 27.9, 0.2)
add(whoosh(0.4, up=True), 28.15, 0.3)
add(blip(1318.5, 0.1), 28.42, 0.25)
add(shimmer(1.4, 1760), 28.45, 0.3)
add(kick(big=True), 29.0, 0.5)
# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.1) / 1.1
fo = int(0.9 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
fi = int(0.01 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89

raw = os.path.join(TMP, "track-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())

p = subprocess.run(
    ["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
    capture_output=True, text=True)
js = p.stderr[p.stderr.rfind("{") : p.stderr.rfind("}") + 1]
m = json.loads(js)
af = ("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "era-timeline-track.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), wav_out], check=True)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
