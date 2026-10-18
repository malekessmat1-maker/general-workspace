#!/usr/bin/env python3
"""ERA AI "LEVEL ONE" v2 — synthesised score + realistic Foley (numpy only), mixed to -14 LUFS / <= -1 dBTP with ffmpeg.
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


# ---------- v2 Foley ----------
def room_tone2(d, fan=1.0):
    t = t_(d)
    pink = np.cumsum(rng.standard_normal(len(t))) ; pink = hp_fast(pink - np.mean(pink), 40); pink /= np.max(np.abs(pink)) + 1e-9
    air = lp_fast(pink, 700) * 0.9
    fanb = bp_sweep(rng.standard_normal(len(t)), 260, 280, q=2.0, blocks=8) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.37 * t)) * fan
    hum = (0.5 * np.sin(2 * np.pi * 50 * t) + 0.25 * np.sin(2 * np.pi * 100 * t)) * 0.06
    e = np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.3)
    return (air * 0.55 + fanb * 0.5 + hum) * e

def mech_key(force=1.0, bright=1.0):
    """mechanical key: tactile click + bottom-out thock + release tick 60-90 ms later."""
    d = 0.16; t = t_(d); y = np.zeros(len(t))
    f0 = 2600 + 1400 * rng.random() * bright
    click = bp_sweep(rng.standard_normal(len(t)), f0, f0 * 0.8, q=2.2, blocks=3) * np.exp(-t / 0.0028) * 1.3
    th_f = 180 + 120 * rng.random()
    thock = (np.sin(2 * np.pi * th_f * t) * 0.8 + lp_fast(rng.standard_normal(len(t)), 900) * 0.6) * np.exp(-np.maximum(0, t - 0.004) / 0.012) * (t > 0.004)
    rel_at = 0.06 + 0.03 * rng.random(); ri = int(rel_at * SR)
    rel = np.zeros(len(t)); rr = bp_sweep(rng.standard_normal(len(t) - ri), 3400, 3000, q=2.5, blocks=2) * np.exp(-np.arange(len(t) - ri) / SR / 0.002) * 0.35; rel[ri:] = rr
    return (click + thock * 0.7 + rel) * force

def mouse_click2():
    d = 0.05; t = t_(d)
    return (bp_sweep(rng.standard_normal(len(t)), 2200, 1800, q=2, blocks=2) * np.exp(-t / 0.0025) + np.sin(2 * np.pi * 900 * t) * np.exp(-t / 0.006) * 0.3) * 0.9

def mouse_slide(d):
    t = t_(d); return bp_sweep(rng.standard_normal(len(t)), 1500, 1200, q=1.2, blocks=8) * np.sin(np.pi * t / d) * 0.25

def ui_err():
    d = 0.22; t = t_(d); return (np.sin(2 * np.pi * 330 * t) + 0.4 * np.sin(2 * np.pi * 220 * t)) * np.exp(-t / 0.06) * 0.35

def soft_ping(f=1760, d=1.2):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t / 0.35) * 0.3

def cloth(d=0.35):
    t = t_(d); return bp_sweep(rng.standard_normal(len(t)), 700, 2500, q=0.9, blocks=12) * np.sin(np.pi * t / d) ** 2 * 0.7

def paper_crinkle(d=0.45, dens=220):
    t = t_(d); y = np.zeros(len(t)); r2 = np.random.default_rng(int(d * 1000) + dens)
    for k in range(int(dens * d)):
        st = r2.random() * d * 0.97; i = int(st * SR); ln = int((0.002 + r2.random() * 0.006) * SR)
        if i + ln >= len(t): continue
        seg = r2.standard_normal(ln) * np.exp(-np.arange(ln) / (0.0012 * SR)) * (0.3 + r2.random())
        y[i:i + ln] += seg
    return hp_fast(y, 1800) * 0.9 + lp_fast(y, 900) * 0.25

def paper_land():
    y = paper_crinkle(0.25, 160); t = t_(0.25)[: len(y)]; return y[: len(t)] * np.exp(-t / 0.08)

def wind(d):
    t = t_(d); return bp_sweep(rng.standard_normal(len(t)), 300, 500, q=0.7, blocks=32) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t)) * np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.0)

def type_stream(a, b, rate=9.0, force=1.0, pan=0.25, seed=1):
    r2 = np.random.default_rng(seed); x = a
    while x < b:
        add(mech_key(force * (0.75 + 0.35 * r2.random())), x, 0.5, pan + (r2.random() - 0.5) * 0.3)
        x += (1.0 / rate) * (0.55 + 0.9 * r2.random())

def ui_tick(f=2400):
    d = 0.03; t = t_(d); return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.006) * 0.4

def sting2():
    d = 0.9; t = t_(d); y = np.zeros(len(t))
    for k, n in enumerate([81, 88]):
        st = k * 0.07; tt = np.clip(t - st, 0, None); g = (t >= st) * np.exp(-tt / (0.12 if k == 0 else 0.45))
        y += np.sin(2 * np.pi * hz(n) * tt) * g * 0.5 + np.sin(2 * np.pi * hz(n) * 2 * tt) * g * 0.12
    th = np.sin(2 * np.pi * (55 + 50 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.1)
    return y * 0.6 + th * 0.35

G0 = 20.35
def grid(a, b, step=BEAT, off=0.0):
    k0 = int(np.ceil((a - G0 - off) / step - 1e-6)); x = G0 + off + k0 * step
    while x < b - 1e-6:
        yield round(x, 4); x += step
AM = [[57, 60, 64, 71], [53, 57, 60, 67], [48, 52, 55, 62], [55, 59, 62, 69]]
BASS = [45, 41, 36, 43]
BOSS = [[57, 60, 64], [53, 57, 60], [52, 56, 59], [52, 56, 59]]; BOSS_B = [45, 41, 40, 40]
WARM = [[48, 52, 55, 59, 62], [53, 57, 60, 64]]
def kick_soft():
    d = 0.4; t = t_(d); f = 45 + 90 * np.exp(-t / 0.04)
    return np.tanh(1.3 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18))

# ===== REAL: 0-9.75 =====
add(room_tone2(10.2), 0.3, 0.11)
type_stream(1.0, 2.95, rate=10.5, force=1.0, pan=0.2, seed=3)
for z in (1.35, 1.72, 2.1):  # ctrl+z punches
    add(mech_key(1.3), z, 0.6, -0.25)
add(mouse_slide(0.5), 6.05, 0.6, 0.35); add(mouse_click2(), 6.62, 0.7, 0.35); add(mouse_click2(), 6.97, 0.7, 0.35)
add(ui_err(), 7.0, 0.35)
add(breath(1.5, True), 7.05, 0.5)
add(soft_ping(1975, 1.4), 7.3, 0.22, -0.1)
add(drone(2.1, 41.2), 7.85, 1.0)
add(riser(1.9, 80, 2600), 7.85, 0.32)
k0 = int(8.0 * SR)
add(whoosh(1.75, up=True) * 0.6, 8.0, 0.45)      # air pulled toward the screen
t9 = t_(1.8); add(np.sin(2 * np.pi * (9000 + 3000 * t9 / 1.8) * t9) * 0.03 * (t9 / 1.8), 7.95, 1.0)  # screen whine
add(cloth(0.3), 8.98, 0.7); add(glitch(0.35), 9.6, 0.35)
add(boom(), 10.05, 0.8); add(whoosh(1.0, up=True), 10.05, 0.8); add(tape_wow(0.9), 10.1, 0.35)
gap(11.0, 11.6, 0.04)

# ===== WORLD 11.6-20.35: space =====
add(wind(8.8), 11.6, 0.45)
pads(11.6, 20.4, [[45, 52, 59, 64], [41, 48, 55, 60]], 480, 0.45, bar=4.0)
for c in (14.05, 14.36, 14.68):
    add(whoosh(0.32, up=True), c - 0.08, 0.3, 0.4 if c == 14.05 else -0.4)
for k, n in enumerate([76, 79, 83, 88]):
    add(ui_tick(hz(n)), 15.05 + k * 0.08, 0.35, (k - 1.5) / 3)
add(soft_ping(1318.5, 1.6), 16.05, 0.3)
for at in (16.75, 17.45):
    for k in range(4): add(ui_tick(hz(91 + k)), at + k * 0.09, 0.12, (k - 2) / 4)
add(whoosh(0.35, up=True), 18.15, 0.2)
for k, b in enumerate(np.linspace(18.75, 20.25, 37)): add(holo_key(), b + 0.01 * ((k * 7) % 3), 0.15, ((k % 5) - 2) / 6)

# ===== SCORE 20.35-41: cleaner, builds, with holes =====
add(kick_soft(), G0, 1.0); add(boom(), G0, 0.5)
def score(a, b, lvl, chords=AM, bass=BASS, bright=1300):
    pads(a, b, chords, bright, 0.6 + 0.08 * lvl)
    for x in grid(a, b): add(kick_soft(), x, 0.7)
    for x in grid(a, b, 0.5, 0.25): add(bass_note(hz(bass[int((x - G0) // 2) % 4]), 0.24), x, 0.24 + 0.02 * lvl)
    if lvl >= 1:
        for x in grid(a, b, 1.0, 0.5): add(clap(), x, 0.28)
    if lvl >= 2:
        for x in grid(a, b, BEAT, 0.25): add(hat(), x, 0.07, 0.35)
    if lvl >= 3:
        for i, x in enumerate(grid(a, b, 0.25)):
            ch = chords[int((x - G0) // 2) % 4]; n = ch[i % len(ch)] + 12
            add(blip(hz(n), 0.12) * 0.5, x, 0.045, 0.25 * np.sin(i))
score(20.35, 22.35, 0); score(22.35, 26.35, 1); score(26.35, 29.2, 2); score(29.2, 33.0, 3)
pads(33.0, 34.0, AM, 380, 0.4)                     # unbranded: the beat drops out
score(34.0, 35.35, 3); score(35.35, 38.3, 2)
pads(38.3, 39.65, AM, 500, 0.4)                    # typing: only the pad
score(39.65, 41.0, 3)
for c in (20.45, 22.4, 26.4, 29.25, 34.1, 35.95, 39.8): add(sting2(), c, 0.38)
for i in range(7): add(ui_tick(hz(67 + i * 2)), 20.6 + i * 0.07, 0.12, (i - 3) / 4)
for i in range(10): add(chime(84 + (i % 5) * 2), 22.1 + i * 0.12, 0.12, ((i % 5) - 2) / 3)
add(whoosh(0.5, up=False), 23.6, 0.4)
for i in range(10): add(kick_soft(), 24.35 + i * 0.07, 0.2, ((i % 5) - 2) / 3)
for i in range(8): add(ui_tick(hz(79 + i)), 24.35 + i * 0.16, 0.15, ((i % 4) - 1.5) / 2)
for i in range(6): add(whoosh(0.18, up=True) * 0.6, 26.45 + i * 0.16, 0.18, -0.5 + i * 0.15)
for c in (27.65, 28.0): add(cloth(0.22), c, 0.35, 0.3)
for c in (27.75, 28.0, 28.12): add(ui_tick(2600), c, 0.25)
add(soft_ping(2093, 0.8), 28.35, 0.2)
for b in np.arange(29.3, 32.75, 0.62): add(footstep(), b, 0.28, 0.1 * np.sin(b * 9))
for c in (30.48, 31.04, 31.6, 32.16, 32.72): add(whoosh(0.35, up=True), c - 0.2, 0.38)
add(tape_wow(0.56), 30.48, 0.6); add(paper_crinkle(0.5, 90) * 0.4, 31.04, 0.25); add(glitch(0.45), 31.6, 0.32); add(tape_stop(0.5), 32.16, 0.3)
add(whoosh(0.3, up=True), 32.74, 0.55)
add(soft_ping(1046.5, 1.0), 33.1, 0.18)
add(boom(), 34.0, 0.7); add(whoosh(0.9, up=False), 34.0, 0.45); add(crash(), 34.0, 0.18)
add(cloth(0.2), 35.3, 0.4)
for c in (35.5, 36.65, 37.5): add(whoosh(0.3, up=True), c, 0.3); add(kick_soft(), c + 0.35, 0.4)
for k, b in enumerate(np.linspace(38.55, 39.55, 24)): add(holo_key(), b, 0.15, ((k % 5) - 2) / 6)
add(riser(0.5, 2000, 9000)[::-1] * 0.6, 39.15, 0.3)
add(kick(big=True), 39.7, 0.75); add(boom(), 39.7, 0.5)
add(soft_ping(1760, 0.8), 40.0, 0.18)

# ===== BOSS 41-47 =====
add(rumble(2.4), 41.0, 0.8); add(boom(), 41.0, 0.8)
pads(41.0, 45.55, BOSS, 800, 0.75)
for x in grid(41.0, 45.5): add(kick(big=True), x, 0.55)
for x in grid(41.0, 45.5, 0.5, 0.25): add(np.tanh(2.0 * bass_note(hz(BOSS_B[int((x - G0) // 2) % 4]), 0.24)), x, 0.26)
for x in grid(42.85, 45.5, 1.0, 0.5): add(snare(), x, 0.3)
for k, b in enumerate(np.linspace(43.05, 43.6, 7)): add(holo_key(), b, 0.2)
add(charge(1.7), 43.85, 0.4)
gap(45.5, 45.56, 0.01)
add(shatter(), 45.56, 0.7); add(boom(), 45.56, 0.85)
add(fanfare(), 45.95, 0.5)
for k in range(3): add(ui_tick(hz(84 + k * 3)), 46.15 + k * 0.18, 0.2)
pads(46.9, 50.1, WARM, 1400, 0.65)
add(soft_ping(1318.5, 1.4), 47.2, 0.2); add(soft_ping(1568, 1.4), 47.95, 0.2); add(soft_ping(987.8, 1.4), 49.0, 0.18)
rw = whoosh(1.0, up=True)[::-1]; add(rw, 49.95, 0.7); add(riser(0.85, 6000, 300) * 0.5, 50.0, 0.35)
gap(51.02, 51.05, 0.01)
# ===== REAL 51-55 =====
add(thud(), 51.05, 0.6); add(room_tone2(4.0), 51.05, 0.1)
pads(51.1, 55.0, [[48, 52, 55, 62], [53, 57, 60, 64]], 900, 0.35)
for k, b in enumerate([51.8, 52.05, 52.4]): add(mech_key(0.6), b, 0.35, 0.2)
add(paper_crinkle(0.42, 260), 53.25, 0.55, -0.2)
add(whoosh(0.22, up=True) * 0.5, 53.6, 0.25, -0.4)
add(paper_land(), 53.82, 0.5, 0.1)
add(breath(1.6, True), 54.35, 0.5)
# ===== END CARD 55-59 =====
gap(55.0, 55.04, 0.01)
pads(55.05, 59.0, [[48, 52, 55, 59, 62]], 1300, 0.6, bar=4.0)
add(whoosh(0.5, up=True) * 0.5, 55.12, 0.25)
for k in range(6): add(ui_tick(hz(86 + (k % 3) * 3)), 55.7 + k * 0.1, 0.07, (k - 3) / 5)
add(soft_ping(1760, 1.6), 56.5, 0.25); add(shimmer(1.6, 1318.5), 56.5, 0.25)
add(ui_tick(1200), 57.25, 0.2); add(whoosh(0.3, up=True) * 0.4, 58.0, 0.2)
# ===== STINGER 59-61.8 =====
add(room_tone2(2.8, fan=0.6), 59.0, 0.08)
msg_n = 18
for k, b in enumerate(np.linspace(59.45, 60.8, msg_n)): add(ui_tick(1900 + 80 * (k % 3)), b, 0.16, 0.05)
add(buzz(0.8), 60.95, 0.12)
gap(61.82, 62.0, 0.01)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.05) / 1.05
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
raw = os.path.join(TMP, "track-v2-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=14:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"): p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=14:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "era-level-one-v2.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), wav_out], check=True)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
