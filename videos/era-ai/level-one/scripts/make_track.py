#!/usr/bin/env python3
"""ERA AI "LEVEL ONE" — synthesised score + SFX (numpy only), mixed to -14 LUFS / <= -1 dBTP with ffmpeg.
Instrument library adapted from ../remarkable/scripts/make_track.py. Cue sheet = STORYBOARD.md = film/main.js timings.
  0-9.75 desk: room tone, fridge hum, clock, keystrokes (CTRL+Z x3), mouse, exhale
  7-9.75 the pull: playhead ping, low swell, air sucked out, pixel crunch, brace   9.75-11 tunnel whoosh   11.0-11.6 SILENCE
  11.6-20.35 world: ambient pad, whip whooshes, HUD boot chime 15.0, spark pings, console unfold, holo typing
  20.35 DROP: 120 BPM synthwave/game score (beat grid from 20.35), building per ability; ABILITY UNLOCKED sting on every card
  41 boss: rumble + heavy variation; 43.85 beam charge; 45.55 shatter; 45.85 level-complete fanfare
  47-49 warm major chord; 49.95 reverse whoosh; 51.0 thud; 53.5 paper crumple; 54.3 exhale; 55-59 end card shimmer; 59-61.8 stinger
Usage: python3 scripts/make_track.py   (writes assets/audio/era-level-one.wav)
"""
import os, subprocess, json, wave
import numpy as np

SR = 48000
DUR = 62.0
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



# ---------- extra instruments for this film ----------
def projector(d):
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 1800, 1600, q=1.2, blocks=16)
    flutter = 0.55 + 0.45 * (np.sin(2 * np.pi * 24 * t) > 0.6)
    motor = 0.25 * np.sin(2 * np.pi * 96 * t) * (1 + 0.2 * np.sin(2 * np.pi * 3 * t))
    return (n * 0.6 * flutter + motor) * np.minimum(1, t / 0.15) * np.minimum(1, (d - t) / 0.2)

def tape_start(d=0.8):
    t = t_(d)
    f = 40 + 180 * (t / d) ** 0.6
    return np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.minimum(1, t / 0.05) * np.exp(-np.maximum(0, t - d * 0.7) / 0.1) * 0.5

def snare():
    d = 0.22
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 2500, 1800, q=0.9, blocks=6) * np.exp(-t / 0.06)
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.04)
    return (n * 1.6 + body * 0.6)

def drone(d, base=55.0):
    t = t_(d)
    y = np.zeros(len(t))
    for k, (m, dt) in enumerate([(1, 0), (1, 0.006), (1.5, -0.004), (2.0, 0.003), (2.13, 0)]):  # minor-2nd rub on top
        y += saw(base * m, d, dt, 10) * (0.7 if k < 3 else 0.35)
    y = lp_fast(y, 420)
    sw = 0.6 + 0.4 * np.sin(2 * np.pi * 0.35 * t)
    return y * sw * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 0.15) * 0.18

def heartbeat():
    d = 0.5
    t = t_(d)
    def thump(o, g):
        tt = np.clip(t - o, 0, None)
        return np.sin(2 * np.pi * (48 + 30 * np.exp(-tt / 0.03)) * tt) * np.exp(-tt / 0.09) * (t >= o) * g
    return np.tanh(2 * (thump(0, 1.0) + thump(0.16, 0.7)))

def clock_tick(hi=True):
    d = 0.04
    t = t_(d)
    return (np.sin(2 * np.pi * (3200 if hi else 2400) * t) * 0.5 + hp_fast(rng.standard_normal(len(t)), 2500) * 0.5) * np.exp(-t / 0.005)

def key_click():
    d = 0.035
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 3800, 2600, q=1.5, blocks=4)
    thock = np.sin(2 * np.pi * (300 + 80 * rng.random()) * t) * np.exp(-t / 0.008)
    return (n * np.exp(-t / 0.006) * 1.2 + thock * 0.4)

def typewriter():
    d = 0.09
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 2200, 1200, q=1.0, blocks=4) * np.exp(-t / 0.012)
    clunk = np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.02)
    return n * 1.8 + clunk * 0.7

def ding():
    t = t_(1.2)
    return (np.sin(2 * np.pi * 2093 * t) + 0.4 * np.sin(2 * np.pi * 5230 * t)) * np.exp(-t / 0.35) * 0.4

def zap(d=0.5):
    t = t_(d)
    f = 3000 * np.exp(-t / 0.08) + 200
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
    cr = hp_fast(rng.standard_normal(len(t)), 4000) * (rng.random(len(t)) > 0.97) * np.exp(-t / 0.2) * 3
    return y * 0.6 + cr

def scratch(d=0.35):
    t = t_(d)
    # vinyl scratch: noise + tone through a fast back-and-forth pitch wobble
    w = np.sin(2 * np.pi * 7 * t)
    f = 600 + 900 * w
    tone = np.sin(2 * np.pi * np.cumsum(np.abs(f)) / SR)
    n = bp_sweep(rng.standard_normal(len(t)), 900, 2600, q=1.5, blocks=12)
    return (tone * 0.5 + n) * np.abs(w) ** 0.5 * np.exp(-t / 0.25)

def tape_stop(d=0.45):
    t = t_(d)
    f = 220 * (1 - t / d) ** 2 + 20
    return np.tanh(2 * saw(1, d, 0, 1) * 0) + np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 - t / d) * 0.6


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)

def beats(a, b, step=BEAT):
    x = a
    while x < b - 1e-6:
        yield round(x, 4)
        x += step

def gap(a, b, fade=0.02):
    g0, g1 = int(a * SR), int(b * SR)
    f = np.linspace(1, 0, int(fade * SR))
    L[g0 - len(f):g0] *= f; R[g0 - len(f):g0] *= f
    L[g0:g1] = 0; R[g0:g1] = 0

def pads(a, b, chords, bright, g=1.0, bar=2.0):
    st = a; k = 0
    while st < b - 1e-6:
        d = min(bar, b - st)
        ch = chords[k % len(chords)]
        add(pad_chord([hz(n + 12) for n in ch], d + 0.1, bright), st, g, -0.25)
        add(pad_chord([hz(n) for n in ch], d + 0.1, bright * 0.8), st, g * 0.8, 0.25)
        st += bar; k += 1

def room_tone(d):
    t = t_(d)
    hum = 0.5 * np.sin(2 * np.pi * 60 * t) + 0.25 * np.sin(2 * np.pi * 120 * t) + 0.1 * np.sin(2 * np.pi * 180 * t)
    hiss = lp_fast(rng.standard_normal(len(t)), 900) * 0.6
    return (hum * 0.35 + hiss) * np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.3)

def breath(d=1.3, out=True):
    t = t_(d)
    n = bp_sweep(rng.standard_normal(len(t)), 900 if out else 600, 500 if out else 1200, q=0.8, blocks=16)
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** (1.5 if out else 2.5)
    return n * e * 1.4

def mouse_click():
    d = 0.03; t = t_(d)
    return hp_fast(rng.standard_normal(len(t)), 2000) * np.exp(-t / 0.003) + np.sin(2 * np.pi * 1800 * t) * np.exp(-t / 0.004) * 0.4

def holo_key():
    d = 0.06; t = t_(d)
    f = 1900 + 300 * rng.random()
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.012) * 0.6 + hp_fast(rng.standard_normal(len(t)), 5000) * np.exp(-t / 0.003) * 0.4

def sting():
    """signature ABILITY UNLOCKED sting: square-ish 3-note rise + sparkle + thump."""
    d = 1.1; t = t_(d); y = np.zeros(len(t))
    for k, n in enumerate([76, 81, 88]):
        st = k * 0.065; tt = np.clip(t - st, 0, None); g = (t >= st) * np.exp(-tt / (0.18 if k < 2 else 0.5))
        f = hz(n)
        y += (np.sign(np.sin(2 * np.pi * f * tt)) * 0.35 + np.sin(2 * np.pi * f * tt)) * g * 0.5
    y = lp_fast(y, 6000)
    th = np.sin(2 * np.pi * (60 + 80 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.12)
    return y * 0.55 + th * 0.6 + shimmer(d, 1760)[: len(t)] * 0.6

def chime(n0=84):
    d = 0.5; t = t_(d)
    return (np.sin(2 * np.pi * hz(n0) * t) + 0.5 * np.sin(2 * np.pi * hz(n0 + 7) * t)) * np.exp(-t / 0.15) * 0.4

def fanfare():
    d = 2.2; t = t_(d); y = np.zeros(len(t))
    seq = [(0.0, [60, 64, 67]), (0.16, [64, 67, 72]), (0.32, [67, 72, 76]), (0.5, [72, 76, 79, 84])]
    for st, ch in seq:
        tt = np.clip(t - st, 0, None); g = (t >= st) * np.exp(-tt / (0.25 if st < 0.5 else 0.9))
        for n in ch:
            for dt in (-0.003, 0.004):
                y += saw(hz(n), d, dt, 10)[: len(t)] * g * 0.12
    return lp_fast(y, 5000)

def crumple(d=0.32):
    t = t_(d); y = np.zeros(len(t))
    r2 = np.random.default_rng(4)
    for k in range(70):
        st = r2.random() * d * 0.95; i = int(st * SR); ln = int(0.006 * SR)
        if i + ln >= len(t): continue
        seg = hp_fast(r2.standard_normal(ln * 4), 2500)[:ln] * np.exp(-np.arange(ln) / (0.0015 * SR))
        y[i:i + ln] += seg * (0.4 + r2.random())
    return y * 1.2

def shatter():
    d = 1.8; t = t_(d); y = np.zeros(len(t))
    r2 = np.random.default_rng(9)
    for k in range(160):
        st = (r2.random() ** 2) * 1.3; i = int(st * SR); ln = int((0.01 + r2.random() * 0.05) * SR)
        if i + ln >= len(t): continue
        f = 2500 + r2.random() * 7000
        tt = np.arange(ln) / SR
        y[i:i + ln] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.012) * (0.2 + r2.random() * 0.4)
    return y + crash()[: len(t)] * 0.8

def rumble(d):
    t = t_(d)
    return lp_fast(rng.standard_normal(len(t)), 90) * 3.5 * np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.5)

def buzz(d):
    t = t_(d)
    y = np.sign(np.sin(2 * np.pi * 120 * t)) * 0.4 + np.sin(2 * np.pi * 240 * t) * 0.3
    gate = (np.sin(2 * np.pi * 9.7 * t) > 0.1)
    return lp_fast(y * gate, 3000) * 0.5

def charge(d):
    t = t_(d)
    f = 120 * (16 ** (t / d))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)
    return (y * 0.4 + riser(d, 300, 9000) * 0.8) * (t / d) ** 1.5

def thud():
    d = 0.6; t = t_(d)
    return np.tanh(2 * np.sin(2 * np.pi * (40 + 70 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.15)) + lp_fast(rng.standard_normal(len(t)), 400) * np.exp(-t / 0.05) * 0.8

def footstep():
    d = 0.12; t = t_(d)
    return np.sin(2 * np.pi * (70 + 50 * np.exp(-t / 0.01)) * t) * np.exp(-t / 0.04) + bp_sweep(rng.standard_normal(len(t)), 1200, 800, q=1, blocks=2) * np.exp(-t / 0.015) * 0.5

def tape_wow(d):
    t = t_(d)
    return hp_fast(rng.standard_normal(len(t)), 2500) * 0.25 * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t)) * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.08)

AM = [[57, 60, 64, 71], [53, 57, 60, 67], [48, 52, 55, 62], [55, 59, 62, 69]]   # Am9 Fmaj9 Cadd9 G6 (synthwave)
BASS = [45, 41, 36, 43]
BOSS = [[57, 60, 64], [53, 57, 60], [52, 56, 59], [52, 56, 59]]                   # Am F E E (dominant tension)
BOSS_B = [45, 41, 40, 40]
WARM = [[48, 52, 55, 59, 62], [53, 57, 60, 64]]
G0 = 20.35  # beat grid origin (the drop)

def grid(a, b, step=BEAT, off=0.0):
    k0 = int(np.ceil((a - G0 - off) / step - 1e-6))
    x = G0 + off + k0 * step
    while x < b - 1e-6:
        yield round(x, 4)
        x += step

# ===== DESK 0-9.75 =====
add(room_tone(9.9), 0.0, 0.25)
for k, b in enumerate(beats(0.2, 8.6, 1.0)):
    add(clock_tick(k % 2 == 0), b, 0.12, 0.5)
desk_keys = [1.02, 1.1, 1.17, 1.24, 1.2, 1.36, 1.74, 2.12] + list(np.linspace(2.3, 2.95, 13))
for k, b in enumerate(desk_keys):
    add(key_click(), b + 0.03, 0.55 if b in (1.36, 1.74, 2.12) else 0.38, (-0.3 if b in (1.2, 1.36, 1.74, 2.12) else 0.3))
add(mouse_click(), 6.12, 0.45, 0.4); add(mouse_click(), 6.7, 0.45, 0.4)
add(buzz(0.25), 6.76, 0.18, 0.0)
add(breath(1.4, True), 6.85, 0.55)
for b in np.arange(7.25, 7.9, 0.09):
    add(mouse_click(), b, 0.25, 0.4)
# the pull
add(chime(91), 7.05, 0.25, -0.1)
add(drone(2.0, 55.0), 7.8, 0.9)
add(riser(1.95, 120, 4000), 7.8, 0.45)
add(whoosh(1.7, up=False), 8.0, 0.55)       # air sucked inward
add(glitch(0.4), 9.0, 0.45); add(thud(), 9.0, 0.6)
# duck the room as the air leaves
k0, k1 = int(8.0 * SR), int(9.75 * SR)
fade = np.linspace(1, 0.15, k1 - k0)
# (room tone shares the bus: the swell dominates; ok)
add(boom(), 9.75, 0.9); add(whoosh(1.25, up=True), 9.75, 0.9); add(riser(1.2, 400, 12000), 9.8, 0.5)
add(glitch(0.6), 10.1, 0.3); add(tape_wow(1.1), 9.8, 0.6)
gap(11.0, 11.6, 0.03)

# ===== WORLD 11.6-20.35 =====
pads(11.6, 20.4, [[45, 52, 59, 64], [41, 48, 55, 60]], 600, 0.7, bar=4.0)
add(drone(8.8, 55.0), 11.6, 0.35)
for c in (14.05, 14.33, 14.62):
    add(whoosh(0.3, up=True), c - 0.1, 0.5, 0.4 if c == 14.05 else -0.4)
for k, n in enumerate([72, 76, 79, 84, 88]):
    add(blip(hz(n), 0.09), 15.0 + k * 0.06, 0.25, (k - 2) / 3)
add(shimmer(1.4, 1318.5), 15.25, 0.35)
add(zap(0.5), 16.0, 0.25); add(shimmer(1.0, 987.8), 16.05, 0.3)
for at in (16.75, 17.45):
    for k in range(6):
        add(blip(hz(88 + (k % 3) * 2), 0.04), at + k * 0.07, 0.07, (k - 3) / 4)
add(whoosh(0.4, up=True), 18.15, 0.35); add(blip(659, 0.1), 18.5, 0.25)
for k, b in enumerate(np.linspace(18.75, 20.25, 37)):
    add(holo_key(), b + 0.01 * ((k * 7) % 3), 0.22, ((k % 5) - 2) / 6)
add(blip(523, 0.12), 20.35, 0.35)

# ===== SCORE 20.35-41 =====
add(kick(big=True), G0, 1.0); add(boom(), G0, 0.85); add(crash(), G0, 0.55)
def score(a, b, lvl, chords=AM, bass=BASS, bright=1400):
    pads(a, b, chords, bright, 0.75 + 0.1 * lvl)
    for x in grid(a, b): add(kick(), x, 0.85)
    for x in grid(a, b, 0.25): add(bass_note(hz(bass[int((x - G0) // 2) % 4]), 0.22), x, 0.32 + 0.03 * lvl)
    if lvl >= 1:
        for x in grid(a, b, 1.0, 0.5): add(clap(), x, 0.5)
        for x in grid(a, b, BEAT, 0.25): add(hat(), x, 0.15, 0.35)
    if lvl >= 2:
        for x in grid(a, b, 0.25, 0.125): add(hat(), x, 0.06, -0.4)
    if lvl >= 3:   # arpeggio lead
        for i, x in enumerate(grid(a, b, 0.125)):
            ch = chords[int((x - G0) // 2) % 4]; n = ch[i % len(ch)] + 12
            add(blip(hz(n), 0.1) * 0.6, x, 0.07, 0.2 * np.sin(i))
score(20.35, 22.35, 0)
score(22.35, 26.35, 1)
score(26.35, 29.2, 2)
score(29.2, 33.0, 3)
score(33.0, 34.0, 0, bright=420)          # unbranded: filtered
score(34.0, 35.35, 3)
score(35.35, 38.3, 3)
score(38.3, 39.65, 0, bright=600)         # typing: thinned
score(39.65, 41.0, 3)
# stings on every ABILITY UNLOCKED card
for c in (20.42, 22.4, 26.4, 29.25, 34.1, 35.95, 39.75):
    add(sting(), c, 0.55)
# A1 world builds
for i in range(3): add(whoosh(0.3, up=True), 20.45 + i * 0.18, 0.3, (i - 1) / 2)
for i in range(7): add(blip(hz(67 + i * 2), 0.08), 20.6 + i * 0.07, 0.15, (i - 3) / 4)
add(shimmer(1.2, 1318.5), 20.95, 0.35)
# A2 loot + sweep + slams + pops + XP
for i in range(10):
    add(chime(84 + (i % 5) * 2), 22.1 + i * 0.12, 0.22, ((i % 5) - 2) / 3)
add(whoosh(0.5, up=False), 23.6, 0.6)
for i in range(10):
    add(kick(), 24.35 + i * 0.07, 0.35, ((i % 5) - 2) / 3)
for i in range(8):
    add(blip(hz(79 + i), 0.08), 24.35 + i * 0.16, 0.18, ((i % 4) - 1.5) / 2)
for k, n in enumerate([84, 88, 91, 96]):
    add(blip(hz(n), 0.1), 24.6 + k * 0.08, 0.2)
# A3 projectiles, swipes, wheel
for i in range(6):
    add(zap(0.25), 26.45 + i * 0.16, 0.12, -0.5 + i * 0.15); add(tick(), 26.9 + i * 0.16, 0.18)
for c in (27.65, 28.0): add(whoosh(0.25, up=True), c, 0.4, 0.3)
for c in (27.75, 28.0, 28.12): add(tick(), c, 0.3)
add(ding(), 28.35, 0.3)
# A4 run + portals
for b in np.arange(29.25, 32.75, 0.37):
    add(footstep(), b, 0.35, 0.15 * np.sin(b * 9))
for c in (30.48, 31.04, 31.6, 32.16, 32.72):
    add(whoosh(0.35, up=True), c - 0.2, 0.55); add(crash(), c, 0.12)
add(tape_wow(0.56), 30.48, 0.9)
add(crumple(0.5), 31.04, 0.25); add(riser(0.5, 2000, 400) * 0.5, 31.04, 0.3)
add(glitch(0.5), 31.6, 0.55)
add(tape_stop(0.5), 32.16, 0.45)
add(whoosh(0.3, up=True), 32.74, 0.8)
# A5 orbs + shockwave
add(shimmer(0.9, 1046.5), 33.1, 0.25)
add(boom(), 34.0, 0.9); add(whoosh(0.9, up=False), 34.0, 0.6); add(crash(), 34.0, 0.4); add(kick(big=True), 34.0, 0.7)
# A6 pinch + folds
add(mouse_click(), 35.4, 0.4)
for c in (35.5, 36.65, 37.5):
    add(whoosh(0.3, up=True), c, 0.45); add(kick(big=True), c + 0.35, 0.45); add(crash(), c + 0.35, 0.12)
# A7 typing + re-cut
for k, b in enumerate(np.linspace(38.55, 39.55, 24)):
    add(holo_key(), b, 0.22, ((k % 5) - 2) / 6)
rc = riser(0.5, 2000, 9000)[::-1] * 0.8
add(rc, 39.15, 0.4)
add(kick(big=True), 39.7, 1.0); add(boom(), 39.7, 0.8); add(crash(), 39.7, 0.3)
add(blip(880, 0.12), 40.0, 0.25)

# ===== BOSS 41-47 =====
add(rumble(2.4), 41.0, 0.9); add(boom(), 41.0, 1.0); add(crash(), 41.0, 0.3)
pads(41.0, 45.55, BOSS, 900, 0.9)
for x in grid(41.0, 45.5): add(kick(big=True), x, 0.75)
for x in grid(41.0, 45.5, 0.25): add(np.tanh(2.5 * bass_note(hz(BOSS_B[int((x - G0) // 2) % 4]), 0.22)), x, 0.32)
for x in grid(42.85, 45.5, 1.0, 0.5): add(snare(), x, 0.45)
for k, b in enumerate(np.linspace(43.05, 43.6, 7)):
    add(holo_key(), b, 0.25)
add(blip(523, 0.12), 43.72, 0.4)
add(charge(1.7), 43.85, 0.55)
gap(45.5, 45.55, 0.01)
add(shatter(), 45.55, 0.9); add(boom(), 45.55, 1.0); add(kick(big=True), 45.55, 0.9)
add(fanfare(), 45.85, 0.85)
for k in range(3): add(blip(hz(84 + k * 3), 0.08), 46.15 + k * 0.2, 0.22)
add(kick(big=True), 46.8, 0.6); add(clap(), 46.8, 0.5)
# ===== warm resolve 47-49.95 =====
pads(46.9, 50.1, WARM, 1600, 0.9)
add(shimmer(1.3, 1318.5), 47.2, 0.35); add(shimmer(1.3, 1568), 47.95, 0.35)
add(shimmer(1.2, 987.8), 49.0, 0.3)
# exit: reverse whoosh + thud
rw = whoosh(1.0, up=True)[::-1]
add(rw, 49.95, 0.9); add(riser(0.9, 6000, 300) * 0.6, 50.0, 0.5)
gap(50.98, 51.0, 0.01)
add(thud(), 51.0, 1.0); add(boom(), 51.0, 0.5)
# ===== DESK 03:01 51-55 =====
add(room_tone(4.2), 51.0, 0.22)
pads(51.0, 55.0, [[48, 52, 55, 62], [53, 57, 60, 64]], 1100, 0.55)
for k, b in enumerate(beats(51.4, 55.0, 1.0)):
    add(clock_tick(k % 2 == 0), b, 0.1, 0.5)
add(crumple(0.12), 53.45, 0.3, -0.4)
add(crumple(0.3), 53.76, 0.5, -0.1)
add(whoosh(0.25, up=True), 54.03, 0.3, -0.6)
add(breath(1.2, True), 54.4, 0.45)
# ===== END CARD 55-59 =====
gap(55.0, 55.05, 0.01)
pads(55.05, 59.0, [[48, 52, 55, 59, 62]], 1500, 0.8, bar=4.0)
add(whoosh(0.5, up=True), 55.12, 0.35)
for k in range(8): add(blip(hz(86 + (k % 4) * 3), 0.05), 55.65 + k * 0.08, 0.08, (k - 4) / 5)
add(blip(hz(88), 0.12), 56.45, 0.3); add(shimmer(1.8, 1318.5), 56.5, 0.5)
add(blip(659, 0.14), 57.2, 0.3)
add(whoosh(0.35, up=True), 58.0, 0.25)
# ===== STINGER 59-61.8 =====
add(room_tone(2.8), 59.0, 0.15)
for k, b in enumerate(np.linspace(59.45, 60.8, 18)):
    add(key_click(), b, 0.22, 0.1)
add(buzz(0.8), 60.95, 0.22)
gap(61.8, 62.0, 0.01)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.1) / 1.1
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
raw = os.path.join(TMP, "track-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"): p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "era-level-one.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), wav_out], check=True)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
