"""Synthesize the "One Sentence" soundtrack: 42 s, 120 BPM, A minor, 48 kHz stereo.

Every sound is placed on the same timing table the composition uses (see TYPED below and
index.html), so typing clicks, heartbeats, impacts and the drop land on the exact frames.

Run: python scripts/make_track.py  ->  assets/audio/one-sentence.wav
"""

import wave
from pathlib import Path

import numpy as np

SR = 48000
DUR = 42.0
BEAT = 0.5
N = int(SR * DUR)
rng = np.random.default_rng(20261019)

L = np.zeros(N)
R = np.zeros(N)
VERB = np.zeros(N)  # mono send into the reverb

# Lines typed on screen: (start, end, text). Must match LINES in index.html.
TYPED = [
    (0.25, 2.45, "Make a launch film that gets 25 million views."),
    (3.50, 4.15, "Start with silence."),
    (5.00, 5.55, "Then a heartbeat."),
    (7.00, 7.42, "Make it orange."),
    (8.00, 8.38, "Make it move."),
    (40.20, 40.65, "Your turn."),
]


def t(sec):
    return np.arange(int(SR * sec)) / SR


def place(sig, at, gain=1.0, pan=0.0, verb=0.0):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    lg, rg = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[i : i + len(sig)] += sig * lg * 1.414
    R[i : i + len(sig)] += sig * rg * 1.414
    VERB[i : i + len(sig)] += sig * verb


def fft_filter(sig, lo=None, hi=None):
    spec = np.fft.rfft(sig)
    f = np.fft.rfftfreq(len(sig), 1 / SR)
    mask = np.ones_like(f)
    if lo:
        mask *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi:
        mask *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(spec * mask, len(sig))


def noise(sec):
    return rng.standard_normal(int(SR * sec))


def saw(freq, sec, detune=0.0):
    x = t(sec)
    out = np.zeros_like(x)
    for d in (-detune, 0, detune):
        ph = (x * freq * (1 + d)) % 1.0
        out += 2 * ph - 1
    return out / 3


# ---------- instruments ----------
def kick(gain=1.0):
    x = t(0.45)
    f = 45 + 85 * np.exp(-x * 28)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 7.5)
    click = fft_filter(noise(0.45), lo=2000) * np.exp(-x * 400) * 0.25
    return np.tanh((body + click) * 1.6) * gain


def clap():
    x = t(0.3)
    n = fft_filter(noise(0.3), lo=900, hi=6000)
    env = np.exp(-x * 22)
    for off in (0.0, 0.011, 0.022):  # three hand slaps
        env = env + np.where(x > off, np.exp(-(x - off) * 160), 0) * 0.6
    return n * env * 0.5


def hat(open_=False):
    sec = 0.25 if open_ else 0.06
    x = t(sec)
    return fft_filter(noise(sec), lo=7000) * np.exp(-x * (14 if open_ else 70)) * 0.35


def tick():
    x = t(0.03)
    return np.sin(2 * np.pi * 2400 * x) * np.exp(-x * 220) * 0.18


def key_click():
    x = t(0.045)
    n = fft_filter(noise(0.045), lo=1800, hi=9000) * np.exp(-x * 160)
    thock = np.sin(2 * np.pi * (180 + rng.uniform(-30, 30)) * x) * np.exp(-x * 90) * 0.5
    return (n * 0.55 + thock) * rng.uniform(0.75, 1.0)


def heartbeat(gain=1.0):
    x = t(0.35)
    f = 38 + 40 * np.exp(-x * 20)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 11) * gain


def impact(size=1.0):
    sec = 3.0
    x = t(sec)
    f = 30 + 70 * np.exp(-x * 9)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.6)
    crash = fft_filter(noise(sec), lo=300) * np.exp(-x * 3.2) * 0.35
    return np.tanh((boom * 1.4 + crash) * size)


def whoosh(sec=0.6, rev=False):
    x = t(sec)
    env = np.sin(np.pi * x / sec) ** 2
    n = fft_filter(noise(sec), lo=500, hi=6000) * env * 0.4
    return n[::-1] if rev else n


def riser(sec):
    x = t(sec)
    f = 200 * (8 ** (x / sec))
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15
    n = noise(sec)
    # brighten noise over time by blending low- and high-passed copies
    lowp, highp = fft_filter(n, hi=1500), fft_filter(n, lo=3000)
    k = x / sec
    return (tone + lowp * (1 - k) * 0.25 + highp * k * 0.35) * (k ** 1.6)


def reverse_swell(sec=1.0):
    return impact(0.9)[: int(SR * sec)][::-1] * np.linspace(0, 1, int(SR * sec)) ** 2


def note(freq, sec, kind="bass"):
    x = t(sec)
    if kind == "bass":
        s = saw(freq, sec, 0.004) + np.sin(2 * np.pi * freq * x) * 0.8
        s = fft_filter(s, hi=420)
        env = np.minimum(1, x / 0.005) * np.exp(-x * 2.2)
    elif kind == "stab":
        s = sum(saw(freq * m, sec, 0.008) for m in (1, 1.5, 2))
        s = fft_filter(s, hi=3200)
        env = np.minimum(1, x / 0.004) * np.exp(-x * 9)
    else:  # pad
        s = sum(saw(freq * m, sec, 0.006) for m in (1, 1.5, 2, 3))
        s = fft_filter(s, hi=1300)
        env = np.minimum(1, x / 0.6) * np.minimum(1, (sec - x) / 0.6)
    return s * env


# chord roots per 2 s bar: Am F C G
ROOTS = [55.0, 43.65, 65.41, 49.0]


def root_at(sec):
    return ROOTS[int(sec // 2) % 4]


# ---------- arrangement ----------
# 0 - 4.25: intro pad + beat ticks
for b in range(int(4.25 / BEAT)):
    place(tick(), b * BEAT, 0.9 if b % 2 == 0 else 0.5)
place(note(110, 4.4, "pad"), 0.0, 0.10, verb=0.4)
place(note(55, 4.4, "pad"), 0.0, 0.07)

# typing clicks: one per non-space character, evenly spread over each line's window
for start, end, text in TYPED:
    chars = [c for c in text]
    for i, c in enumerate(chars):
        if c != " ":
            place(key_click(), start + (end - start) * i / len(chars), 0.55, pan=rng.uniform(-0.25, 0.25))

# 3.0 glitch stutter on the hook
for k in range(6):
    place(fft_filter(noise(0.04), lo=1000) * 0.3, 3.0 + k * 0.045, 0.7)
place(whoosh(0.5), 3.1, 0.8)

# 4.25 - 5.0: hard silence (handled at the end by muting)
# 5 - 7: heartbeat, lub-dub x2, plus faint sub
for at, g in ((5.75, 1.0), (5.95, 0.7), (6.5, 1.0), (6.7, 0.7)):
    place(heartbeat(), at, 0.9 * g)
place(np.sin(2 * np.pi * 36 * t(2.0)) * np.linspace(0, 1, int(SR * 2.0)) * 0.12, 5.0)

# 7.5: orange flood - wide stab with reverb
place(note(220, 1.2, "stab"), 7.5, 0.45, verb=0.9)
place(impact(0.5), 7.5, 0.35)

# 8 - 10: build: pulsing bass, riser, snare roll
for i in range(8):
    place(note(55, 0.24, "bass"), 8.0 + i * 0.25, 0.35 + i * 0.04)
place(riser(2.0), 8.0, 0.9)
roll = [8.0 + 0.5 * i for i in range(2)] + [9.0 + 0.125 * i for i in range(4)] + [9.5 + 0.0625 * i for i in range(7)]
for i, at in enumerate(roll):
    place(clap(), at, 0.3 + 0.5 * i / len(roll), verb=0.2)

# 10 - 31: full groove
DROP, GROOVE_END = 10.0, 31.0
for b in range(int((GROOVE_END - DROP) / BEAT)):
    at = DROP + b * BEAT
    place(kick(), at, 0.95)
    if b % 2 == 1:
        place(clap(), at, 0.8, verb=0.25)
    place(hat(), at + 0.25, 0.7, pan=0.3)
    place(hat(), at + 0.125, 0.25, pan=-0.3)
    place(hat(), at + 0.375, 0.25, pan=-0.3)
    if b % 4 == 3:
        place(hat(True), at + 0.25, 0.35, pan=0.2)
    # offbeat pumping bass
    place(note(root_at(at - DROP), 0.24, "bass"), at + 0.25, 0.55)
    # stabs on the "and" of 2 and 4 every other bar
    if b % 4 in (1, 3) and (b // 4) % 2 == 0:
        place(note(root_at(at - DROP) * 4, 0.3, "stab"), at + 0.25, 0.16, verb=0.5)
for bar in range(int((GROOVE_END - DROP) / 2)):
    place(note(root_at(bar * 2) * 4, 2.05, "pad"), DROP + bar * 2, 0.07, verb=0.5)
# section whooshes into each montage segment
for at in (12, 14, 16, 18, 20, 22, 24, 27):
    place(whoosh(0.5), at - 0.4, 0.55, pan=rng.uniform(-0.5, 0.5))
place(impact(1.0), DROP, 0.8)
# 27 - 31: assembly build
place(riser(4.0), 27.0, 0.8)
for i in range(16):
    place(clap(), 29.0 + i * 0.125, 0.25 + 0.4 * i / 16)

# 31 - 35: half-time statements
for at in (31.0, 33.0):
    place(impact(1.1), at, 0.95)
    place(note(root_at(at) * 2, 2.0, "pad"), at, 0.14, verb=0.6)
    place(note(55 if at == 31 else 43.65, 1.9, "bass"), at, 0.6)
for at in (32.0, 34.0):
    place(clap(), at, 0.6, verb=0.6)
place(reverse_swell(1.0), 34.0, 0.7)

# 35: logo hit, then outro pad
place(impact(1.3), 35.0, 1.0)
place(kick(), 35.0, 1.0)
place(note(220, 1.5, "stab"), 35.0, 0.35, verb=1.0)
place(note(110, 7.0, "pad"), 35.0, 0.13, verb=0.6)
place(note(55, 7.0, "pad"), 35.0, 0.08)
for b in range(int(5.0 / BEAT)):
    place(kick(0.5), 35.5 + b * BEAT, 0.35 if b < 8 else 0.15)

# ---------- reverb (FFT convolution with a decaying noise impulse) ----------
ir_len = int(SR * 2.2)
ir = rng.standard_normal(ir_len) * np.exp(-np.arange(ir_len) / SR * 3.0)
ir = fft_filter(ir, lo=200, hi=7000)
ir /= np.sqrt(np.sum(ir**2))
size = 1 << int(np.ceil(np.log2(N + ir_len)))
wet = np.fft.irfft(np.fft.rfft(VERB, size) * np.fft.rfft(ir, size), size)[:N]
wet_r = np.roll(wet, int(SR * 0.013))  # small offset for width
L += wet * 0.35
R += wet_r * 0.35

# ---------- silence gaps, master ----------
for a, b in ((4.25, 5.0), (9.94, 10.0)):
    L[int(a * SR) : int(b * SR)] = 0
    R[int(a * SR) : int(b * SR)] = 0
fade = np.ones(N)
fs = int(SR * 1.2)
fade[-fs:] = np.linspace(1, 0, fs) ** 2
mix = np.stack([L, R], axis=1) * fade[:, None]
mix = np.tanh(mix * 1.3) / np.tanh(1.3)
mix *= 0.89 / np.max(np.abs(mix))  # peak at about -1 dBFS

out = Path(__file__).resolve().parent.parent / "assets/audio/one-sentence.wav"
with wave.open(str(out), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print(f"wrote {out} ({DUR:.1f}s)")
