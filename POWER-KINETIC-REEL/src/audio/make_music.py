#!/usr/bin/env python3
"""POWER kinetic reel: original synthesised score (numpy only, no samples).

Tempo map comes from src/cues.json so every scene change lands on a bar downbeat:
  f0-600    144 BPM (25 frames/beat): 3 bars per 5 s scene
  f600-2400 150 BPM (24 frames/beat): 3 bars 4/4 + one 3/4 turnaround bar per 6 s scene
  f2400-2700 144 BPM: 3 bars
Kit: punchy kick (pitch-swept sine + click), 808-style sub that follows the kick, snare + clap layers,
hats (filtered noise), detuned saw stabs, risers into transitions, impact booms on scene downbeats.
Writes assets/audio/music.wav (48 kHz stereo float) -- mixed with the SFX stem by make_mix.py.
"""
import json, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CUES = json.load(open(os.path.join(R, 'src/cues.json')))
SR = 48000
FPS = 60
N = int(45 * SR)
L = np.zeros(N); Rr = np.zeros(N)
rng = np.random.default_rng(145)

def f2s(f): return int(round(f / FPS * SR))

# ---------- beat grid ----------
beats = []  # (frame, bar_index_in_scene, beat_in_bar, scene_idx, beat_frames)
for si, sc in enumerate(CUES['scenes']):
    seg = next(s for s in CUES['tempo_map'] if s['from'] <= sc['from'] < s['to'])
    bf = seg['beat_frames']
    n = (sc['to'] - sc['from']) // bf
    assert (sc['to'] - sc['from']) % bf == 0, sc
    for k in range(n):
        bar, bib = divmod(k, 4)
        beats.append((sc['from'] + k * bf, bar, bib, si, bf))

def env_exp(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))

def add(sig, at, gl=1.0, gr=None):
    gr = gl if gr is None else gr
    a = at; b = min(N, at + len(sig))
    if a >= N or b <= 0: return
    s = sig[: b - a]
    L[a:b] += s * gl; Rr[a:b] += s * gr

def lp(x, fc, order=2):
    return sosfilt(butter(order, fc / (SR / 2), 'low', output='sos'), x)
def hp(x, fc, order=2):
    return sosfilt(butter(order, fc / (SR / 2), 'high', output='sos'), x)
def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)

# ---------- instruments ----------
def kick(dur=0.42, f0=165, f1=46, punch=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 32)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7.5)
    click = hp(rng.standard_normal(n) * np.exp(-t * 400), 2500) * 0.35 * punch
    x = np.tanh((body * 1.6 + click) * 1.4)
    return x * 0.95

def sub(dur, freq, glide_from=None):
    n = int(dur * SR); t = np.arange(n) / SR
    f = np.full(n, float(freq))
    if glide_from: f = freq + (glide_from - freq) * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.18 * np.sin(2 * ph)
    e = np.minimum(1, t / 0.004) * np.exp(-t * 2.2)
    return np.tanh(x * e * 1.8) * 0.55

def snare(dur=0.32):
    n = int(dur * SR); t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) * 0.6
    nz = bp(rng.standard_normal(n), 1200, 9000) * np.exp(-t * 15)
    return np.tanh((tone + nz * 0.9) * 1.5) * 0.5

def clap(dur=0.3):
    n = int(dur * SR); t = np.arange(n) / SR
    e = np.zeros(n)
    for d in (0, 0.009, 0.019, 0.03):
        i = int(d * SR); e[i:] += np.exp(-(t[: n - i]) * (60 if d < 0.03 else 14))
    return bp(rng.standard_normal(n), 900, 6000) * e * 0.32

def hat(dur=0.05, open_=False):
    dur = 0.22 if open_ else dur
    n = int(dur * SR); t = np.arange(n) / SR
    x = hp(rng.standard_normal(n), 7000, 4) * np.exp(-t * (14 if open_ else 70))
    return x * 0.22

def stab(dur, root, chord=(0, 3, 7, 10), bright=3500):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for semi in chord:
        fr = root * 2 ** (semi / 12)
        for det in (-0.12, 0.0, 0.12):
            ph = (fr * (1 + det / 100 * 1.0) * t + rng.random()) % 1.0
            x += (2 * ph - 1)
    x /= len(chord) * 3
    e = np.minimum(1, t / 0.003) * np.exp(-t * 9)
    return np.tanh(lp(x, bright, 2) * e * 2.2) * 0.42

def boom(dur=1.6):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 38 + 90 * np.exp(-t * 9)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.4)
    nz = lp(rng.standard_normal(n), 900) * np.exp(-t * 5) * 0.4
    return np.tanh((x + nz) * 1.6) * 0.7

def crash(dur=1.8):
    n = int(dur * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 4000, 2) * np.exp(-t * 2.2) * 0.16

def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    out = np.zeros(n); blk = 2048
    for i in range(0, n, blk):
        fc = 300 + 9000 * (i / n) ** 2
        out[i:i + blk] = bp(nz[i:i + blk + 0], max(200, fc * 0.6), min(20000, fc * 1.4), 1)[: len(out[i:i + blk])]
    sw = np.sin(2 * np.pi * np.cumsum(200 + 1400 * (t / dur) ** 2) / SR) * 0.15
    return (out * 0.25 + sw) * (t / dur) ** 2

def heartbeat_kick():
    return kick(0.35, f0=120, f1=42, punch=0.4) * 0.9

# ---------- arrangement ----------
ROOT = 55.0  # A1 (minor feel)
prog = {0: 0, 1: -2, 2: 3, 3: 5}  # per bar degree offsets (A, G, C, D)
scene_style = ['open', 'pulse', 'groove', 'stutter', 'drop', 'groove', 'staccato', 'outro']

for (fr, bar, bib, si, bf) in beats:
    st = scene_style[si]
    s = f2s(fr)
    bsec = bf / FPS
    first_of_scene = (fr == CUES['scenes'][si]['from'])
    # scene downbeat impact
    if first_of_scene:
        add(boom(), s, 0.9)
        add(crash(), s, 0.8, 1.0)
        if si > 0: add(crash(), s, 1.0, 0.8)
    root = ROOT * 2 ** (prog[bar % 4] / 12)
    if st == 'open':
        # hits on the three word slams, then a driving groove from bar 2
        if bar == 0 and bib < 3:
            add(kick(), s, 1.0); add(stab(0.45, root * 4), s, 0.9, 0.7); add(clap(), s, 0.8)
        elif bar == 0 and bib == 3:
            add(snare(), s, 0.7)
        else:
            add(kick(), s, 1.0)
            if bib in (1, 3): add(snare(), s, 0.9); add(clap(), s, 0.6)
            add(sub(bsec * 0.95, root, root * 2), s, 0.9)
            for k in range(4): add(hat(), s + int(k * bsec / 4 * SR), 0.6 if k % 2 else 0.9, 0.9 if k % 2 else 0.6)
            if bib == 2: add(stab(0.25, root * 4), s + int(bsec / 2 * SR), 0.5, 0.7)
    elif st == 'pulse':
        # heartbeat: lub-dub on every other beat, sub drone, ticking hats while the status types
        if bib % 2 == 0:
            add(heartbeat_kick(), s, 1.0); add(heartbeat_kick() * 0.7, s + f2s(9), 0.8)
            add(sub(bsec * 1.8, ROOT), s, 0.8)
        for k in range(2): add(hat(0.03), s + int(k * bsec / 2 * SR), 0.35, 0.45)
        if bar == 2 and bib == 3: add(riser(bsec * 1.0), s, 0.7)
    elif st in ('groove', 'stutter', 'drop', 'staccato'):
        three = bar == 3  # 3/4 turnaround bar
        add(kick(punch=1.2 if st == 'drop' else 1.0), s, 1.0)
        if st in ('groove', 'drop') and bib == 2 and not three: add(kick() * 0.7, s + int(bsec * 0.75 * SR), 0.7)
        if bib in (1, 3) and not three: add(snare(), s, 0.95); add(clap(), s, 0.7)
        if three:  # snare fill into the next scene
            for k in range(4 if bib < 2 else 6):
                add(snare(0.18) * (0.5 + 0.12 * k), s + int(k * bsec / (4 if bib < 2 else 6) * SR), 0.6)
        add(sub(bsec * 0.92, root, root * 1.5 if bib == 0 else None), s, 1.0)
        nh = 4 if st != 'stutter' else (8 if bib == 3 else 4)
        for k in range(nh):
            add(hat(open_=(k == 2 and st == 'drop')), s + int(k * bsec / nh * SR), 0.7 if k % 2 else 0.95, 0.95 if k % 2 else 0.7)
        if st == 'drop' and bib in (0, 2): add(stab(0.3, root * 4, bright=5000), s + int(bsec * 0.5 * SR), 0.6, 0.75)
        if st == 'groove' and bib == 1: add(stab(0.22, root * 4), s + int(bsec * 0.5 * SR), 0.55, 0.45)
        if st == 'staccato':
            pass
        if three and bib == 1: add(riser(bsec * 2), s, 0.6)
    elif st == 'outro':
        if bar == 0:
            if bib == 0: add(kick(punch=1.3), s, 1.1); add(stab(0.6, root * 4, bright=6000), s, 0.9)
            add(sub(bsec * 0.9, ROOT), s, 0.9)
            if bib in (1, 3): add(snare(), s, 0.9); add(clap(), s, 0.7)
            for k in range(4): add(hat(), s + int(k * bsec / 4 * SR), 0.6, 0.8)
        elif bar == 1:
            # breakdown under the terminal typing: filtered pulse only
            add(sub(bsec * 0.9, ROOT) * 0.6, s, 0.7)
            for k in range(2): add(hat(0.03), s + int(k * bsec / 2 * SR), 0.3, 0.4)
            if bib == 3: add(riser(bsec * 0.9), s, 0.5)
        elif bar == 2 and bib == 0:
            # final hit with the POWER flash, long tail into the fade
            add(kick(punch=1.4), s, 1.2); add(boom(2.0), s, 1.0); add(crash(2.0), s, 0.9, 1.0)
            add(stab(1.2, ROOT * 4, chord=(0, 7, 12, 15), bright=4200), s, 0.8, 0.8)

# staccato scene: stabs on every 0.8 s strobe cut (2 beats @150)
s7 = CUES['scenes'][6]
for k in range(8):
    fr = s7['from'] + k * 48
    add(stab(0.16, ROOT * 4 * 2 ** ((0, 3, 5, 7, 0, 10, 7, 12)[k] / 12), bright=6000), f2s(fr), 0.85, 0.85)

# risers into scene changes
for si in (1, 2, 3, 4, 5, 6, 7):
    fr = CUES['scenes'][si]['from']
    if si in (2, 4, 7): add(riser(0.9), f2s(fr) - int(0.9 * SR), 0.55, 0.65)

# reverse swell into the hero (scene 5) and the climax
mix = np.stack([L, Rr], 1)
# tail fade (last 0.6 s to silence at 45.0)
fade_n = int(0.6 * SR)
mix[-fade_n:] *= np.linspace(1, 0, fade_n)[:, None] ** 1.5
mix = np.tanh(mix * 0.9) * 0.9  # glue
os.makedirs(os.path.join(R, 'assets/audio'), exist_ok=True)
sf.write(os.path.join(R, 'assets/audio/music.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
print('music ok', mix.shape, 'peak', float(np.abs(mix).max()))
