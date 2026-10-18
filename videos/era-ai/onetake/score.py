#!/usr/bin/env python3
"""Era AI · onetake score. Events come from the comp (events.json via dump_events.py); materials from onetake's
sfx_palette (air, glass, wood, sub, bubble) in one room; a restrained synthesised bed (no stock music, no VO).
Fewer sounds than events: keys one in three, no sound for dots leaving or rows lighting."""
import json, os, sys, wave
import numpy as np
from scipy import signal, ndimage
sys.path.insert(0, "/home/user/general-workspace/.claude/skills/onetake/scripts")
from sfx_palette import Score, air, glass, wood, sub, bubble, SR, lp, hp
import pyloudnorm as pyln
here = os.path.dirname(os.path.abspath(__file__))
E = json.load(open(os.path.join(here, "events.json")))
DUR = E["T"]; ev = E["events"]
rng = np.random.default_rng(5)
s = Score(dur=DUR, T60=1.2); P = s.place
pan = lambda e: float(np.clip(e["pan"] * 0.6, -0.7, 0.7))
def noise_hit(dur=0.25, f=2500):
    n = int(SR * dur); t = np.arange(n) / SR; x = rng.standard_normal(n); x = hp(lp(x, f * 2), f / 3)
    return x * np.exp(-t * 28) / (np.abs(x).max() + 1e-9)

keys = 0; chip_notes = iter([659, 784, 988]); out_notes = iter([1318, 1175, 1568]); cut_i = 0
for e in ev:
    k, t, v = e["kind"], e["t"], e["v"]
    if k == "key":
        keys += 1
        if keys % 3 == 0 or rng.uniform() < 0.15: P(wood(165 + rng.uniform(-18, 18), 0.09), t, 0.10 * v, pan(e), 0.12)
    elif k == "click": P(wood(240, 0.08), t, 0.34, pan(e), 0.2); P(wood(190, 0.07), t + 0.06, 0.22, pan(e), 0.2)
    elif k == "whoosh_out": P(air(0.55, 2400, 300, 1.3, 0.3), t - 0.05, 0.42 * v, pan(e), 0.5, pan_to=-pan(e))
    elif k == "whoosh_in": P(air(0.5, 300, 2600, 1.3, 0.6), t - 0.1, 0.36 * v, 0, 0.5)
    elif k == "chip_hit": P(glass(next(chip_notes), 0.9, 0.7), t, 0.17 * v, 0, 0.45)
    elif k == "node_hit": P(glass(next(out_notes), 0.7, 0.5), t, 0.10, pan(e), 0.5)
    elif k == "dive": P(air(1.25, 160, 4200, 1.0, 0.85), t - 0.05, 0.62, 0, 0.55); P(sub(52, 1.0), t + 1.15, 0.45, 0, 0.35)
    elif k == "reveal": pass
    elif k == "pop": P(bubble(470 + rng.uniform(-40, 40), 0.24), t, 0.32 * v, pan(e), 0.3)
    elif k == "slide": P(air(0.3, 900, 3200, 1.6, 0.4), t - 0.03, 0.22, pan(e) - 0.2, 0.3, pan_to=pan(e))
    elif k == "slam": P(sub(60, 0.9), t, 0.62, pan(e), 0.35); P(noise_hit(0.3, 1800), t, 0.22, pan(e), 0.5)
    elif k == "wipe": P(air(0.3, 400, 3000, 1.4, 0.7), t - 0.05, 0.3, pan(e), 0.4)
    elif k == "kin": P(sub(74, 0.45), t, 0.42, pan(e), 0.25); P(wood(320, 0.06), t, 0.18, pan(e), 0.2)
    elif k == "cut":
        P(sub(70 - cut_i * 2, 0.4), t, 0.40, 0, 0.25); P(noise_hit(0.12, 4200), t, 0.16, 0, 0.3); cut_i += 1
    elif k == "spread": P(air(0.4, 600, 2200, 1.4, 0.4), t, 0.22, -0.3, 0.4, pan_to=0.3)
    elif k == "sweep": P(air(2.0, 500, 1800, 2.2, 0.5), t, 0.16, -0.6, 0.5, pan_to=0.6)
    elif k == "play": P(bubble(560, 0.2), t, 0.18, pan(e), 0.3)
    elif k == "fold": P(air(0.9, 3000, 260, 1.2, 0.75), t, 0.42, 0.3, 0.5, pan_to=-0.1)
    elif k == "land": P(sub(46, 1.6), t, 0.70, 0, 0.45); P(wood(150, 0.12), t, 0.3, 0, 0.3)
    elif k == "headline": P(air(0.8, 250, 1400, 1.1, 0.4), t, 0.16, 0, 0.6)
sfx = s.mix(peak_db=-6.0)                                               # (n, 2), normalised by the palette

# ── the bed: a dark pad that breathes in the prompt, drops out for the dive, pulses through the edit, resolves on the logo
n = len(sfx); tt = np.arange(n) / SR
def pad(freqs, t0, t1, a=0.4, r=1.2, cut=900):
    m = (tt >= t0 - 0.01) & (tt < t1 + r); x = np.zeros(n); ts = tt[m] - t0
    for f in freqs:
        for d in (-0.12, 0.11):
            ph = 2 * np.pi * f * (1 + d / 100) * ts; x[m] += signal.sawtooth(ph) * 0.5 + np.sin(ph) * 0.5
    env = np.clip(ts / a, 0, 1) * np.clip(1 - (ts - (t1 - t0)) / r, 0, 1); x[m] *= env
    return lp(x, cut, 2) / len(freqs)
BPM = 100; beat = 60 / BPM
bed = 0.55 * pad([110, 164.8, 196, 246.9], 0.6, 7.75, a=2.0, r=0.5, cut=700)
bed += 0.55 * pad([98, 146.8, 174.6, 220], 9.1, 15.55, a=0.3, r=0.25, cut=1200)
bed += 0.55 * pad([87.3, 130.8, 174.6, 220, 261.6], 17.62, 21.9, a=0.3, r=0.4, cut=1300)
bed += 0.60 * pad([110, 164.8, 220, 277.2, 329.6], 22.9, 26.6, a=0.05, r=2.6, cut=1600)   # A major lift on the logo, its own cadence
kick = np.zeros(n)
def k1(t, g=1.0):
    i = int(t * SR); L = int(0.35 * SR); ts = np.arange(L) / SR; ph = np.cumsum(2 * np.pi * (48 + 90 * np.exp(-ts * 30)) / SR)
    kick[i:i + L] += (np.sin(ph) * np.exp(-ts * 9) * g)[:max(0, n - i)]
hat = np.zeros(n)
def h1(t, g=1.0):
    i = int(t * SR); L = int(0.06 * SR); x = hp(rng.standard_normal(L), 7000) * np.exp(-np.arange(L) / SR * 70) * g; hat[i:i + L] += x[:max(0, n - i)]
for sec in ((9.1, 15.55), (17.62, 21.9)):
    b = sec[0]
    while b < sec[1] - 0.05: k1(b, 0.8); h1(b + beat / 2, 0.25); b += beat
music = np.stack([bed + kick * 0.6 + hat * 0.5] * 2, 1); music[:, 1] = np.roll(music[:, 1], int(0.011 * SR))   # a touch of width
music /= np.abs(music).max() + 1e-9
# duck the music under the hits
env = np.zeros(n); env[: len(sfx)] = np.abs(sfx).max(1)
env = ndimage.maximum_filter1d(env, int(0.03 * SR)); env = signal.lfilter([1 - np.exp(-1 / (0.15 * SR))], [1, -np.exp(-1 / (0.15 * SR))], env)
duck = 1 - 0.55 * np.clip(env / (env.max() + 1e-9) * 2.2, 0, 1)
mix = sfx + music * 0.22 * duck[:, None]
# master: -16 LUFS integrated, peak ceiling -4 dBFS with a smoothed gain limiter
meter = pyln.Meter(SR); mix *= 10 ** ((-16 - meter.integrated_loudness(mix)) / 20)
ceil = 10 ** (-4.0 / 20); pk = np.abs(mix).max(1)
g = np.minimum(1, ceil / np.maximum(pk, 1e-9)); g = ndimage.minimum_filter1d(g, int(0.006 * SR))     # look-ahead window
g = np.minimum(g, signal.lfilter([0.0015], [1, -0.9985], g - 1) + 1)                                   # smooth release
mix *= g[:, None]
mix = np.clip(mix, -ceil, ceil)
mix[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))[:, None]
print(f"loudness {meter.integrated_loudness(mix):.1f} LUFS · peak {20*np.log10(np.abs(mix).max()):.1f} dBFS")
with wave.open(os.path.join(here, "sfx.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
