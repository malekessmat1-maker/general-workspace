#!/usr/bin/env python3
"""WORDS THAT EDIT. synthesised 120 BPM track (numpy), mixed to -14 LUFS / <= -1 dBTP with ffmpeg.

The instruments are copied from ../../launch-v2/scripts/make_track.py. The arrangement is new and follows scripts/cues.py:
every keystroke in cues.TYPED / cues.CRESC becomes a key-click on the 16th-note grid, and every cues.HITS entry gets a whoosh in and a hit.
  0-3 intimate: cursor ticks + clicks + low pad      3.0 sub drop, groove enters
  5-20.5 groove (kick 4/4, clap 2&4, key clicks as the hats), whoosh+hit per transformation
  20.5-24.5 crescendo: 16th kicks in bar 2, riser 22.5 -> 24.5, hard stop      24.5-25.5 silence
  25.5-28.5 clicks over a soft pad   28.5 flip hit + major chord   29.0 logo shimmer   30.0 pill pop   31.0 morph swish   fade to 32
Usage: python3 scripts/make_track.py   (writes assets/audio/wte-track.wav)
"""
import os, subprocess, json, wave
import numpy as np

SR = 48000
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cues as CU
DUR = CU.DUR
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


# ---------- new instruments ----------
def keyclick(kind="key"):
    """mechanical key: bright click + plastic thock; spaces are deeper, enter is heavier."""
    d = 0.09
    t = t_(d)
    hi = bp_sweep(rng.standard_normal(len(t)), 3200 + rng.uniform(-500, 600), 2600, q=1.6, blocks=4) * np.exp(-t / 0.0045) * 2.2
    f0 = {"key": 210, "space": 130, "enter": 95}[kind] * rng.uniform(0.94, 1.06)
    thock = np.sin(2 * np.pi * f0 * t) * np.exp(-t / (0.018 if kind == "key" else 0.03))
    rel = np.zeros(len(t)); i = int(0.035 * SR)
    rel[i:] = hp_fast(rng.standard_normal(len(t) - i), 4000) * np.exp(-t[: len(t) - i] / 0.003) * 0.5
    return (hi + thock * (0.8 if kind == "key" else 1.2) + rel) * 0.9


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)

MINOR = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
MAJOR = [[48, 52, 55, 59], [53, 57, 60, 64], [55, 59, 62], [48, 52, 55, 59]]  # Cmaj7 Fadd9 G Cmaj7
BASS_MIN = [45, 41, 36, 43]
BASS_MAJ = [36, 41, 43, 36]
STOP, REL, FLIP = 24.5, 25.5, 28.5


def beats(a, b, step=BEAT):
    x = a
    while x < b - 1e-6:
        yield round(x, 4)
        x += step


def gap(a, b):
    g0, g1 = int(a * SR), int(b * SR)
    f = np.linspace(1, 0, int(0.02 * SR))
    L[g0 - len(f):g0] *= f; R[g0 - len(f):g0] *= f
    L[g0:g1] = 0; R[g0:g1] = 0

# ---- pads ----
for bar in range(13):  # 0 .. 26 (cut at STOP)
    st = bar * 2.0
    if st >= STOP:
        break
    d = min(2.0, STOP - 0.05 - st)
    ch = MINOR[bar % 4]
    bright = 420 if st < 3 else (1000 if st < 20.5 else 1700)
    g = 0.55 if st < 3 else 0.8
    add(pad_chord([hz(n + 12) for n in ch], d + 0.1, bright), st, g, -0.25)
    add(pad_chord([hz(n) for n in ch], d + 0.1, bright * 0.8), st, g * 0.8, 0.25)
    add(pad_chord([hz(n + 24) for n in ch], d + 0.1, 2600), st, 0.18 if st >= 3 else 0.1, 0.0)
# release pad (soft, before the flip): Fmaj7 -> G
add(pad_chord([hz(n + 12) for n in [53, 57, 60, 64]], 1.6, 650), 25.5, 0.5, -0.2)
add(pad_chord([hz(n + 12) for n in [55, 59, 62, 65]], 1.55, 750), 27.0, 0.55, 0.2)
# end-card pads (major, open)
for k, st in enumerate([FLIP, 30.5]):
    ch = MAJOR[k]
    d = 2.0 if k == 0 else 1.5
    add(pad_chord([hz(n + 12) for n in ch], d + 0.1, 2000), st, 1.0, -0.25)
    add(pad_chord([hz(n) for n in ch], d + 0.1, 1600), st, 0.85, 0.25)

# ---- key clicks: every typed glyph, on the grid ----
for t, ch, pid in CU.key_times():
    kind = "space" if ch == " " else "key"
    g = 0.42 if pid in ("t0", "r1", "r2") else 0.36
    if pid == "cresc":
        g = 0.3 + 0.12 * (t - 20.5) / 4.0
    add(keyclick(kind), t, g, rng.uniform(-0.35, 0.35))

# ---- 0-3: intimate ----
for b in beats(0.0, 1.0, 0.25):
    add(tick(), b, 0.05, 0.2)
add(kick(), 0.0, 0.35)
add(kick(), 2.0, 0.35)
add(riser(0.9, 300, 4000), 2.1, 0.22)
add(whoosh(0.4, up=True), 2.62, 0.35)

# ---- groove 3-20.5 ----
add(boom(), 3.0, 0.7); add(kick(big=True), 3.0, 0.9); add(crash(), 3.0, 0.25)
for b in beats(3.5, 5.0, 1.0):
    add(kick(), b, 0.6)
add(keyclick("enter"), 4.0, 0.6); add(blip(660, 0.12), 4.0, 0.3)
add(whoosh(0.5, up=True), 4.1, 0.25)
for b in beats(5.0, 20.5):
    add(kick(), b, 0.82)
for b in beats(5.5, 20.5, 1.0):
    add(clap(), b, 0.5)
for b in beats(5.25, 20.5, 0.5):
    add(hat(open_=(int(round(b * 4)) % 8 == 7)), b, 0.1, 0.4)
for b in beats(5.0, 20.5, 0.25):
    bar = int(b // 2)
    if int(round(b * 4)) % 2 == 0 or b >= 13:
        add(bass_note(hz(BASS_MIN[bar % 4]), 0.22), b, 0.3)

# ---- transformation hits ----
def hit(t, big=1.0):
    add(whoosh(0.42, up=True), t - 0.38, 0.45 * big)
    add(kick(big=True), t, 0.6 * big)
    add(crash(), t, 0.16 * big)

add(whoosh(0.5, up=True), 6.4, 0.4)                    # lift-off of "add captions"
hit(7.0); add(shimmer(0.8, 1318.5), 7.0, 0.3)
for i, at in enumerate([7.0, 7.25]):                    # word-by-word snaps
    add(blip(990 + 250 * i, 0.07), at, 0.18)
hit(10.0, 1.2); add(boom(), 10.0, 0.45); add(glitch(0.3), 10.0, 0.35)
for i in range(9):                                      # stickers pop
    add(blip(700 + 110 * (i % 5) + 40 * i, 0.07), 10.2 + i * 0.014, 0.16, (i % 3 - 1) * 0.6)
for i in range(9):
    add(blip(1500 - 60 * i, 0.04), 11.42 + i * 0.012, 0.08, (i % 3 - 1) * 0.5)
add(whoosh(0.6, up=False), 12.5, 0.35)                  # frame widens
hit(13.0, 1.1); add(boom(), 13.0, 0.6)
add(whoosh(0.5, up=True), 13.0, 0.3)                    # the wipe
add(whoosh(0.35, up=False), 14.3, 0.3)
hit(15.0); add(glitch(0.18), 15.0, 0.35); add(blip(1760, 0.1), 15.05, 0.2)
hit(16.0); add(glitch(0.18), 16.0, 0.35); add(blip(440, 0.1), 16.05, 0.25)
for at in (16.5, 16.75):
    add(kick(big=True), at, 0.45); add(glitch(0.1), at, 0.3); add(crash(), at, 0.08)
add(whoosh(0.3, up=True), 16.9, 0.3)
add(whoosh(0.5, up=True), 18.15, 0.4); add(whoosh(0.35, up=False), 18.65, 0.4)
add(kick(big=True), 18.65, 0.65); add(crash(), 18.65, 0.18)
for i, at in enumerate([19.0, 19.12, 19.24]):          # chips
    add(blip(880 * (1.0, 1.26, 1.5)[i], 0.08), at, 0.18, 0.5)
add(whoosh(0.3, up=False), 20.2, 0.3)

# ---- crescendo 20.5-24.5 ----
hit(20.5, 1.1)
for b in beats(20.5, 22.5):
    add(kick(), b, 0.9)
for b in beats(21.0, 22.5, 1.0):
    add(clap(), b, 0.55)
for b in beats(20.5, 22.5, 0.25):
    add(hat(), b, 0.12, 0.35)
for b in beats(20.5, 24.45, 0.25):
    bar = int(b // 2)
    add(bass_note(hz(BASS_MIN[bar % 4] + (12 if b >= 22.5 else 0)), 0.2), b, 0.3)
for b in beats(22.5, 24.45, 0.125):
    p = (b - 22.5) / 2.0
    add(kick(), b, 0.45 + 0.4 * p)
    add(clap(), b, 0.12 + 0.35 * p)
for t in [20.5, 21.0, 21.5, 22.0, 22.5, 22.75, 23.0, 23.25, 23.5, 23.75, 24.0, 24.25]:
    add(crash(), t, 0.06)
add(riser(2.0, 250, 11000), 22.45, 0.75)
gap(STOP - 0.03, REL)

# ---- release 25.5-28.5: clicks + pad only (clicks above) ----
add(tick(), 25.0, 0.05); add(tick(), 25.25, 0.04)
add(riser(0.9, 400, 6000), 27.6, 0.3)
gap(FLIP - 0.06, FLIP)

# ---- flip + end card ----
add(kick(big=True), FLIP, 1.0); add(boom(), FLIP, 0.8); add(crash(), FLIP, 0.55)
add(whoosh(0.5, up=False), FLIP, 0.35)
add(shimmer(2.2, 1318.5), 29.0, 0.9); add(blip(1760, 0.12), 29.0, 0.2)
for b in beats(29.0, 31.5):
    add(kick(), b, 0.62)
for b in beats(29.5, 31.5, 1.0):
    add(clap(), b, 0.36)
for b in beats(29.25, 31.5, 0.5):
    add(hat(), b, 0.09, 0.3)
for b in beats(FLIP, 31.5, 0.5):
    bar = int((b - FLIP) // 2)
    add(bass_note(hz(BASS_MAJ[bar % 4]), 0.4), b, 0.24)
add(blip(659, 0.14), 30.0, 0.4); add(blip(988, 0.1), 30.06, 0.2)
add(whoosh(0.45, up=True), 30.62, 0.32)
add(shimmer(1.4, 1760), 31.0, 0.4); add(kick(big=True), 31.0, 0.45)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.1) / 1.1
fo = int(0.8 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
fi = int(0.01 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89

raw = os.path.join(TMP, "track-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())

p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                   capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"): p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "wte-track.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af + ",alimiter=limit=0.84:level=false", "-ar", "48000", "-t", str(DUR), wav_out], check=True)
print("measured in:", m["input_i"], "LUFS ->", wav_out)
