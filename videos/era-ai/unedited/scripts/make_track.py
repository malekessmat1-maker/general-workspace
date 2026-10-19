"""Synthesize the "Unedited" soundtrack: 58 s, 100 BPM (beat 0.6 s, bar 2.4 s), A minor, 48 kHz stereo.

Act 1 (0-26.4 s) is a sparse piano with a clock that gets louder; 26.4-28.8 drops to near silence;
the drop at 28.8 s brings drums, bass and bright piano chords; 48 s resolves; the tail rings out to 58 s.
Times match the scene table in index.html.

Run: python scripts/make_track.py  ->  assets/audio/unedited.wav
"""

import wave
from pathlib import Path

import numpy as np

SR = 48000
DUR = 58.0
BEAT = 0.6
BAR = 2.4
N = int(SR * DUR)
rng = np.random.default_rng(20261019)
L = np.zeros(N)
R = np.zeros(N)
VERB = np.zeros(N)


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


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def piano(n, sec=2.5, vel=1.0):
    """Additive piano-ish tone: inharmonic partials, fast attack, two-stage decay, hammer click."""
    x = t(sec)
    f0 = midi(n)
    s = np.zeros_like(x)
    for k, a in ((1, 1.0), (2, 0.45), (3, 0.22), (4, 0.12), (5, 0.06), (6, 0.03)):
        fk = f0 * k * np.sqrt(1 + 0.0004 * k * k)
        s += a * np.sin(2 * np.pi * fk * x) * np.exp(-x * (1.2 + 0.9 * k))
    env = np.minimum(1, x / 0.004) * (0.7 * np.exp(-x * 2.2) + 0.3 * np.exp(-x * 0.5))
    click = fft_filter(noise(sec), lo=1500, hi=6000) * np.exp(-x * 300) * 0.04
    return (s * env + click) * vel * 0.35


def saw(freq, sec, detune=0.0):
    x = t(sec)
    out = np.zeros_like(x)
    for d in (-detune, 0, detune):
        out += 2 * ((x * freq * (1 + d)) % 1.0) - 1
    return out / 3


def pad(n_list, sec):
    x = t(sec)
    s = sum(saw(midi(n), sec, 0.006) for n in n_list)
    s = fft_filter(s, hi=1100)
    return s * np.minimum(1, x / 0.8) * np.minimum(1, (sec - x) / 0.8)


def bass(n, sec):
    x = t(sec)
    f = midi(n)
    s = fft_filter(saw(f, sec, 0.004), hi=380) + np.sin(2 * np.pi * f * x) * 0.9
    return s * np.minimum(1, x / 0.005) * np.exp(-x * 1.8)


def kick(gain=1.0):
    x = t(0.45)
    f = 45 + 80 * np.exp(-x * 26)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 7)
    return np.tanh(body * 1.5) * gain


def clap():
    x = t(0.3)
    n = fft_filter(noise(0.3), lo=900, hi=6000)
    env = np.exp(-x * 20)
    for off in (0.0, 0.011, 0.022):
        env = env + np.where(x > off, np.exp(-(x - off) * 160), 0) * 0.6
    return n * env * 0.45


def hat(open_=False):
    sec = 0.25 if open_ else 0.05
    x = t(sec)
    return fft_filter(noise(sec), lo=7500) * np.exp(-x * (14 if open_ else 75)) * 0.3


def tick(gain):
    x = t(0.05)
    tone = np.sin(2 * np.pi * 3100 * x) * np.exp(-x * 180)
    body = fft_filter(noise(0.05), lo=2000, hi=8000) * np.exp(-x * 260) * 0.4
    return (tone + body) * gain * 0.2


def impact(size=1.0, sec=3.5):
    x = t(sec)
    f = 30 + 60 * np.exp(-x * 8)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.4)
    crash = fft_filter(noise(sec), lo=400) * np.exp(-x * 2.8) * 0.3
    return np.tanh((boom * 1.3 + crash) * size)


def riser(sec):
    x = t(sec)
    k = x / sec
    f = 180 * (6 ** k)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.12
    n = noise(sec)
    return (tone + fft_filter(n, hi=1500) * (1 - k) * 0.2 + fft_filter(n, lo=3000) * k * 0.3) * k**1.8


def whoosh(sec=0.7):
    x = t(sec)
    return fft_filter(noise(sec), lo=500, hi=6000) * np.sin(np.pi * x / sec) ** 2 * 0.35


# Am - F - C - G (one chord per bar). Voicings in MIDI.
CHORDS = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]]
ROOTS = [45, 41, 48, 43]


# ---------- Act 1: piano, waiting, the clock ----------
for b in range(11):  # 0 .. 26.4
    at = b * BAR
    ch = CHORDS[b % 4]
    # gentle arpeggio: root, fifth, third, octave on beats 1-4
    for k, n in enumerate([ch[0] - 12, ch[2], ch[1] + 12, ch[0] + 12]):
        vel = 0.55 if b < 4 else 0.7
        if 7 <= b <= 8 and k % 2:  # the "goes cold" bars thin out
            continue
        place(piano(n, 2.6, vel), at + k * BEAT, 1.0, pan=(k - 1.5) * 0.25, verb=0.6)
    if b >= 2:
        place(pad([n - 12 for n in ch], BAR + 0.4), at, 0.035, verb=0.4)
# clock: starts at 12.0 (the "all night" checklist), louder and faster until 21.6
for i in range(int((21.6 - 12.0) / (BEAT / 2))):
    at = 12.0 + i * BEAT / 2
    place(tick(0.4 + 0.9 * i / 32), at, 1.0, pan=0.35 if i % 2 else -0.35)
# 16.8: "goes cold" - low sub swell and a soft impact
place(impact(0.6), 16.8, 0.5)
# 21.6: stat - single high notes
for k, n in enumerate([76, 72, 74, 72]):
    place(piano(n, 3.0, 0.5), 21.6 + k * 1.2, 1.0, verb=0.9)

# ---------- 26.4 - 28.8: hold breath ----------
place(riser(2.4), 26.4, 0.7)

# ---------- Act 2: the drop ----------
DROP, END = 28.8, 48.0
place(impact(1.0), DROP, 0.75)
for b in range(int((END - DROP) / BEAT)):
    at = DROP + b * BEAT
    place(kick(), at, 0.85)
    if b % 2 == 1:
        place(clap(), at, 0.65, verb=0.3)
    place(hat(), at + BEAT / 2, 0.6, pan=0.3)
    place(hat(), at + BEAT / 4, 0.2, pan=-0.3)
    place(hat(), at + 3 * BEAT / 4, 0.2, pan=-0.3)
    if b % 8 == 7:
        place(hat(True), at + BEAT / 2, 0.35)
    root = ROOTS[int((at - DROP) // BAR) % 4]
    place(bass(root, BEAT * 0.9), at + BEAT / 2, 0.5)
for bar in range(int((END - DROP) / BAR)):
    at = DROP + bar * BAR
    ch = CHORDS[bar % 4]
    # bright piano chord stabs on beat 1 and the "and" of 2
    for off, vel in ((0, 0.9), (BEAT * 1.5, 0.6), (BEAT * 3, 0.5)):
        for n in ch:
            place(piano(n + 12, 1.6, vel * 0.55), at + off, 1.0, verb=0.4)
    place(pad(ch, BAR + 0.3), at, 0.05, verb=0.5)
for at in (33.6, 38.4, 43.2):
    place(whoosh(0.7), at - 0.5, 0.6)
place(riser(2.4), 45.6, 0.6)

# ---------- 48: resolve, statements ----------
place(impact(1.2), 48.0, 0.9)
for b in range(4):  # half-time under the statements
    at = 48.0 + b * 1.2
    place(kick(0.8), at, 0.8)
    if b % 2:
        place(clap(), at, 0.5, verb=0.6)
for n in CHORDS[0]:
    place(piano(n + 12, 4.5, 0.6), 48.0, 1.0, verb=0.8)
place(pad(CHORDS[1], 4.8), 48.0, 0.06, verb=0.6)

# ---------- 52.8: logo hit, final chord rings out ----------
place(impact(1.1), 52.8, 0.8)
for n in [45, 57, 60, 64, 69, 72]:
    place(piano(n, 5.2, 0.6), 52.8, 1.0, verb=1.0)
place(pad([57, 60, 64, 69], 5.2), 52.8, 0.07, verb=0.8)

# ---------- reverb + master ----------
ir_len = int(SR * 2.6)
ir = rng.standard_normal(ir_len) * np.exp(-np.arange(ir_len) / SR * 2.4)
ir = fft_filter(ir, lo=200, hi=6500)
ir /= np.sqrt(np.sum(ir**2))
size = 1 << int(np.ceil(np.log2(N + ir_len)))
wet = np.fft.irfft(np.fft.rfft(VERB, size) * np.fft.rfft(ir, size), size)[:N]
L += wet * 0.4
R += np.roll(wet, int(SR * 0.017)) * 0.4

fade = np.ones(N)
fs = int(SR * 1.5)
fade[-fs:] = np.linspace(1, 0, fs) ** 2
mix = np.stack([L, R], axis=1) * fade[:, None]
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix *= 0.89 / np.max(np.abs(mix))

out = Path(__file__).resolve().parent.parent / "assets/audio/unedited.wav"
with wave.open(str(out), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print(f"wrote {out} ({DUR:.1f}s)")
