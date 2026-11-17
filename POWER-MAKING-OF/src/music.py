#!/usr/bin/env python3
"""Original score + desk ambience for "THIS VIDEO DOESN'T EXIST YET" (numpy synthesis, deterministic, nothing sampled).
One motif in D major, on the film's own beat grid (production/cues.json -> beats):
  0 .. cut      felt piano alone states the motif (mono, thin, close) over room tone and pencil
  cut .. sound  the first drum arrives on the cut; brushed kit + the motif, still mono and narrow
  sound .. shot the mix opens to full stereo: bass, wide pad, the motif in octaves
  shot .. feel  suspension: strings climb, the kit thins to a pulse
  feel .. white the motif returns fully orchestrated (strings, bass, soft drums)
  white .. ink  two bare piano notes
  ink ..        the final D chord on the logo, a last echo of the motif under the address
Outputs /dev/shm/mk/audio/music.wav (48 kHz stereo) and production/wave.json (the envelope the on-screen waveform draws)."""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM
C = json.load(open(os.path.join(R, 'production/cues.json'))); Bt = C['beats']; D = C['D']
SR = 48000; N = int(D * SR); rng = np.random.default_rng(1909)
b = Bt['beat']; CUT, SOUND, SHOT, FEEL, WHITE, INK = (Bt[k] for k in ('cut', 'sound', 'shot', 'feel', 'white', 'ink'))
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, a, c, o=2): return sosfilt(butter(o, [a, c], 'band', fs=SR, output='sos'), x, axis=0)
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(buf, sig, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= len(buf) or i < 0: return
    n = min(len(sig), len(buf) - i)
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        buf[i:i + n, 0] += sig[:n] * gain * l * 1.414; buf[i:i + n, 1] += sig[:n] * gain * r * 1.414
    else: buf[i:i + n] += sig[:n] * gain

# ---------------- instruments ----------------
def felt(m, dur, vel=0.7):
    """felt piano: soft hammer, few upper partials, slightly inharmonic, two detuned strings, damper release"""
    n = int((dur + 1.4) * SR); tt = np.arange(n) / SR; f0 = mtof(m); out = np.zeros(n)
    B = 0.00035 * (1 + (m - 48) / 40)
    for k in range(1, 9):
        fk = f0 * k * np.sqrt(1 + B * k * k)
        if fk > 5200: break
        amp = vel ** (1 + 0.25 * k) / (k ** 2.05) * (1.0 if k > 1 else 1.15)
        dec = (2.6 / (1 + 0.55 * (k - 1))) * (1.25 - (m - 40) / 90)
        for det, ph in ((-0.6, 0.0), (0.7, 1.3)):
            out += amp * 0.5 * np.sin(2 * np.pi * fk * (1 + det * 0.0006) * tt + ph + k) * np.exp(-tt / dec)
    att = np.minimum(1, tt / 0.012) ** 1.5
    rel = np.where(tt > dur, np.exp(-(tt - dur) / 0.22), 1.0)
    th = lp(rng.standard_normal(int(0.05 * SR)), 420) * np.exp(-np.arange(int(0.05 * SR)) / SR / 0.012) * 0.5 * vel   # felt thump
    out = out * att * rel; out[:len(th)] += th
    return lp(out, 3600 + 2600 * vel)
def strings(ms, dur, att=1.2, rel=1.6, bright=1700, vib=0.0):
    n = int((dur + rel) * SR); tt = np.arange(n) / SR; out = np.zeros((n, 2))
    for m in ms:
        f0 = mtof(m)
        for ch in (0, 1):
            for det in (-0.09, 0.04, 0.11):
                f = f0 * 2 ** ((det + (0.035 if ch else -0.035)) / 12) * (1 + vib * 0.004 * np.sin(2 * np.pi * 5.1 * tt + ch + m))
                ph = 2 * np.pi * np.cumsum(f) / SR + rng.uniform(0, 6.28); s = np.zeros(n)
                for k in range(1, 13):
                    if f0 * k > 7000: break
                    s += np.sin(k * ph) / k
                out[:, ch] += s
    env = np.minimum(1, tt / att) ** 1.6 * np.where(tt > dur, np.exp(-(tt - dur) / (rel / 3)), 1.0)
    return lp(out, bright) * env[:, None] / (3 * max(1, len(ms)) ** 0.7)
def bass(m, dur, vel=1.0):
    n = int((dur + 0.3) * SR); tt = np.arange(n) / SR; f = mtof(m)
    s = np.sin(2 * np.pi * f * tt) + 0.32 * np.sin(4 * np.pi * f * tt) * np.exp(-tt / 0.5) + 0.08 * np.sin(6 * np.pi * f * tt) * np.exp(-tt / 0.25)
    return s * np.minimum(1, tt / 0.02) * np.where(tt > dur, np.exp(-(tt - dur) / 0.09), np.exp(-tt / 3.5)) * vel
def kick(soft=1.0):
    n = int(0.45 * SR); tt = np.arange(n) / SR; f = 46 + 70 * np.exp(-tt * 34)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.17) * soft + lp(rng.standard_normal(n), 900) * np.exp(-tt / 0.008) * 0.25
def brush(dur=0.16, tone=3200):
    n = int(dur * SR); tt = np.arange(n) / SR
    return bp(rng.standard_normal(n), tone * 0.45, tone * 1.9) * np.minimum(1, tt / 0.006) * np.exp(-tt / (dur * 0.33))
def rim():
    n = int(0.09 * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1720 * tt) * 0.5 + np.sin(2 * np.pi * 820 * tt) * 0.5) * np.exp(-tt / 0.012) + bp(rng.standard_normal(n), 1500, 6000) * np.exp(-tt / 0.006) * 0.4
def shaker():
    n = int(0.07 * SR); tt = np.arange(n) / SR
    return hp(rng.standard_normal(n), 5200) * np.minimum(1, tt / 0.012) * np.exp(-tt / 0.02)
def tom(m=45):
    n = int(0.5 * SR); tt = np.arange(n) / SR; f = mtof(m) * (1 + 0.5 * np.exp(-tt * 28))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.16)

# ---------------- the motif (8th-note steps per bar) ----------------
D4, E4, Fs4, G4, A4, B4, Cs5, D5, E5, Fs5 = 62, 64, 66, 67, 69, 71, 73, 74, 76, 78
MOTIF = {'D': [(0, Fs4, 1), (1, A4, 1), (2, D5, 2), (4, B4, 2), (6, A4, 2)],
         'G': [(0, G4, 1), (1, B4, 1), (2, E5, 2), (4, D5, 2), (6, B4, 2)],
         'Bm': [(0, Fs4, 1), (1, B4, 1), (2, D5, 2), (4, Cs5, 2), (6, B4, 2)],
         'A': [(0, E4, 1), (1, A4, 1), (2, Cs5, 2), (4, B4, 2), (6, A4, 2)]}
CH = {'D': (38, [50, 57, 62, 66]), 'G': (43, [55, 59, 62, 67]), 'Bm': (47, [54, 59, 62, 66]), 'A': (45, [57, 61, 64, 69])}
e8 = b / 2
dry = np.zeros((N, 2)); wet = np.zeros((N, 2)); amb = np.zeros((N, 2))
def motif(ch, t0, vel=0.6, octave=0, steps=8, gain=1.0, pan=0.0, also_low=False, hum=0.012):
    for st, m, ln in MOTIF[ch]:
        if st >= steps: continue
        at = t0 + st * e8 + rng.uniform(0, hum); v = vel * (1.08 if st in (0, 2) else 0.92) * rng.uniform(0.94, 1.04)
        s = felt(m + octave, ln * e8 * 1.5, v); put(dry, s, at, gain, pan); put(wet, s, at, gain * 0.5, pan)
        if also_low: s2 = felt(m + octave - 12, ln * e8 * 1.5, v * 0.8); put(dry, s2, at + 0.006, gain * 0.7, -pan); put(wet, s2, at, gain * 0.3, -pan)
def lh(ch, t0, vel=0.42, gain=0.8, beats=4):                      # left hand: root, then fifth/tenth, quarter notes
    root, vo = CH[ch]
    for q in range(beats):
        m = [root + 12, vo[1], vo[2], vo[1]][q % 4]; s = felt(m, b * 1.6, vel * (1.1 if q == 0 else 0.85)); put(dry, s, t0 + q * b + rng.uniform(0, 0.01), gain, -0.15); put(wet, s, t0 + q * b, gain * 0.4)

def pizz(m, vel=0.6):
    """pizzicato pluck: short, woody, a few quickly-dying partials"""
    n = int(0.7 * SR); tt = np.arange(n) / SR; f0 = mtof(m); out = np.zeros(n)
    for k in range(1, 7): out += np.sin(2 * np.pi * f0 * k * tt + k) / k ** 1.6 * np.exp(-tt / (0.22 / k ** 0.7))
    return lp(out * np.minimum(1, tt / 0.003), 2600) * vel + lp(rng.standard_normal(n), 1200) * np.exp(-tt / 0.004) * 0.12 * vel
def sub(m, dur):
    n = int((dur + 0.4) * SR); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * mtof(m) * tt) * np.minimum(1, tt / 0.04) * np.where(tt > dur, np.exp(-(tt - dur) / 0.12), 1.0)
def pz(ch, t0, beats=4, gain=0.3, pat=(0, 1, 2, 1)):                 # pizzicato answers the piano on the off-beats
    root, vo = CH[ch]
    for q in range(beats):
        m = [root + 12, vo[1] + 0, vo[2], vo[3]][pat[q % 4]]; s_ = pizz(m, 0.6); put(dry, s_, t0 + q * b + e8 + rng.uniform(0, 0.008), gain, 0.3); put(wet, s_, t0 + q * b + e8, gain * 0.5, 0.3)
KICKS = []; SNARES = []
# ---- S0: 0 .. CUT : piano states the motif, pizzicato answers (still mono, thin)
nb0 = int(round(CUT / b)); seq0 = ['D', 'G', 'A', 'A']
for i in range((nb0 + 3) // 4):
    t0 = i * 4 * b; ch = seq0[i]; beats = min(4, nb0 - i * 4)
    if i == 0: motif(ch, t0 + b, vel=0.4, steps=6, gain=0.85); pz(ch, t0 + 2 * b, 2, 0.2); continue
    motif(ch, t0, vel=0.44 + 0.06 * i, gain=0.9, steps=beats * 2); lh(ch, t0, vel=0.3 + 0.04 * i, gain=0.6, beats=beats); pz(ch, t0, beats, 0.26 + 0.05 * i)
# ---- S1: CUT .. SOUND : the kit arrives on the cut
nb1 = int(round((SOUND - CUT) / b)); seq1 = ['D', 'G', 'Bm', 'A', 'D']
for q in range(nb1):
    at = CUT + q * b; ch = seq1[(q // 4) % 5]
    if q % 4 == 0: steps = min(8, (nb1 - q) * 2); motif(ch, at, vel=0.62, steps=steps, gain=1.0); lh(ch, at, vel=0.46, beats=min(4, nb1 - q)); pz(ch, at, min(4, nb1 - q), 0.3)
    put(dry, kick(0.8), at, 0.5 if q % 2 == 0 else 0.0)
    if q % 2 == 1: put(dry, rim(), at, 0.22, 0.1); put(dry, brush(0.2), at, 0.16)
    for h in (0, 1): put(dry, shaker(), at + h * e8, 0.07 if h == 0 else 0.11, 0.2)
    if q % 4 == 3: put(dry, brush(0.12, 4200), at + e8 * 1.5, 0.1)
put(dry, kick(1.0), CUT, 0.55); put(dry, rim(), CUT, 0.3); put(wet, tom(43), CUT, 0.25)
for i, m in enumerate((45, 47, 50)): put(dry, tom(m), SOUND - b + i * b / 3, 0.22 + 0.06 * i)
# ---- S2: SOUND .. SHOT : five beats, everything opens: strings, sub, wide pad; a kick on every cut, snares on 2 and 4
nb2 = int(round((SHOT - SOUND) / b))
for q in range(nb2):
    at = SOUND + q * b; put(dry, kick(1.0), at, 0.8); KICKS.append(at); put(dry, shaker(), at, 0.1, -0.5); put(dry, shaker(), at + e8, 0.16, 0.5)
    if q % 2 == 1: put(dry, brush(0.26, 2500), at, 0.5, 0.05); put(dry, rim(), at, 0.24, -0.1); SNARES.append(at)
put(dry, brush(0.2, 3000), SOUND + (nb2 - 0.5) * b, 0.4); SNARES.append(SOUND + (nb2 - 0.5) * b)
motif('A', SOUND, vel=0.82, gain=1.0, also_low=True, pan=0.25); lh('A', SOUND, vel=0.6)
s_ = felt(E5, b * 2, 0.8); put(dry, s_, SOUND + 4 * b, 0.9, 0.2); put(wet, s_, SOUND + 4 * b, 0.5)
put(dry, bass(33, 2 * b - 0.05), SOUND, 0.5); put(dry, bass(33, b - 0.05), SOUND + 2 * b, 0.5); put(dry, bass(37, b - 0.05), SOUND + 3 * b, 0.5); put(dry, bass(40, b - 0.05), SOUND + 4 * b, 0.5)
put(dry, sub(33, nb2 * b - 0.1), SOUND, 0.32)
pad = strings(CH['A'][1] + [73], nb2 * b, att=0.35, rel=1.2, bright=2800, vib=0.6); put(dry, pad, SOUND, 0.46); put(wet, pad, SOUND, 0.32)
# ---- S3: SHOT .. FEEL : suspension (G -> A), strings climb, the kit breathes out
nb3 = int(round((FEEL - SHOT) / b)); g_beats = max(1, nb3 - 2)
pad = strings(CH['G'][1] + [71], g_beats * b, att=1.0, rel=1.8, bright=1500, vib=0.5); put(dry, pad, SHOT, 0.36); put(wet, pad, SHOT, 0.36)
pad = strings(CH['A'][1] + [76], (nb3 - g_beats) * b, att=0.8, rel=1.2, bright=2400, vib=0.8); put(dry, pad, SHOT + g_beats * b, 0.44); put(wet, pad, SHOT + g_beats * b, 0.4)
put(dry, bass(31, g_beats * b - 0.05), SHOT, 0.42); put(dry, bass(33, (nb3 - g_beats) * b - 0.05), SHOT + g_beats * b, 0.46); put(dry, sub(31, nb3 * b - 0.1), SHOT, 0.22)
for q in range(nb3):
    at = SHOT + q * b; put(dry, kick(0.6), at, 0.26 + 0.03 * q)
    s_ = felt([G4, B4, D5, B4][q % 4] if q < g_beats else [A4, Cs5, E5, A4 + 12][(q - g_beats) % 4], b * 1.2, 0.45 + 0.05 * q); put(dry, s_, at, 0.6, 0.2); put(wet, s_, at, 0.4)
    put(dry, pizz([55, 62, 59, 62][q % 4] if q < g_beats else [57, 64][q % 2], 0.5), at + e8, 0.22, -0.3)
rise = strings([81, 85], 2 * b, att=1.1, rel=0.5, bright=3200, vib=1); put(wet, rise, FEEL - 2 * b, 0.22)
for i in range(6): put(dry, brush(0.1, 3600), FEEL - b + i * b / 6, 0.05 + 0.035 * i)
# ---- S4: FEEL .. WHITE : the motif, fully orchestrated
nb4 = int(round((WHITE - FEEL) / b)); seq4 = ['D', 'G', 'Bm']
for i in range((nb4 + 3) // 4):
    t0 = FEEL + i * 4 * b; ch = seq4[i]; nbar = min(4, nb4 - i * 4)
    motif(ch, t0, vel=0.92, gain=1.05, also_low=True, pan=0.2, steps=nbar * 2); motif(ch, t0, vel=0.6, octave=12, gain=0.45, pan=-0.3, steps=nbar * 2); lh(ch, t0, vel=0.66, gain=0.9, beats=nbar)
    pad = strings(CH[ch][1] + [CH[ch][1][2] + 12, CH[ch][1][3] + 12], nbar * b, att=0.25 if i == 0 else 0.5, rel=2.2, bright=3000, vib=1); put(dry, pad, t0, 0.5); put(wet, pad, t0, 0.42)
    put(dry, bass(CH[ch][0] - 12, nbar * b - 0.05), t0, 0.62); put(dry, sub(CH[ch][0] - 12, nbar * b - 0.1), t0, 0.3)
    for q in range(nbar):
        at = t0 + q * b; put(dry, kick(1.0), at, 0.7 if q % 2 == 0 else 0.3); put(dry, shaker(), at, 0.08, -0.5); put(dry, shaker(), at + e8, 0.13, 0.5)
        if q % 2 == 1: put(dry, brush(0.26, 2400), at, 0.4)
put(wet, tom(38), FEEL, 0.5); put(dry, brush(0.5, 5200), FEEL, 0.22)
tail = strings([62, 66, 69], 0.2, att=0.05, rel=2.6, bright=1400); put(wet, tail, WHITE - 0.12, 0.3)
# ---- S5: WHITE .. INK : the cadence is prepared in the open: Em7 (ii) -> A7 (V), bare piano and one pizzicato
nb5 = max(2, int(round((INK - WHITE) / b))); h5 = nb5 // 2
for j, m in enumerate([52, 59, 62, 67]): s_ = felt(m, h5 * b * 1.3, 0.4); put(dry, s_, WHITE + b * 0.5 + j * 0.02, 0.7); put(wet, s_, WHITE + b * 0.5, 0.45)
for j, m in enumerate([45, 55, 61, 64]): s_ = felt(m, (nb5 - h5) * b * 1.2, 0.46); put(dry, s_, WHITE + h5 * b + j * 0.02, 0.75); put(wet, s_, WHITE + h5 * b, 0.45)
put(dry, pizz(57, 0.5), INK - e8, 0.28, 0.2); s_ = felt(Cs5, e8 * 1.5, 0.45); put(dry, s_, INK - e8, 0.6); put(wet, s_, INK - e8, 0.4)       # leading tone -> D
# ---- S6: INK .. : resolution (I), strings bloom; a last echo under the address; a tiny tag on FADE OUT.
for j, m in enumerate([38, 50, 57, 62, 66, 69, 74]):
    s_ = felt(m, 5.0, 0.64 if j else 0.72); put(dry, s_, INK + j * 0.014, 0.75, (j - 3) * 0.12); put(wet, s_, INK + j * 0.014, 0.45, (j - 3) * 0.12)
pad = strings([50, 57, 62, 66], max(1.0, Bt['fadeout'] - INK - 1.0), att=0.9, rel=2.4, bright=1500, vib=0.4); put(dry, pad, INK, 0.3); put(wet, pad, INK, 0.3)
put(dry, bass(26, 3.5), INK, 0.4); put(dry, sub(26, 2.5), INK, 0.2)
echo_at = INK + round((C['domain'] + 0.8 - INK) / b) * b
for st, m in ((0, Fs4 + 12), (1, A4 + 12), (2, D5 + 12)):
    s_ = felt(m, b * 2, 0.3); put(dry, s_, echo_at + st * e8, 0.55, 0.2); put(wet, s_, echo_at + st * e8, 0.6, -0.2)
FO = Bt['fadeout']
for st, m, v_ in ((0, A4, 0.34), (1, Fs4, 0.3), (2.2, D4, 0.4)):                # the tag: A - F# - D, falling home
    s_ = felt(m, 1.6, v_); put(dry, s_, FO + st * 0.2, 0.7, -0.1); put(wet, s_, FO + st * 0.2, 0.6)
s_ = felt(50, 2.0, 0.3); put(dry, s_, FO + 0.44, 0.6); put(wet, s_, FO + 0.44, 0.5)
json.dump({'kicks': [round(x, 4) for x in KICKS], 'snares': [round(x, 4) for x in SNARES]}, open(os.path.join(R, 'production/score_hits.json'), 'w'))

# ---------------- space ----------------
n_ir = int(2.4 * SR); tt = np.arange(n_ir) / SR
ir = np.stack([lp(rng.standard_normal(n_ir), 5200) * np.exp(-tt / 0.48) * np.minimum(1, tt / 0.012) for _ in range(2)], 1)
rev = np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in range(2)], 1); rev *= 0.5 / (np.abs(rev).max() + 1e-9) * np.abs(wet).max()
mus = dry + rev * 0.5
# ---------------- "thin and mono" until the word SOUND, then the stereo field opens in a quarter of a second ----------------
tg = np.arange(N) / SR
mono = mus.mean(1, keepdims=True).repeat(2, 1)
thin = lp(hp(mono, 240), 3400) * 0.9
thin1 = lp(hp(mono, 150), 5200)                                           # cut..sound: a little more body, still narrow
w1 = np.clip((tg - (CUT - 0.02)) / 0.05, 0, 1)[:, None]; w2 = np.clip((tg - (SOUND - 0.03)) / 0.22, 0, 1)[:, None]
out = (thin * (1 - w1) + thin1 * w1) * (1 - w2) + mus * w2
back = np.clip((tg - WHITE) / 0.08, 0, 1)[:, None] * (1 - np.clip((tg - (INK - 0.04)) / 0.2, 0, 1))[:, None]     # white..ink: close and narrow again
out = out * (1 - back) + (lp(hp(mono, 180), 4200)) * back

# ---------------- desk ambience: room tone + graphite on paper (synthesised foley; the SFX pack has neither) ----------------
room = lp(rng.standard_normal(N), 420) * 0.5 + bp(rng.standard_normal(N), 900, 2600) * 0.06
room_env = (1 - np.clip((tg - (SOUND - 0.3)) / 0.5, 0, 1)) + np.clip((tg - WHITE) / 0.3, 0, 1) * (1 - np.clip((tg - (D - 0.8)) / 0.8, 0, 1)) * 0.8
amb[:, 0] += room * room_env * 0.011; amb[:, 1] += np.roll(room, 977) * room_env * 0.011
def scratch(t0, t1, dens=1.0, seed=0, lvl=1.0):
    r = np.random.default_rng(seed); t = t0; nz = bp(r.standard_normal(int((t1 - t0 + 0.5) * SR)), 1800, 7500); base = int(t0 * SR)
    while t < t1:
        dur = r.uniform(0.05, 0.22) / dens ** 0.5; n = int(dur * SR); i = int(t * SR) - base
        e = np.sin(np.linspace(0, np.pi, n)) ** 0.7 * (0.55 + 0.45 * np.abs(np.sin(np.linspace(0, r.uniform(8, 30), n))))
        seg = nz[i:i + n] * e[:len(nz[i:i + n])] * r.uniform(0.5, 1.0) * lvl
        put(amb, lp(seg, r.uniform(4500, 7000)), t, 0.035, r.uniform(-0.2, 0.2)); t += dur + r.uniform(0.0, 0.07) / dens
u0 = C['t'][1] + 0.78
scratch(u0, u0 + 0.5, 0.25, 1, 1.3)                                         # the underline: one stroke
WT = [1.25, 0.9, 0.85, 0.85, 0.95, 0.8]; acc = 0.0
for i, w_ in enumerate(WT):                                                 # six bursts, one per panel, with the pen-up gaps between them
    p0 = C['draw0'] + acc / sum(WT) * (C['draw1'] - C['draw0']); p1 = C['draw0'] + (acc + w_) / sum(WT) * (C['draw1'] - C['draw0']) + 0.12; acc += w_
    scratch(p0 + 0.02, p1 - 0.05, 2.4, 20 + i, 1.0 + 0.1 * (i % 2))
scratch(C['logo'], C['logo'] + 0.74, 0.5, 3, 1.1)                            # the mark, in one line
scratch(C['domain'] + 0.85, C['domain'] + 1.3, 0.3, 4, 1.0)                  # the line under the address
def swish(t0, dur, lo, hi, lvl, pan=0.0):
    n = int(dur * SR); put(amb, bp(rng.standard_normal(n), lo, hi) * np.sin(np.linspace(0, np.pi, n)) ** 1.5, t0, lvl, pan)
def thud(t0, f=90, lvl=0.05):
    n = int(0.18 * SR); tt = np.arange(n) / SR; put(amb, np.sin(2 * np.pi * f * tt * (1 + 0.5 * np.exp(-tt * 40))) * np.exp(-tt / 0.035) + lp(rng.standard_normal(n), 800) * np.exp(-tt / 0.01) * 0.4, t0, lvl)
thud(0.12, 70, 0.07)                                                        # a mug set down as the page waits
swish(C['swap'], 0.7, 700, 3500, 0.035, 0.3)                                # the storyboard sheet slides over the script
swish(C['lift'], 0.45, 1200, 6000, 0.035)                                   # six panels lift off the paper
for i in range(6): thud(C['cut'] + 0.36 + (5 - i) * 0.05, 140 + 12 * i, 0.04)       # ...and land on the timeline, one by one
for i in range(6): swish(C['pop'] + i * 0.07, 0.16, 1500, 7000, 0.03, (i - 2.5) / 3)  # paper unfolding
swish(C['brush'], 0.5, 300, 1800, 0.035, 0.4)                               # the wet brush
swish(C['twist'], 1.1, 400, 2500, 0.022); thud(C['twist'] + 1.0, 180, 0.02) # pull back; the pencil comes to rest
for at in [FEEL, INK] + [i * 4 * b for i in range(1, 3)]:                   # sustain-pedal thump under the piano's big entries
    n_ = int(0.25 * SR); put(out, lp(rng.standard_normal(n_), 150) * np.exp(-np.arange(n_) / SR / 0.05), at - 0.04, 0.02)
out = out + amb
fade = np.clip((D - 0.1 - tg) / 0.7, 0, 1)[:, None] ** 1.3; out *= fade
out /= np.abs(out).max() * 1.05
os.makedirs(SHM + '/audio', exist_ok=True); sf.write(SHM + '/audio/music.wav', out.astype(np.float32), SR, subtype='FLOAT')
# envelope for the on-screen waveform (60 Hz, 0..1), normalised on the opened-up section
hz = 60; hop = SR // hz; m = np.abs(out).max(1); env = np.array([m[i:i + hop * 2].max() for i in range(0, N, hop)])
ref = env[int(SOUND * hz):int((SHOT + 1) * hz)].max(); env = np.clip(env / ref, 0, 1)
vo_, _sr = sf.read(SHM + '/audio/vo_placed.wav'); vm = np.abs(vo_); vh = len(vm) // 420; venv = np.array([vm[i * vh:(i + 1) * vh].max() for i in range(420)]); venv = venv / (venv.max() + 1e-9)
json.dump({'hz': hz, 'env': [round(float(x), 3) for x in env], 'vo': [round(float(x), 3) for x in venv]}, open(os.path.join(R, 'production/wave.json'), 'w'))
print('music ok', round(D, 2), 's, bpm', round(60 / b, 2))
