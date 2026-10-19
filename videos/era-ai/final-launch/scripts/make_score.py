#!/usr/bin/env python3
"""ERA AI "130 Years of the Edit" — original score + sound design, synthesised from scratch (numpy), mixed with ffmpeg.

Instrument library adapted from ../remarkable/scripts/make_track.py (kick, clap, hats, pads, bass, risers, whooshes,
projector, typewriter, heartbeat ...) plus new voices for this film: felt piano, splicer click, tape transport + hiss,
mouse clicks, notification pings and a synth-brass section.

Usage:  python3 scripts/make_score.py hero    -> assets/audio/hero.wav    (60.0 s)
        python3 scripts/make_score.py teaser  -> assets/audio/teaser.wav  (15.0 s)
Cue sheets mirror STORYBOARD.md (hero) and the teaser table in BRIEF.md. Loudness is finalised again after render.
"""
import os, sys, subprocess, json, wave
import numpy as np

VARIANT = sys.argv[1] if len(sys.argv) > 1 else "hero"
SR = 48000
DUR = {"hero": 60.0, "teaser": 15.0}[VARIANT]
N = int(SR * DUR)
rng = np.random.default_rng(130)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "audio"); TMP = os.path.join(ROOT, "renders", "audio")
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
L = np.zeros(N); R = np.zeros(N)

def t_(d): return np.arange(int(SR * d)) / SR
def add(sig, at, gain=1.0, pan=0.0):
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
def rewind_from_mix(a, b, d):
    rev = (L[int(a * SR):int(b * SR)] + R[int(a * SR):int(b * SR)])[::-1] * 0.5
    idx = np.linspace(0, len(rev) - 1, int(d * SR))
    rw = np.interp(idx, np.arange(len(rev)), rev); t = t_(d)
    rw = hp(rw, 300) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t))
    return (rw * 1.4 + hp(noise(d), 3000) * 0.12) * np.minimum(1, t / 0.08) * np.minimum(1, (d - t) / 0.06)

def beats(a, b, step=0.5):
    x = a
    while x < b - 1e-6:
        yield round(x, 4); x += step
def gap(a, b, fade=0.02):
    g0, g1 = int(a * SR), int(b * SR); f = np.linspace(1, 0, int(fade * SR))
    L[g0 - len(f):g0] *= f; R[g0 - len(f):g0] *= f; L[g0:g1] = 0; R[g0:g1] = 0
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
def transform(enter):
    add(blip(520, 0.1), enter, 0.35); add(whoosh(0.45, True), enter - 0.05, 0.45)

# ======================================================================================
if VARIANT == "hero":
    # ---------- 1. 1888 (0-3) ----------
    add(tape_start(0.6), 0.0, 0.45)
    add(projector(6.3), 0.15, 0.2)
    add(piano(45, 4.0, 0.7), 0.35, 0.9); add(piano(57, 3.0, 0.5), 0.36, 0.5)
    add(piano(64, 2.6, 0.55), 1.30, 0.75)       # "someone filmed the first moment"
    add(piano(69, 2.6, 0.45), 2.10, 0.6)
    add(sub(55, 3.0), 0.3, 0.25)
    # ---------- 2. film (3-7): piano on the cuts, splicer, reels ----------
    for at, n, v in ((3.00, 60, 0.6), (3.62, 64, 0.55), (4.25, 67, 0.6), (4.75, 64, 0.5), (5.25, 65, 0.65), (6.25, 69, 0.6)):
        add(piano(n, 2.0, v), at, 0.75); add(piano(n - 12, 2.0, v * 0.6), at, 0.4)
    add(piano(41, 4.2, 0.6), 5.25, 0.6)
    add(splicer(), 5.85, 0.8); add(splicer(), 6.02, 0.35)
    pads(3.0, 7.0, [[57, 60, 64], [53, 57, 60]], 500, 0.45)
    # ---------- 3. tape (7-10.5) ----------
    add(deck_clunk(), 6.98, 0.8); add(tape_start(0.5), 7.0, 0.35)
    add(hiss(3.5), 7.0, 1.0)
    for at, n in ((7.0, 64), (7.5, 67), (8.0, 69), (8.5, 72), (9.0, 69), (9.5, 72), (10.0, 74)):
        add(piano(n, 1.4, 0.55), at, 0.55)
    for x in beats(7.0, 10.5, 0.5): add(kick(), x, 0.28)
    pads(7.0, 10.5, MINOR, 650, 0.55)
    add(drone(3.5, 55.0), 7.0, 0.6)
    add(deck_clunk(), 9.75, 0.6); add(tape_stop(0.4), 10.1, 0.5); add(glitch(0.3), 10.2, 0.35)
    # ---------- 4. digital (10.5-14.5): clicks, keys, pings, rising tension ----------
    add(drone(8.0, 55.0), 10.5, 0.9, -0.1); add(drone(8.0, 82.4), 10.5, 0.4, 0.2)
    clicks = [10.62, 10.9, 11.05, 11.4, 11.55, 11.7, 12.1, 12.24, 12.6, 12.75, 12.85, 13.2, 13.3, 13.4, 13.5, 13.62, 13.75, 13.86, 14.0, 14.1, 14.2, 14.28, 14.36, 14.44]
    for k, c in enumerate(clicks): add(mouse_click(), c, 0.35, 0.3 * ((k % 3) - 1))
    typing(13.30, 13.90, 0.2)
    for at, f in ((11.25, 1568), (12.35, 1760), (13.1, 1568), (13.95, 2093)): add(ping(f), at, 0.16, 0.4)
    for at, n in ((10.5, 57), (11.6, 60), (12.6, 57), (13.3, 64)): add(piano(n, 1.6, 0.5), at, 0.5)
    for x in beats(10.5, 14.5, 1.0): add(heartbeat(), x, 0.35)
    add(riser(4.0, 120, 2400), 10.6, 0.22)
    # ---------- 5. forever (14.5-18): the clock ----------
    for x in beats(14.5, 18.0, 1.0): add(heartbeat(), x, 0.55)
    for k, x in enumerate(beats(14.5, 15.5)): add(clock_tick(k % 2 == 0), x, 0.24, 0.35)
    for k, x in enumerate(beats(15.5, 16.25, 1 / 12)): add(clock_tick(k % 2 == 0), x, 0.16, 0.35)   # spinning clock
    for k, x in enumerate(beats(16.25, 17.85, 0.25)): add(clock_tick(k % 2 == 0), x, 0.22, 0.35)
    add(piano(45, 3.5, 0.8), 14.5, 0.8); add(piano(52, 3.0, 0.6), 15.4, 0.55); add(piano(53, 3.0, 0.7), 16.25, 0.6)
    add(riser(2.6, 120, 3000), 15.2, 0.3)
    add(whoosh(0.5, up=False), 17.4, 0.5)
    gap(17.92, 18.55, 0.03)
    # ---------- 6. the turn (18-21) ----------
    t = t_(0.9); add(np.sin(2 * np.pi * (300 + 900 * t / 0.9) * t) * np.minimum(1, t / 0.05) * np.exp(-t / 0.7) * 0.18, 18.55, 1.0)  # line draws
    add(piano(76, 2.0, 0.4), 18.95, 0.35); add(piano(81, 2.4, 0.45), 19.75, 0.4)
    add(sub(41.2, 1.6), 19.0, 0.25)
    add(zap(0.6), 20.35, 0.55); add(shimmer(1.2, 987.8), 20.4, 0.45)
    for k in range(8): add(blip(1760 + 160 * (k % 4), 0.04), 20.45 + k * 0.04, 0.05, (k % 7 - 3) / 3.5)
    add(riser(0.65, 200, 11000), 20.35, 0.55); add(whoosh(0.35, True), 20.65, 0.35)
    gap(20.97, 21.0, 0.01)
    # ---------- 7. ERA (21-45): full groove ----------
    groove(21.0, 41.5)
    add(kick(big=True), 21.0, 1.0); add(boom(), 21.0, 0.9); add(crash(), 21.0, 0.6)
    for a, b, enter in ((21.10, 21.52, 21.70), (24.60, 25.20, 25.35), (28.10, 28.48, 28.65), (31.60, 32.40, 32.55), (35.10, 35.62, 35.78)):
        typing(a, b); transform(enter)
    for c in (24.5, 28.0, 31.5, 35.0, 38.5, 41.5): add(whoosh(0.4, True), c - 0.32, 0.45); add(crash(), c, 0.14)
    for k, at in enumerate((22.9, 23.3, 23.7)): add(blip(880 + 120 * k, 0.07), at, 0.2, -0.3 + 0.3 * k)    # caption looks
    add(riser(0.9, 300, 3000), 26.0, 0.15)                                                             # cinematic swell
    add(boom(1.5), 25.4, 0.35)
    for i, at in enumerate((29.2, 29.45, 29.7, 30.05, 30.3, 30.6)): add(pop(), at, 0.35, -0.6 + 0.24 * i)   # stickers
    add(glitch(0.3), 32.6, 0.4); add(whoosh(0.3, False), 33.4, 0.35); add(blip(660, 0.08), 33.45, 0.25); add(blip(990, 0.08), 33.85, 0.25)
    add(shimmer(1.4, 1046.5), 35.8, 0.4); add(riser(1.0, 600, 8000), 35.8, 0.18)                       # Style DNA
    for k in range(10): add(blip(1200 + 90 * k, 0.04), 35.9 + k * 0.08, 0.06, (k % 5 - 2) / 2.5)
    typing(38.65, 39.45, 0.2); add(pop(), 39.55, 0.4); add(blip(784, 0.08), 39.95, 0.25); add(pop(), 40.1, 0.35)   # chat
    add(shimmer(0.8, 1318.5), 40.35, 0.3)
    # wall crescendo 41.5-45
    groove(41.5, 45.0, 1.05, bright=2000)
    for i, at in enumerate((42.0, 42.5, 43.0, 43.5)):
        add(kick(big=True), at, 0.65); add(boom(1.4), at, 0.3 + 0.05 * i); add(brass([57, 64, 69] if i % 2 == 0 else [53, 60, 65], 0.5), at, 0.35)
    add(riser(1.6, 200, 9000), 43.4, 0.45)
    # ---------- 8. climax (45-47.5) ----------
    pads(45.0, 47.5, MINOR, 2400, 1.0)
    for x in beats(45.0, 46.25, 0.25): add(kick(), x, 1.0)
    for x in beats(46.25, 47.35, 0.125):
        f = (x - 46.25) / 1.1; add(kick(), x, 0.5 + 0.35 * f); add(snare(), x, 0.15 + 0.3 * f)
    for x in beats(45.0, 47.25, 0.125): add(hat(), x, 0.1, 0.3)
    for x in beats(45.0, 47.25, 0.25): add(bass_note(hz(BASS_MIN[int((x - 45) // 0.5) % 4]), 0.2), x, 0.36)
    add(riser(2.4, 200, 12000), 45.0, 0.95)
    add(kick(big=True), 47.35, 1.0); add(boom(), 47.35, 1.0); add(crash(), 47.35, 0.6); add(brass([45, 52, 57, 64], 0.6, 3200), 47.35, 0.6)
    gap(47.49, 48.7, 0.012)
    # ---------- 9. twist (47.5-55) ----------
    add(heartbeat(), 47.55, 0.7); add(heartbeat(), 48.3, 0.6)
    for k in range(15): add(typewriter(), 47.72 + k * 0.042 + 0.01 * ((k * 5) % 3), 0.3, 0.1)   # "One more thing."
    add(ding(), 48.40, 0.3)
    add(rewind_from_mix(0.0, 47.4, 1.3), 48.7, 0.8); add(tape_stop(0.35), 49.66, 0.45); add(glitch(0.3), 48.7, 0.4)
    add(deck_clunk(), 49.98, 0.7); add(projector(0.9), 50.0, 0.2)
    pads(50.0, 54.9, [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64]], 1100, 0.75, bar=1.3)
    for x in beats(50.6, 54.6, 0.5): add(kick(), x, 0.45); add(hat(), x + 0.25, 0.08, 0.3)
    for at, ch, g in ((50.6, [45, 52, 57, 64], 0.6), (51.9, [41, 48, 53, 60], 0.65), (53.2, [48, 55, 60, 67], 0.8)):
        add(brass(ch, 1.3, 3000), at, g); add(kick(big=True), at, 0.8); add(boom(1.6), at, 0.5)
    add(crash(), 53.2, 0.4); add(shimmer(1.2, 1318.5), 53.3, 0.35)
    add(riser(0.8, 400, 9000), 54.2, 0.4); add(whoosh(0.4, True), 54.65, 0.45)
    gap(54.97, 55.0, 0.01)
    # ---------- 10. end card (55-60): warm resolve + logo shimmer ----------
    F = 55.0
    add(kick(big=True), F, 0.9); add(boom(), F, 0.7); add(crash(), F, 0.45)
    add(shimmer(2.2, 1318.5), F + 0.55, 0.8)
    pads(F, 60.0, MAJOR, 1700, 1.0)
    add(piano(60, 4.0, 0.6), F, 0.7); add(piano(64, 4.0, 0.5), F + 0.02, 0.5); add(piano(67, 4.0, 0.5), F + 0.04, 0.5)
    for x in beats(F + 1.0, 59.0, 1.0): add(kick(), x, 0.5)
    for x in beats(F + 0.5, 59.0): add(hat(), x, 0.08, 0.3)
    for x in beats(F, 59.0, 0.5): add(bass_note(hz(BASS_MAJ[int((x - F) // 2) % 4]), 0.4), x, 0.22)
    add(pop(), 57.0, 0.4); add(blip(784, 0.12), 57.02, 0.25)
    add(whoosh(0.35, True), 58.0, 0.3); add(shimmer(1.4, 1760), 58.2, 0.4)
    add(piano(72, 2.6, 0.5), 58.2, 0.5)

else:  # ---------------- 15 s teaser ----------------
    # 0-3.2 history flash: one hit per era + year
    add(tape_start(0.5), 0.0, 0.4); add(projector(1.4), 0.0, 0.3)
    for at, n in ((0.0, 45), (0.8, 57), (1.4, 60), (2.0, 64)): add(piano(n, 1.8, 0.7), at, 0.75); add(kick(), at, 0.5)
    add(splicer(), 1.05, 0.7); add(deck_clunk(), 1.4, 0.6); add(hiss(0.6), 1.4, 1.0)
    for c in (2.05, 2.2, 2.3, 2.38, 2.45): add(mouse_click(), c, 0.35)
    for k, x in enumerate(beats(2.4, 3.15, 0.125)): add(clock_tick(k % 2 == 0), x, 0.2, 0.3)
    add(heartbeat(), 2.4, 0.55); add(riser(1.0, 200, 3000), 2.2, 0.3)
    gap(3.15, 3.4, 0.03)
    # 3.2-5.0 turn
    t = t_(0.6); add(np.sin(2 * np.pi * (300 + 900 * t / 0.6) * t) * np.minimum(1, t / 0.05) * np.exp(-t / 0.5) * 0.18, 3.4, 1.0)
    add(piano(76, 1.6, 0.4), 3.55, 0.35); add(piano(81, 1.8, 0.45), 3.95, 0.4)
    add(zap(0.5), 4.4, 0.55); add(shimmer(0.9, 987.8), 4.45, 0.4); add(riser(0.55, 200, 11000), 4.45, 0.5)
    gap(4.98, 5.0, 0.01)
    # 5.0-10.5 ERA
    groove(5.0, 10.5)
    add(kick(big=True), 5.0, 1.0); add(boom(), 5.0, 0.9); add(crash(), 5.0, 0.6)
    for a, b, enter in ((5.05, 5.45, 5.55), (6.85, 7.35, 7.45), (8.65, 9.15, 9.25)): typing(a, b); transform(enter)
    for c in (6.8, 8.6): add(whoosh(0.4, True), c - 0.3, 0.45); add(crash(), c, 0.14)
    add(riser(1.0, 300, 9000), 9.5, 0.45)
    # 10.5-12.5 Edited by ERA
    add(kick(big=True), 10.5, 0.9); add(boom(1.6), 10.5, 0.6); add(brass([45, 52, 57, 64], 1.2, 3000), 10.5, 0.6)
    pads(10.5, 12.45, [[45, 52, 57, 60], [48, 55, 60, 64]], 1100, 0.7, bar=1.0)
    add(brass([48, 55, 60, 67], 1.2, 3200), 11.3, 0.75); add(crash(), 11.3, 0.35)
    add(whoosh(0.4, True), 12.15, 0.45); gap(12.47, 12.5, 0.01)
    # 12.5-15 end card
    F = 12.5
    add(kick(big=True), F, 0.9); add(boom(), F, 0.7); add(crash(), F, 0.45); add(shimmer(2.0, 1318.5), F + 0.35, 0.8)
    pads(F, 15.0, MAJOR, 1700, 1.0, bar=1.25)
    add(piano(60, 2.5, 0.6), F, 0.7); add(piano(64, 2.5, 0.5), F + 0.02, 0.5); add(piano(67, 2.5, 0.5), F + 0.04, 0.5)
    for x in beats(F + 0.5, 14.5, 0.5): add(hat(), x, 0.08, 0.3)
    add(pop(), 13.5, 0.4); add(shimmer(1.0, 1760), 14.0, 0.35)

# ---------------- master ----------------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.1) / 1.1
fo = int(0.9 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
mix /= np.max(np.abs(mix)) + 1e-9; mix *= 0.89
raw = os.path.join(TMP, f"{VARIANT}-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())
p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"):p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
out = os.path.join(OUT, f"{VARIANT}.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), out], check=True)
print("measured", m["input_i"], "LUFS ->", out)
