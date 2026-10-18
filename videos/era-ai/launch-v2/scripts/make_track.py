#!/usr/bin/env python3
"""ERA AI launch v2 — synthesised 120 BPM track (numpy only), mixed to -14 LUFS / -1 dBTP with ffmpeg.

Every visual cut lands on this grid: 1 beat = 0.5 s, 1 bar = 2 s. Cue sheet (seconds) = STORYBOARD.md:
  0.0 cold open (void card, ring swoosh)   0.5/1.0/1.5 word hits   2.6-3.6 riser   3.45 zoom whoosh
  4.0 pain groove, tag pops 4.5-6.5, glitch shake 6.55, collapse whoosh, silence 7.35-7.5
  7.5 SPARK boom+crash, twinkles, 8.6 mark fill hit, riser -> 9.5
  9.5 prompt groove + bass, typing 10.0-11.25, 11.5 send
  12-33 full groove; whoosh into every cut (15, 18, 20.5, 21.5, 24.5, 27.5, 28.5, 30.5, 33); pops on pills/clicks/chat
  33-36.5 proof (half-time, counter ticks)   36.5 twist: typing, 37.5 answer hit, riser, silence 39.35-39.5
  39.5 FLIP HIT (dark -> cream), C major   41.0 logo shimmer   42.5 pill pop   43.5 morph swish   44.0 last kick   fade -> 45
Usage: python3 scripts/make_track.py   (writes assets/audio/era-v2-track.wav)
"""
import os, subprocess, json, wave
import numpy as np

SR = 48000
DUR = 45.0
N = int(SR * DUR)
BEAT = 0.5
rng = np.random.default_rng(7)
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
FLIP = 39.5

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

# ---- pads (airy, filtered dark -> open) ----
for bar in range(20):
    st = bar * 2.0
    if st >= FLIP - 2 + 1e-6 and st < FLIP:
        d = FLIP - 0.15 - st
    else:
        d = 2.0
    if st >= FLIP:
        break
    ch = MINOR[bar % 4]
    bright = 500 if st < 4 else (800 if st < 9.5 else (1200 if st < 33 else 700))
    g = 0.7 if st < 4 else 0.85
    add(pad_chord([hz(n + 12) for n in ch], d + 0.1, bright), st, g, -0.25)
    add(pad_chord([hz(n) for n in ch], d + 0.1, bright * 0.8), st, g * 0.8, 0.25)
for k, st in enumerate([FLIP, 41.5, 43.5]):
    ch = MAJOR[k % 4]
    d = 2.0 if st < 43.5 else 1.5
    add(pad_chord([hz(n + 12) for n in ch], d + 0.1, 1800), st, 1.0, -0.25)
    add(pad_chord([hz(n) for n in ch], d + 0.1, 1500), st, 0.85, 0.25)
# airy top layer (high, soft) across the dark half
for bar in range(0, 19):
    st = bar * 2.0
    ch = MINOR[bar % 4]
    add(pad_chord([hz(n + 24) for n in ch], 2.1, 2600), st, 0.25, 0.0)

# ---- 1. cold open 0-4 ----
add(whoosh(1.4, up=True), 0.0, 0.35)
add(boom(), 0.0, 0.45)
for i, at in enumerate([0.5, 1.0, 1.5]):
    add(kick(big=(i == 2)), at, 0.75)
    add(blip(660 * (1.0, 1.26, 1.5)[i], 0.1), at, 0.22, (-0.4, 0.4, 0.0)[i])
for b in beats(2.0, 3.6):
    add(kick(), b, 0.6)
for b in beats(2.25, 3.6):
    add(hat(), b, 0.12, 0.3)
add(shimmer(1.2, 987.8), 1.5, 0.35)
add(riser(1.0, 400, 7000), 2.6, 0.4)
add(whoosh(0.5, up=True), 3.45, 0.5)

# ---- 2. pain 4-7.5 ----
for b in beats(4.0, 6.95):
    add(kick(), b, 0.85)
for b in beats(4.5, 6.95, 1.0):
    add(clap(), b, 0.55)
for b in beats(4.0, 6.95, 0.125):
    add(hat(), b, 0.05 + 0.08 * (b - 4.0) / 3.0, 0.35)
for b in beats(4.0, 6.95, 0.25):
    add(tick(), b, 0.1, -0.3)
for i, at in enumerate([4.5, 5.0, 5.5, 6.0, 6.5]):
    add(blip(520 + 70 * i, 0.08), at, 0.2, (-0.6 + 0.3 * i))
for b in beats(4.0, 6.95, 0.25):
    bar = int(b // 2)
    add(bass_note(hz(BASS_MIN[bar % 4]), 0.2), b, 0.28)
add(glitch(0.42), 6.55, 0.7)
add(whoosh(0.45, up=False), 6.95, 0.5)
add(riser(0.9, 300, 5000), 6.45, 0.3)
gap(7.35, 7.5)

# ---- 3. spark 7.5-9.5 ----
add(boom(), 7.5, 0.9)
add(crash(), 7.5, 0.4)
for k in range(12):
    add(blip(1760 + 140 * (k % 5), 0.05), 7.52 + k * 0.035, 0.06, (k % 7 - 3) / 3.5)
add(blip(1320, 0.14), 7.98, 0.3)
add(shimmer(1.0, 987.8), 8.12, 0.5)
add(kick(big=True), 8.6, 0.7)
add(shimmer(1.2, 1318.5), 8.6, 0.45)
add(riser(0.7, 500, 8000), 8.8, 0.45)
add(whoosh(0.4, up=True), 9.15, 0.4)

# ---- 4. prompt 9.5-12 + 5. full groove 12-33 ----
for b in beats(9.5, 33.0):
    add(kick(), b, 0.9)
for b in beats(10.0, 33.0, 1.0):
    add(clap(), b, 0.58)
for b in beats(9.75, 33.0):
    add(hat(open_=(int(b * 2) % 4 == 3)), b, 0.18, 0.35)
for b in beats(12.125, 33.0, 0.25):
    add(hat(), b, 0.07, -0.4)
for b in beats(9.5, 33.0, 0.25):
    bar = int(b // 2)
    if (int(b * 4) % 2) == 0 or b >= 12:
        add(bass_note(hz(BASS_MIN[bar % 4]), 0.22), b, 0.34)
add(crash(), 9.5, 0.3)
for k in range(50):  # typing
    add(tick(), 10.0 + k * 0.025, 0.1, 0.2)
add(blip(520, 0.12), 11.5, 0.45)
add(kick(big=True), 11.5, 0.3)
# whoosh into every cut
for c in (12.0, 15.0, 18.0, 20.5, 21.5, 24.5, 27.5, 28.5, 30.5, 33.0):
    add(whoosh(0.4, up=True), c - 0.3, 0.5)
    add(crash(), c, 0.14)
for c in (20.5, 27.5):  # giant-word slams
    add(kick(big=True), c, 0.45)
    add(boom(), c, 0.3)
add(shimmer(0.9, 1318.5), 13.48, 0.4)  # the ERA wipe in the footage
for i, at in enumerate([15.5, 16.0, 16.5, 17.0]):  # pills
    add(blip(784 + 98 * i, 0.08), at, 0.2, (-0.6 + 0.4 * i))
for k in range(26):  # counter ticks 0 -> 1,284
    add(tick(), 18.7 + 1.4 * (1 - (1 - k / 26) ** 2), 0.12, 0.3)
for at in (21.99, 22.9, 23.86):  # cursor clicks on looks
    add(tick(), at, 0.35, 0.2); add(blip(1046.5, 0.06), at, 0.12, 0.2)
for k in range(36):  # chat typing
    add(tick(), 24.7 + k * 0.015, 0.08, 0.3)
add(blip(620, 0.1), 25.35, 0.35)
add(blip(1318.5, 0.1), 25.7, 0.25); add(blip(1760, 0.12), 25.78, 0.22)
for i, at in enumerate([28.95, 29.17, 29.39]):
    add(blip(880 * (1.0, 1.25, 1.5)[i], 0.08), at, 0.2)
add(blip(1760, 0.14), 29.7, 0.25)
add(whoosh(0.5, up=True), 30.7, 0.35)
for i, at in enumerate([31.1, 31.22]):
    add(blip(980 + 120 * i, 0.08), at, 0.22, (-0.3, 0.5)[i])

# ---- 6. proof 33-36.5 (half-time) ----
for b in beats(33.0, 36.4, 1.0):
    add(kick(), b, 0.8)
for b in beats(34.0, 36.4, 2.0):
    add(clap(), b, 0.5)
for b in beats(33.0, 36.4, 0.25):
    add(hat(), b, 0.08, 0.3)
for b in beats(33.4, 35.7, 0.0625):
    add(tick(), b, 0.05, -0.2)
for b in beats(33.0, 36.4, 0.5):
    bar = int(b // 2)
    add(bass_note(hz(BASS_MIN[bar % 4]), 0.4), b, 0.28)
add(blip(1318.5, 0.12), 34.5, 0.3); add(blip(1760, 0.14), 34.58, 0.25)
add(kick(big=True), 35.0, 0.45)
add(whoosh(0.4, up=True), 36.2, 0.4)

# ---- 7. twist 36.5-39.5 ----
add(boom(), 36.5, 0.4)
for k in range(24):
    add(tick(), 36.6 + k * 0.031, 0.12, 0.2)
add(kick(big=True), 37.5, 0.85)
add(boom(), 37.5, 0.6)
add(crash(), 37.5, 0.3)
for b in beats(38.0, 39.3, 0.25):
    add(kick(), b, 0.25 + 0.35 * (b - 38.0) / 1.3)
add(riser(1.8, 250, 10000), 37.55, 0.6)
gap(39.35, FLIP)

# ---- 8. FLIP + outro 39.5-45 ----
add(kick(big=True), FLIP, 1.0)
add(boom(), FLIP, 0.85)
add(crash(), FLIP, 0.7)
add(whoosh(0.35, up=False), FLIP, 0.35)
for b in beats(40.5, 44.0, 1.0):
    add(kick(), b, 0.7)
for b in beats(41.5, 44.0, 2.0):
    add(clap(), b, 0.42)
for b in beats(40.0, 44.0):
    add(hat(), b, 0.11, 0.3)
for k in range(3):
    add(tick(), 40.6 + k * 0.12, 0.25)
add(shimmer(2.0, 1318.5), 41.0, 0.85)
add(blip(784, 0.1), 41.5, 0.2)
add(blip(659, 0.14), 42.5, 0.4)
add(whoosh(0.4, up=True), 43.3, 0.3)
add(shimmer(1.4, 1760), 43.5, 0.35)
add(kick(big=True), 44.0, 0.5)
for b in beats(FLIP, 44.0, 0.5):
    bar = int((b - FLIP) // 2)
    add(bass_note(hz(BASS_MAJ[bar % 4]), 0.4), b, 0.25)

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
wav_out = os.path.join(OUT_DIR, "era-v2-track.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), wav_out], check=True)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
