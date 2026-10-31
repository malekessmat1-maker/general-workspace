"""Synthesizes the 34-second POWER soundtrack, cue-for-cue with index.html.

128 BPM, D minor. No samples: everything is sines, noise and envelopes (numpy).
Run:  python3 score.py   ->  soundtrack.wav (48 kHz stereo)
"""
import wave

import numpy as np

SR, DUR = 48000, 34.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
L = np.zeros(N)
R = np.zeros(N)
T = np.arange(N) / SR

BEAT = 60 / 128
DROP = 5.0
beat = lambda n: DROP + n * BEAT
MONT0 = beat(30)
PORTAL0 = beat(39)
LOGO0 = 28.0


def place(sig, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= N or i < 0:
        return
    sig = sig[: N - i]
    L[i : i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
    R[i : i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))


def ar(n, a, r):
    e = np.ones(n)
    a, r = int(a * SR), int(r * SR)
    if a:
        e[:a] = np.linspace(0, 1, a) ** 2
    if r:
        e[-r:] *= np.linspace(1, 0, r) ** 2
    return e


def lowpass(x, cutoff):
    """One-pole low-pass; cutoff may vary per sample."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def hz(name):
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "Bb": 10, "B": 11}
    return 440 * 2 ** ((names[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


# ---------------- instruments ----------------
def kick(g=1.0, tail=7.0):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = 48 + 140 * np.exp(-t * 35)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * tail)
    click = rng.standard_normal(n) * np.exp(-t * 300) * 0.3
    return np.tanh((body + click) * 1.6) * g


def clap():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    x = np.diff(rng.standard_normal(n), prepend=0)
    env = np.exp(-t * 18) + 0.6 * np.exp(-((t - 0.012) % 0.011) * 400) * (t < 0.035)
    return lowpass(x * env, 5000) * 1.3


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    t = np.arange(n) / SR
    x = np.diff(np.diff(rng.standard_normal(n), prepend=0), prepend=0)
    return x * np.exp(-t * (14 if open_ else 70)) * 0.35


def sub808(freq, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1 + 0.6 * np.exp(-t * 40))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return np.tanh(s * 2.2) * ar(n, 0.004, 0.08) * np.exp(-t * 1.2)


def pad(freq, dur, a=0.4, r=0.6, bright=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for det in (-0.1, 0, 0.09):
        f = freq * 2 ** (det / 12)
        for h in range(1, 6):
            s += np.sin(2 * np.pi * f * h * t + h) * (bright ** (h - 1)) / h
    return s / 3 * ar(n, a, r)


def pluck(freq, dur=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * freq * h * t) * np.exp(-t * (6 + h * 5)) / h for h in range(1, 6))
    return s * ar(n, 0.002, 0.05)


def bell(freq, dur=2.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * d) for m, a, d in ((1, 1, 1.6), (2.76, .4, 3.5), (5.4, .2, 7), (8.93, .08, 10)))
    return s * ar(n, 0.002, 0.1)


def noise_sweep(dur, f0, f1, shape="rise"):
    n = int(dur * SR)
    k = np.linspace(0, 1, n)
    env = k ** 2 if shape == "rise" else np.sin(np.pi * k) ** 2 if shape == "swell" else (1 - k) ** 2
    return lowpass(rng.standard_normal(n), f0 + (f1 - f0) * (k ** 2 if shape != "fall" else 1 - k)) * env


def impact(g=1.0, length=2.4):
    n = int(length * SR)
    t = np.arange(n) / SR
    sub = np.sin(2 * np.pi * np.cumsum(36 + 90 * np.exp(-t * 14)) / SR) * np.exp(-t * 1.8)
    crack = lowpass(rng.standard_normal(n), 4000) * np.exp(-t * 14)
    return np.tanh((sub * 1.2 + crack * 0.7) * 1.5) * g


def tick(freq=2400, dur=0.03):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * t) * np.exp(-t * 160)


def tape_stop(dur=0.45):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz("D3") * (1 - t / dur) ** 2
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.3 + np.sin(2 * np.pi * np.cumsum(f / 2) / SR)
    return lowpass(s, 1800) * (1 - t / dur)


# ---------------- A: raw (0 – 4) ----------------
hum = lowpass(rng.standard_normal(int(3.6 * SR)), 250) * 0.6 + 0.15 * np.sin(2 * np.pi * 50 * np.arange(int(3.6 * SR)) / SR)
place(hum * ar(len(hum), 0.4, 0.05), 0, 0.12)
place(tick(1800, 0.12) + tick(1800, 0.12) * 0, 0.05, 0.25)          # REC beep
place(tick(1800, 0.12), 0.2, 0.25)
for at in (0.3, 1.45, 2.65):
    place(pluck(hz("D5"), 0.4), at, 0.12)
place(pluck(hz("F5"), 0.6), 2.65, 0.1)
place(tape_stop(), 3.55, 0.35)

# ---------------- B: give us the raw (4 – 5) ----------------
place(impact(1.0), 4.0, 0.55)
place(noise_sweep(0.35, 6000, 800, "fall"), 4.0, 0.25, pan=-0.4)   # slash
place(noise_sweep(0.9, 300, 9000, "rise"), 4.1, 0.25)
for i in range(8):                                                  # snare roll into the drop
    place(clap(), 4.53 + i * BEAT / 4 * 0.5, 0.08 + i * 0.03)

# ---------------- drop: drums + bass (5 – 22.8) ----------------
END_DRUMS = MONT0 + 8 * BEAT
PROG = [("D", "A", "F"), ("Bb", "F", "D"), ("F", "C", "A"), ("C", "G", "E")]   # Dm Bb F C, 2 bars each
n = 0
while beat(n) < END_DRUMS - 0.01:
    b = beat(n)
    in_growth = 15.2 <= b < MONT0
    place(kick(), b, 0.5 if not in_growth else 0.38)
    if n % 2 == 1:
        place(clap(), b, 0.28)
    for s in range(4):
        place(hat(open_=(s == 2)), b + s * BEAT / 4, 0.16 if s == 2 else 0.1, pan=0.25)
    chord = PROG[(n // 8) % 4]
    root = hz(chord[0] + "1")
    if n % 8 in (0, 3, 6):
        place(sub808(root, BEAT * (3 if n % 8 != 6 else 2) * 0.95), b, 0.45)
    if n % 8 == 0:
        dur = 8 * BEAT
        for k, (note, octv) in enumerate(((chord[0], 3), (chord[1], 3), (chord[2], 4), (chord[0], 4))):
            place(pad(hz(note + str(octv)), dur, a=0.05, r=0.3, bright=0.45), b, 0.035, pan=(k - 1.5) * 0.3)
    n += 1

# scene transitions
for at in (8.2, 11.6, 15.2, 13.35):
    place(noise_sweep(0.45, 500, 5000, "swell"), at - 0.25, 0.22, pan=rng.uniform(-0.5, 0.5))
place(impact(0.6, 1.2), 8.2, 0.25)
# 30 hook tiles + winner
for i in range(30):
    place(tick(1500 + (i % 6) * 220), 15.55 + i * 0.055, 0.12, pan=((i % 6) / 5 - 0.5))
for k, f in enumerate((hz("A5"), hz("D6"), hz("F6"))):
    place(bell(f, 1.5), 17.7 + k * 0.05, 0.1)

# ---------------- D: montage hits (19.06 – 23.28) ----------------
for i in range(8):
    at = MONT0 + i * BEAT
    place(impact(0.5, 0.6), at, 0.3)
    place(noise_sweep(0.18, 2000, 8000, "fall"), at, 0.12, pan=(-1) ** i * 0.5)
place(noise_sweep(1.2, 400, 9000, "rise"), MONT0 + 8 * BEAT - 1.2, 0.18)
place(impact(1.3, 2.0), MONT0 + 8 * BEAT, 0.6)                    # "ALL OF IT."
place(kick(1.3, 3), MONT0 + 8 * BEAT, 0.5)

# ---------------- E: portal (23.28 – 28) ----------------
arp = ["D5", "F5", "A5", "C6", "E6", "C6", "A5", "F5"]
k = 0
at = PORTAL0 + 0.1
while at < LOGO0 - 0.1:
    place(pluck(hz(arp[k % 8]), 0.45), at, 0.07, pan=(-1) ** k * 0.35)
    if k % 2 == 0:
        place(hat(), at, 0.05)
    k += 1
    at += BEAT / 2
place(pad(hz("D3"), 4.7, a=0.6, r=1.0, bright=0.2), PORTAL0, 0.05)
place(pad(hz("A3"), 4.7, a=0.6, r=1.0, bright=0.2), PORTAL0, 0.04)
for i in range(4):
    place(tick(900, 0.06), PORTAL0 + 0.3 + i * 0.1, 0.25)
for i in range(3):
    place(noise_sweep(0.4, 1500, 6000, "rise"), PORTAL0 + 0.9 + i * 0.55, 0.08, pan=-0.5 + i * 0.5)
    place(pluck(hz(["A5", "C6", "E6"][i]), 0.6), PORTAL0 + 1.3 + i * 0.55, 0.12)
for kk, f in enumerate((hz("D6"), hz("F6"), hz("A6"))):          # DONE
    place(bell(f, 1.8), PORTAL0 + 2.55 + kk * 0.04, 0.09)
for i in range(3):
    place(tick(700, 0.08), PORTAL0 + 2.9 + i * 0.1, 0.3)
place(noise_sweep(1.0, 300, 8000, "rise"), LOGO0 - 1.0, 0.22)

# ---------------- F: logo (28 – 34) ----------------
place(noise_sweep(0.5, 6000, 500, "fall"), LOGO0, 0.25)
place(impact(1.4, 3.5), LOGO0 + 0.55, 0.7)                        # mark stamps in
place(kick(1.4, 2.5), LOGO0 + 0.55, 0.5)
for kk, (note, o) in enumerate((("D", 2), ("A", 2), ("F", 3), ("C", 4), ("E", 4), ("A", 4))):
    place(pad(hz(f"{note}{o}"), 5.4, a=0.08, r=2.8, bright=0.4), LOGO0 + 0.55, 0.05, pan=(kk - 2.5) * 0.2)
land = LOGO0 + 0.9 + 0.65 * 0.55                                   # crimson dot lands
place(bell(hz("D6"), 1.5), land, 0.13)
place(pluck(hz("D4"), 0.3), land, 0.14)
place(pluck(hz("A5"), 0.3), land + 0.18, 0.06)
for i in range(5):
    place(tick(1200 + i * 150, 0.04), LOGO0 + 1.0 + i * 0.06, 0.12)
place(noise_sweep(0.8, 3000, 9000, "swell"), LOGO0 + 1.6, 0.06)
place(bell(hz("A5"), 2.5), LOGO0 + 1.75, 0.05)
place(tick(600, 0.1), LOGO0 + 2.65, 0.3)
place(bell(hz("F5"), 3), LOGO0 + 2.7, 0.05)


# ---------------- extra SFX layer ----------------
def shutter():
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    x = np.diff(rng.standard_normal(n), prepend=0)
    return (x * (np.exp(-t * 90) + 0.8 * np.exp(-np.maximum(t - 0.045, 0) * 140) * (t > 0.045)))


def stutter(at, reps=6, step=0.04, g=0.18):
    for i in range(reps):
        place(lowpass(rng.standard_normal(int(0.03 * SR)), 3000 + i * 600) * np.exp(-np.arange(int(0.03 * SR)) / SR * 60), at + i * step, g)


def reverse_swell(dur, freq):
    s = bell(freq, dur)[::-1]
    return s * np.linspace(0, 1, len(s)) ** 1.5


def coin():
    return bell(hz("B6"), 0.5) * 0.7 + np.concatenate([np.zeros(int(0.07 * SR)), bell(hz("E7"), 0.9)])[: int(0.5 * SR)]


place(shutter(), 3.55, 0.5)                                        # freeze frame
stutter(3.68, 7, 0.042, 0.12)                                       # glitch into the slash
place(reverse_swell(1.0, hz("D5")), DROP - 1.0, 0.18)              # suck-in before the drop
place(reverse_swell(0.9, hz("A5")), LOGO0 - 0.35, 0.14)
for i in range(8):                                                  # montage: stamp + sub drop per word
    at = MONT0 + i * BEAT
    place(tick(300 + i * 40, 0.12), at, 0.35)
    place(sub808(hz("D1") * (1 + (i % 4) * 0.12), 0.35), at, 0.25)
stutter(MONT0 + 8 * BEAT - 0.24, 6, 0.04, 0.14)
place(coin(), PORTAL0 + 3.4, 0.22)                                  # prices
place(shutter(), PORTAL0 + 0.4, 0.3)                                # portal code
for at in (8.2, 11.6, 15.2):
    place(shutter(), at, 0.25)

# ---------------- mix ----------------
ir_n = int(2.2 * SR)
ir_t = np.arange(ir_n) / SR
irs = [rng.standard_normal(ir_n) * np.exp(-ir_t * 3.0) for _ in range(2)]


def conv(x, ir):
    m = len(x) + len(ir)
    size = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]


g = 0.16 / np.sqrt(np.sum(irs[0] ** 2))
L, R = L + conv(L, irs[0]) * g, R + conv(R, irs[1]) * g
master = np.clip((DUR - 0.2 - T) / 1.4, 0, 1)
L, R = L * master, R * master
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = [np.tanh(x / peak * 1.8) / np.tanh(1.8) * 0.9 for x in (L, R)]
pcm = (np.stack([L, R], axis=1) * 32767).astype("<i2")
with wave.open("soundtrack.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote soundtrack.wav", round(len(pcm) / SR, 2), "s")
