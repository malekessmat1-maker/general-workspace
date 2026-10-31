"""Synthesizes the 32-second soundtrack for index.html, cue-for-cue.

No samples: every sound is built from sines and noise with numpy.
Run:  python3 score.py   ->  soundtrack.wav (48 kHz stereo)
"""
import wave

import numpy as np

SR, DUR = 48000, 32.0
N = int(SR * DUR)
rng = np.random.default_rng(42)
L = np.zeros(N)
R = np.zeros(N)
t_all = np.arange(N) / SR


def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    L[i : i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
    R[i : i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))


def env_ar(n, attack, release):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    if a:
        e[:a] = np.linspace(0, 1, a) ** 2
    if r:
        e[-r:] *= np.linspace(1, 0, r) ** 2
    return e


def onepole(x, cutoff):
    """One-pole low-pass; cutoff may be an array (Hz per sample)."""
    cutoff = np.broadcast_to(cutoff, x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def note(freq, dur, attack=1.2, release=1.5, bright=0.25):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    s = np.zeros(n)
    for det in (-0.12, 0.0, 0.11):
        f = freq * 2 ** (det / 12)
        s += np.sin(2 * np.pi * f * tt) + bright * np.sin(4 * np.pi * f * tt) / 2 + bright * 0.5 * np.sin(6 * np.pi * f * tt) / 3
    trem = 1 + 0.08 * np.sin(2 * np.pi * 0.21 * tt + freq)
    return s / 3 * env_ar(n, attack, release) * trem


def chord(freqs, at, dur, gain=0.05, **kw):
    for k, f in enumerate(freqs):
        place(note(f, dur, **kw), at, gain, pan=(k / max(1, len(freqs) - 1) - 0.5) * 0.8)


def hz(name):
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    pitch, octave = name[:-1], int(name[-1])
    return 440 * 2 ** ((names[pitch] + 12 * (octave + 1) - 69) / 12)


def kick(gain=1.0):
    n = int(0.45 * SR)
    tt = np.arange(n) / SR
    f = 45 + 95 * np.exp(-tt * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7) * gain


def click():
    n = int(0.03 * SR)
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0) * np.exp(-np.arange(n) / SR * 180)
    return x * (0.5 + 0.5 * rng.random())


def hat():
    n = int(0.08 * SR)
    x = np.diff(rng.standard_normal(n), prepend=0)
    return x * np.exp(-np.arange(n) / SR * 60)


def bell(freq, dur=3.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * freq * m * tt) * np.exp(-tt * d) for m, a, d in ((1, 1, 1.4), (2.76, 0.4, 3), (5.4, 0.2, 6), (8.93, 0.08, 9)))
    return s * env_ar(n, 0.002, 0.2)


def riser(dur):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    k = np.linspace(0, 1, n)
    return onepole(x, 200 + 7000 * k**3) * k**2


def whoosh(dur=0.5):
    n = int(dur * SR)
    k = np.linspace(0, 1, n)
    shape = np.sin(np.pi * k) ** 2
    return onepole(rng.standard_normal(n), 400 + 2500 * shape) * shape


def impact(gain=1.0):
    n = int(2.5 * SR)
    tt = np.arange(n) / SR
    sub = np.sin(2 * np.pi * (38 + 60 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 1.6)
    crack = onepole(rng.standard_normal(n), 3000) * np.exp(-tt * 18)
    return (sub + 0.6 * crack) * gain


# ---- Act 1: the cursor (0 – 4.6) -------------------------------------------
room = onepole(rng.standard_normal(int(4.8 * SR)), 300) * env_ar(int(4.8 * SR), 1.5, 0.3)
place(room, 0, 0.05)
place(note(hz("D2"), 4.8, attack=2.5, release=0.4, bright=0.05), 0, 0.05)
for text, (a, b) in (("You didn't give me a prompt.", (0.8, 2.5)), ("Good. I love a blank page.", (3.05, 4.0))):
    for i in range(len(text)):
        if text[i] != " ":
            place(click(), a + (i + 1) / len(text) * (b - a) - 0.01, 0.22, pan=rng.uniform(-0.3, 0.3))
place(riser(0.75), 3.88, 0.22)

# ---- Act 2: ignition + vignettes (4.6 – 17.25) -----------------------------
place(impact(), 4.6, 0.55)
for f in (hz("D5"), hz("A5"), hz("F#6")):
    place(bell(f, 4), 4.62, 0.05, pan=rng.uniform(-0.6, 0.6))
chord([hz(n) for n in ("D2", "A2", "F#3", "C#4", "E4")], 4.6, 8.0, attack=0.6, release=1.5)
chord([hz(n) for n in ("B1", "F#2", "D3", "A3", "C#4")], 12.0, 5.6, attack=1.0, release=1.0)

BEAT = 0.475
b = 7.2
while b < 17.2:
    place(kick(), b, 0.35)
    place(hat(), b + BEAT / 2, 0.05, pan=0.3)
    b += BEAT
for at in (7.15, 9.7, 12.1, 14.4):
    place(whoosh(0.5), at - 0.15, 0.12, pan=rng.uniform(-0.5, 0.5))
for k, f in enumerate((hz("A5"), hz("D6"), hz("F#6"))):  # "214 tests passed"
    place(bell(f, 2.0), 9.05 + k * 0.06, 0.07, pan=0.4)
for k in range(14):  # Fourier terms ticking in
    place(bell(hz("D6") * 2 ** (k / 12 * 1.0), 0.6), 12.85 + k * 0.095, 0.02, pan=0.5)

# ---- Act 3: montage (17.25 – 23.2) ------------------------------------------
chord([hz(n) for n in ("G1", "D2", "B2", "F#3", "C#4")], 17.1, 2.9, attack=0.3, release=0.8, bright=0.4)
chord([hz(n) for n in ("A1", "E2", "C#3", "G#3", "B3")], 19.95, 2.3, attack=0.3, release=0.6, bright=0.4)
b = 17.25
while b < 22.0:
    place(kick(), b, 0.42)
    place(hat(), b + BEAT / 2, 0.07, pan=-0.3)
    b += BEAT
for i in range(5):
    place(whoosh(0.25), 17.25 + i * 0.95 - 0.08, 0.08)
    place(bell(hz("A6"), 0.5), 17.25 + i * 0.95, 0.025, pan=0.6)
place(riser(0.9), 21.1, 0.2)
place(impact(1.2), 22.0, 0.6)  # "Ship it."
place(kick(1.3), 22.0, 0.5)

# ---- Act 4: logo + end card (23.2 – 32) --------------------------------------
swell = note(hz("D3"), 9, attack=2.4, release=2.5, bright=0.1)
place(swell, 23.1, 0.06)
chord([hz(n) for n in ("D2", "A2", "E3", "F#3", "C#4", "A4")], 23.3, 8.7, gain=0.045, attack=2.2, release=3.0)
place(riser(2.3), 23.2, 0.08)
for k, f in enumerate((hz("D5"), hz("F#5"), hz("A5"), hz("C#6"), hz("E6"))):
    place(bell(f, 5), 25.5 + k * 0.07, 0.06, pan=(k - 2) * 0.25)
place(note(hz("D1"), 6.5, attack=0.02, release=4, bright=0.0), 25.5, 0.09)
place(bell(hz("A5"), 3), 27.0, 0.04, pan=-0.3)
place(bell(hz("F#5"), 3), 28.3, 0.04, pan=0.3)
place(bell(hz("D5"), 3.5), 29.4, 0.035)

# ---- mix: reverb, master fade, limiter ------------------------------------------
ir_n = int(2.6 * SR)
ir_t = np.arange(ir_n) / SR
irL = rng.standard_normal(ir_n) * np.exp(-ir_t * 2.4)
irR = rng.standard_normal(ir_n) * np.exp(-ir_t * 2.4)
irL[: int(0.012 * SR)] = 0
irR[: int(0.017 * SR)] = 0


def conv(x, ir):
    m = len(x) + len(ir)
    size = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]


wetL, wetR = conv(L, irL), conv(R, irR)
wet_gain = 0.22 / np.sqrt(np.sum(irL**2))
L, R = L + wetL * wet_gain, R + wetR * wet_gain
master = np.clip(1 - (t_all - 30.8) / 1.2, 0, 1)
L, R = L * master, R * master
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = np.tanh(L / peak * 1.4) / np.tanh(1.4) * 0.89, np.tanh(R / peak * 1.4) / np.tanh(1.4) * 0.89
pcm = (np.stack([L, R], axis=1) * 32767).astype("<i2")
with wave.open("soundtrack.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote soundtrack.wav", pcm.shape[0] / SR, "s")
