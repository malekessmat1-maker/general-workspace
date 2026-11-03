"""POWER score — instrument library (numpy synthesis, all original). Adapted from the studio's own earlier generators
(videos/era-ai/final-launch/scripts/make_score.py, itself from remarkable/). Three buses (music / sfx / vo) so the music can be
ducked under the voice-over independently."""
import numpy as np
SR = 48000
import os as _os
DUR = float(_os.environ.get("POWER_DUR", "165.0"))
N = int(SR * DUR)
rng = np.random.default_rng(2026)
BUS = {k: [np.zeros(N), np.zeros(N)] for k in ("music", "sfx", "vo")}
_cur = ["music"]
def use(name): _cur[0] = name
L, R = BUS["music"]  # rebound by add()
def t_(d): return np.arange(int(SR * d)) / SR
def add(sig, at, gain=1.0, pan=0.0):
    L, R = BUS[_cur[0]]
    i = int(at * SR)
    if i >= N or i < 0: return
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
    R[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))
def lp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))
def hp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (fc / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
def bp_sweep(noise, f0, f1, q=3.0, blocks=64):
    out = np.zeros_like(noise); n = len(noise); bs = n // blocks + 1
    for b in range(blocks):
        s, e = b * bs, min(n, (b + 1) * bs)
        if s >= e: break
        seg = noise[max(0, s - 256):min(n, e + 256)]
        fc = f0 * (f1 / f0) ** (b / max(1, blocks - 1))
        X = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / SR); X *= np.exp(-0.5 * ((f - fc) / (fc / q)) ** 2)
        y = np.fft.irfft(X, len(seg)); off = s - max(0, s - 256); out[s:e] = y[off:off + (e - s)]
    return out
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def noise(d): return rng.standard_normal(int(SR * d))

# ---------------- instruments ----------------
def kick(big=False):
    d = 0.6 if big else 0.42; t = t_(d)
    f = 45 + (150 if big else 120) * np.exp(-t / 0.045)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.32 if big else 0.2))
    return np.tanh(1.6 * (body + rng.standard_normal(len(t)) * np.exp(-t / 0.004) * 0.35))
def clap():
    d = 0.35; t = t_(d); e = np.zeros(len(t))
    for o in (0.0, 0.011, 0.022):
        i = int(o * SR); e[i:] += np.exp(-(t[:len(t) - i]) / 0.012)
    e += 0.6 * np.exp(-t / 0.09) * (t > 0.03)
    return bp_sweep(noise(d), 1400, 1100, q=1.4, blocks=8) * e * 2.2
def hat(open_=False):
    d = 0.18 if open_ else 0.05; t = t_(d)
    return hp(noise(d), 7000) * np.exp(-t / (0.06 if open_ else 0.012))
def snare():
    d = 0.22; t = t_(d)
    return bp_sweep(noise(d), 2500, 1800, q=0.9, blocks=6) * np.exp(-t / 0.06) * 1.6 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04) * 0.6
def saw(freq, d, detune=0.0, harmonics=12):
    t = t_(d); y = np.zeros(len(t))
    for h in range(1, harmonics + 1):
        if freq * h * (1 + detune) > 16000: break
        y += np.sin(2 * np.pi * freq * (1 + detune) * h * t) / h
    return y
def pad_chord(freqs, d, bright=900, att=0.25):
    t = t_(d); y = np.zeros(len(t))
    for fq in freqs:
        for dt in (-0.004, 0.0, 0.005): y += saw(fq, d, dt, 8)
    return lp(y, bright) * np.minimum(1, t / att) * np.minimum(1, (d - t) / 0.3) * 0.06
def bass_note(freq, d):
    t = t_(d); y = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)
    return np.tanh(1.3 * y) * np.exp(-t / 0.25) * np.minimum(1, (d - t) / 0.02)
def sub(freq, d):
    t = t_(d); return np.sin(2 * np.pi * freq * t) * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)
def riser(d, f0=300, f1=6000):
    t = t_(d); y = bp_sweep(noise(d), f0, f1, q=2.5, blocks=96)
    tone = np.sin(2 * np.pi * np.cumsum(110 * (8 ** (t / d))) / SR) * 0.25
    return (y * 1.6 + tone) * (t / d) ** 2.2
def whoosh(d=0.6, up=True):
    t = t_(d); y = bp_sweep(noise(d), 400 if up else 5000, 5000 if up else 400, q=1.8, blocks=48)
    return y * np.sin(np.pi * t / d) ** 2 * 2.0
def boom(d=2.2):
    t = t_(d); f = 38 + 60 * np.exp(-t / 0.08)
    return np.tanh(1.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7))
def crash(d=2.5):
    t = t_(d); return hp(noise(d), 3500) * np.exp(-t / 0.7) * 0.5
def shimmer(d=1.6, base=1318.5):
    t = t_(d); y = np.zeros(len(t))
    for k, fq in enumerate([base, base * 1.25, base * 1.5, base * 2.0, base * 2.5]):
        st = k * 0.07; tt = np.clip(t - st, 0, None)
        y += np.sin(2 * np.pi * fq * tt) * (t >= st) * np.exp(-tt / 0.5) * (1 + 0.3 * np.sin(2 * np.pi * 6 * tt))
    return y * 0.22
def blip(freq=880, d=0.09):
    t = t_(d); return np.sin(2 * np.pi * freq * t * (1 + 0.5 * np.exp(-t / 0.02))) * np.exp(-t / 0.03)
def pop():
    t = t_(0.08); return np.sin(2 * np.pi * (300 + 900 * np.exp(-t / 0.01)) * t) * np.exp(-t / 0.025)
def glitch(d=0.4):
    t = t_(d); y = np.sign(np.sin(2 * np.pi * (220 + 900 * (np.floor(t * 40) % 5)) * t))
    return y * (np.floor(t * 60) % 3 != 0) * np.exp(-t / 0.2) * 0.3
def zap(d=0.5):
    t = t_(d); f = 3000 * np.exp(-t / 0.08) + 200
    cr = hp(noise(d), 4000) * (rng.random(len(t)) > 0.97) * np.exp(-t / 0.2) * 3
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18) * 0.6 + cr
def projector(d):
    t = t_(d); n = bp_sweep(noise(d), 1800, 1600, q=1.2, blocks=16)
    flutter = 0.55 + 0.45 * (np.sin(2 * np.pi * 24 * t) > 0.6)
    motor = 0.25 * np.sin(2 * np.pi * 96 * t) * (1 + 0.2 * np.sin(2 * np.pi * 3 * t))
    return (n * 0.6 * flutter + motor) * np.minimum(1, t / 0.15) * np.minimum(1, (d - t) / 0.2)
def tape_start(d=0.7):
    t = t_(d); f = 40 + 180 * (t / d) ** 0.6
    return np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, t / 0.05) * np.exp(-np.maximum(0, t - d * 0.7) / 0.1) * 0.5
def tape_stop(d=0.45):
    t = t_(d); f = 220 * (1 - t / d) ** 2 + 20
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - t / d) * 0.6
def splicer():
    """guillotine splicer: blade chunk + metallic ring + tape press"""
    d = 0.35; t = t_(d)
    chunk = bp_sweep(noise(d), 3000, 1500, q=1.2, blocks=6) * np.exp(-t / 0.008) * 2.2
    ring = (np.sin(2 * np.pi * 2730 * t) + 0.6 * np.sin(2 * np.pi * 4180 * t)) * np.exp(-t / 0.06) * 0.25
    thud = np.sin(2 * np.pi * 120 * t) * np.exp(-t / 0.03) * 0.8
    return chunk + ring + thud
def deck_clunk():
    d = 0.25; t = t_(d)
    return (np.sin(2 * np.pi * 90 * t) * np.exp(-t / 0.04) + bp_sweep(noise(d), 1200, 600, q=1.0, blocks=4) * np.exp(-t / 0.015)) * 0.9
def hiss(d):
    t = t_(d); return hp(noise(d), 4000) * 0.08 * (0.85 + 0.15 * np.sin(2 * np.pi * 0.7 * t))
def mouse_click():
    d = 0.03; t = t_(d)
    return (bp_sweep(noise(d), 5000, 3500, q=2, blocks=2) * np.exp(-t / 0.002) * 1.4 + np.sin(2 * np.pi * 1800 * t) * np.exp(-t / 0.003) * 0.3)
def key_click():
    d = 0.035; t = t_(d)
    n = bp_sweep(noise(d), 3800, 2600, q=1.5, blocks=4)
    return n * np.exp(-t / 0.006) * 1.2 + np.sin(2 * np.pi * (300 + 80 * rng.random()) * t) * np.exp(-t / 0.008) * 0.4
def ping(f=1568):
    t = t_(0.5); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t / 0.12) * 0.5
def clock_tick(hi=True):
    d = 0.04; t = t_(d)
    return (np.sin(2 * np.pi * (3200 if hi else 2400) * t) * 0.5 + hp(noise(d), 2500) * 0.5) * np.exp(-t / 0.005)
def heartbeat():
    d = 0.6; t = t_(d)
    def thump(o, g):
        tt = np.clip(t - o, 0, None)
        return np.sin(2 * np.pi * (48 + 30 * np.exp(-tt / 0.03)) * tt) * np.exp(-tt / 0.09) * (t >= o) * g
    return np.tanh(2 * (thump(0, 1.0) + thump(0.17, 0.7)))
def typewriter():
    d = 0.09; t = t_(d)
    return bp_sweep(noise(d), 2200, 1200, q=1.0, blocks=4) * np.exp(-t / 0.012) * 1.8 + np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.02) * 0.7
def ding():
    t = t_(1.2); return (np.sin(2 * np.pi * 2093 * t) + 0.4 * np.sin(2 * np.pi * 5230 * t)) * np.exp(-t / 0.35) * 0.4
def drone(d, base=55.0):
    t = t_(d); y = np.zeros(len(t))
    for k, (m, dt) in enumerate([(1, 0), (1, 0.006), (1.5, -0.004), (2.0, 0.003), (2.13, 0)]):
        y += saw(base * m, d, dt, 10) * (0.7 if k < 3 else 0.35)
    return lp(y, 420) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.35 * t)) * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 0.15) * 0.18
def piano(note, d=2.4, vel=1.0):
    """felt piano: inharmonic partials, hammer thump, two-stage decay"""
    f0 = hz(note); t = t_(d); y = np.zeros(len(t)); B = 0.0004
    for n in range(1, 9):
        fn = f0 * n * np.sqrt(1 + B * n * n)
        if fn > 12000: break
        a = (1.0 / n ** 1.15) * (0.75 + 0.25 * vel)
        dec = (0.6 + 1.8 / n) * (1.3 if f0 < 200 else 1.0)
        y += a * np.sin(2 * np.pi * fn * t + n) * (0.65 * np.exp(-t / (dec * 0.25)) + 0.35 * np.exp(-t / dec))
    ham = lp(noise(d), 900) * np.exp(-t / 0.01) * 0.25
    y = lp(y + ham, 2400 + 2600 * vel) * np.minimum(1, t / 0.004) * np.minimum(1, (d - t) / 0.2)
    return y * 0.33 * vel
def brass(notes, d=1.4, bright=2600):
    """synth-brass stab: detuned saws, fast filter swell, sub + air"""
    t = t_(d); y = np.zeros(len(t))
    for nt in notes:
        for dt in (-0.006, 0.0, 0.007): y += saw(hz(nt), d, dt, 14)
    env = np.minimum(1, t / 0.03) * (0.55 + 0.45 * np.exp(-t / 0.18)) * np.exp(-t / (d * 0.55))
    # brightness envelope: blend of a bright and a dark copy
    y = lp(y, bright) * (0.35 + 0.65 * np.exp(-t / 0.25)) + lp(y, 700) * 0.6
    s = np.sin(2 * np.pi * hz(notes[0] - 12) * t) * np.exp(-t / 0.6) * 0.8
    return np.tanh(1.2 * (y * 0.09 * env + s * 0.5 * env))
def beats(a, b, step=0.5):
    x = a
    while x < b - 1e-6:
        yield round(x, 4); x += step
MINOR = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]   # Am F C G
MAJOR = [[48, 52, 55, 59], [55, 59, 62], [57, 60, 64], [53, 57, 60, 64]]   # Cmaj7 G Am Fmaj7
BASS_MIN = [45, 41, 36, 43]; BASS_MAJ = [36, 43, 45, 41]
def pads(a, b, chords, bright, g=1.0, bar=2.0):
    st = a; k = 0
    while st < b - 1e-6:
        d = min(bar, b - st); ch = chords[k % len(chords)]
        add(pad_chord([hz(n + 12) for n in ch], d + 0.1, bright), st, g, -0.25)
        add(pad_chord([hz(n) for n in ch], d + 0.1, bright * 0.8), st, g * 0.8, 0.25)
        st += bar; k += 1
def groove(a, b, g=1.0, chords=MINOR, bassline=BASS_MIN, bright=1400):
    pads(a, b, chords, bright, 0.85 * g)
    for x in beats(a, b): add(kick(), x, 0.86 * g)
    for x in beats(a + 0.5, b, 1.0): add(clap(), x, 0.5 * g)
    for x in beats(a + 0.25, b): add(hat(open_=(int(round(x * 2)) % 4 == 3)), x, 0.16 * g, 0.35)
    for x in beats(a + 0.125, b, 0.25): add(hat(), x, 0.05 * g, -0.4)
    for x in beats(a, b, 0.25): add(bass_note(hz(bassline[int((x - a) // 2) % 4]), 0.22), x, 0.34 * g)
def typing(a, b, gain=0.22):
    n = max(1, int((b - a) / 0.036))
    for k in range(n): add(key_click(), a + k * 0.036 + 0.006 * ((k * 7) % 3), gain, 0.25)
