#!/usr/bin/env python3
"""Era AI launch — synthesised 120 BPM track (numpy only), mixed to -14 LUFS with ffmpeg.

Every visual cut in the composition lands on this grid: 1 beat = 0.5 s, 1 bar = 2 s.
Cue sheet (seconds) — keep in sync with STORYBOARD.md:
  0.0  hook starts (kick + clap groove, Am pad)
  2.5  scramble glitch
  3.5-5.0 riser            5.0  spark: sub boom, drums drop out
  6.0  heartbeat kicks     7.0-8.0 riser
  8.0  prompt: full groove  ~8.4-10.3 typing ticks   10.5 send click
  12.75 whoosh -> 13.0 card wall   15.75 whoosh -> 16.0 fan   18.75 whoosh -> 19.0 giant type
  21.0-22.85 riser, silence gap 22.85-23.0
  23.0 FLIP HIT (dark -> cream), major-key lift
  26.0 logo shimmer   27.5 pill pop   28.5 morph swish   29.0-30.0 tail
Usage: python3 scripts/make_track.py   (writes assets/audio/era-launch-track.wav + .m4a)
"""
import os, subprocess, json, wave
import numpy as np

SR = 48000
DUR = 30.0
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

# ---------- arrangement ----------
# pads per bar
for bar in range(15):
    st = bar * 2.0
    if st >= 23.0 - 1e-6:
        ch = MAJOR[(bar - 11) % 4]
        bright = 1600
    else:
        ch = MINOR[bar % 4]
        bright = 700 if st < 8 else 1100
    d = 0.85 if st == 22.0 else 2.0  # bar 11 is cut short for the pre-flip gap
    g = 0.9 if st < 23 else 1.0
    add(pad_chord([hz(n + 12) for n in ch], d + 0.1, bright), st, g, -0.2)
    add(pad_chord([hz(n) for n in ch], d + 0.1, bright * 0.8), st, g * 0.8, 0.2)
# the flip lands mid-bar at 23.0: one beat-pair of Cmaj7 bridges 23-24
add(pad_chord([hz(n + 12) for n in MAJOR[0]], 1.1, 1700), 23.0, 1.1, -0.2)
add(pad_chord([hz(n) for n in MAJOR[0]], 1.1, 1400), 23.0, 0.9, 0.2)


def beats(a, b, step=BEAT):
    x = a
    while x < b - 1e-6:
        yield round(x, 4)
        x += step

# hook 0-5
for b in beats(0.0, 4.5):
    add(kick(), b, 0.85)
for b in beats(1.0, 4.5, 1.0):
    add(clap(), b, 0.55)
for b in beats(0.25, 4.5):
    add(hat(), b, 0.18, 0.3)
for b in beats(4.5, 5.0, 0.125):  # snare roll into spark
    add(clap(), b, 0.25 + 0.4 * (b - 4.5))
add(glitch(0.45), 2.5, 0.8)
add(riser(1.5), 3.5, 0.45)
for i, b in enumerate([1.5, 3.0, 3.5, 4.0]):
    add(blip(660 + 220 * i), b, 0.25, (-0.5 + 0.33 * i))

# spark 5-8
add(boom(), 5.0, 0.9)
add(crash(), 5.0, 0.45)
for k in range(14):  # particle twinkles drifting in
    at = 5.05 + k * 0.07
    add(blip(1760 + 120 * (k % 5), 0.05), at, 0.06, (k % 7 - 3) / 3.5)
add(kick(), 6.0, 0.6)
add(kick(), 6.5, 0.45)
add(shimmer(1.0, 987.8), 6.0, 0.6)
add(riser(1.0, 500, 7000), 7.0, 0.45)
add(blip(1320, 0.12), 7.0, 0.25)

# full groove 8-22.5
for b in beats(8.0, 22.5):
    add(kick(), b, 0.9)
for b in beats(8.5, 22.5, 1.0):
    add(clap(), b, 0.6)
for b in beats(8.25, 22.5):
    add(hat(open_=(int(b * 2) % 4 == 3)), b, 0.2, 0.35)
for b in beats(13.125, 22.5, 0.25):
    add(hat(), b, 0.08, -0.4)
# bass: 8th notes on root of current chord
for b in beats(8.0, 22.75, 0.25):
    bar = int(b // 2)
    root = BASS_MIN[bar % 4]
    if (int(b * 4) % 2) == 0 or b >= 13:
        add(bass_note(hz(root), 0.22), b, 0.35)
add(crash(), 8.0, 0.35)
# typing ticks 8.4-10.3 (prompt types in)
for k in range(44):
    add(tick(), 8.4 + k * 0.044 + (0.01 if k % 3 == 0 else 0), 0.12, 0.2)
add(blip(520, 0.12), 10.5, 0.45)  # send
add(kick(big=True), 10.5, 0.25)
for k, at in enumerate([11.0, 11.5, 12.0, 12.5]):  # data pulses on node graph
    add(blip(1046.5 * (1.12 ** k), 0.08), at, 0.15, 0.4)
# whips
for w in (12.75, 15.75, 18.75):
    add(whoosh(0.55, up=True), w - 0.2, 0.55)
    add(crash(), w + 0.25, 0.22)
for i, at in enumerate([13.5, 14.0, 14.5, 16.5, 17.0, 17.5, 18.0]):  # pill pops
    add(blip(784 + 98 * i, 0.08), at, 0.18, (-0.6 + 0.2 * i))
# giant-type section: every word lands on the bar
for at in (19.0, 20.5, 21.5):
    add(kick(big=True), at, 0.4)
add(riser(1.85, 250, 9000), 21.0, 0.55)

# hard gap 22.85-23.0 then FLIP HIT
gap0, gap1 = int(22.85 * SR), int(23.0 * SR)
fade = np.linspace(1, 0, int(0.03 * SR))
L[gap0 - len(fade) : gap0] *= fade
R[gap0 - len(fade) : gap0] *= fade
L[gap0:gap1] = 0
R[gap0:gap1] = 0
add(kick(big=True), 23.0, 1.0)
add(boom(), 23.0, 0.8)
add(crash(), 23.0, 0.7)
add(whoosh(0.35, up=False), 23.0, 0.35)

# outro 23-30: half-time, brighter
for b in beats(24.0, 29.0, 1.0):
    add(kick(), b, 0.7)
for b in beats(25.0, 29.0, 2.0):
    add(clap(), b, 0.45)
for b in beats(23.5, 29.0):
    add(hat(), b, 0.12, 0.3)
for i, at in enumerate([24.0, 24.5, 25.0]):  # words cycling under the mark
    add(blip(1046.5 * (1.0, 1.25, 1.5)[i], 0.1), at, 0.2)
for k in range(3):  # wordmark types out
    add(tick(), 25.6 + k * 0.12, 0.25)
add(shimmer(2.0, 1318.5), 26.0, 0.85)
add(blip(659, 0.14), 27.5, 0.4)
add(whoosh(0.4, up=True), 28.3, 0.3)
add(shimmer(1.4, 1760), 28.5, 0.35)
add(kick(big=True), 29.0, 0.5)
for b in beats(23.0, 29.0, 0.5):
    bar = int((b - 23.0) // 2)
    add(bass_note(hz(BASS_MAJ[bar % 4]), 0.4), b, 0.25)

# ---------- master ----------
mix = np.stack([L, R], 1)
# simple glue: soft clip + master fade
mix = np.tanh(mix * 1.1) / 1.1
fo = int(0.8 * SR)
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

# two-pass loudnorm to -14 LUFS / -1 dBTP
p = subprocess.run(
    ["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"],
    capture_output=True, text=True)
js = p.stderr[p.stderr.rfind("{") : p.stderr.rfind("}") + 1]
m = json.loads(js)
af = ("loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "era-launch-track.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), wav_out], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav_out, "-c:a", "aac", "-b:a", "192k", os.path.join(OUT_DIR, "era-launch-track.m4a")], check=True)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
