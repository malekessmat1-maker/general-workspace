# Original score + SFX for "FIVE STARS", synthesised from scratch with numpy/scipy (no samples, no stock audio).
# 160 BPM (felt half-time), F minor. Beat = 0.375 s = 9 frames @ 24 fps. Cue sheet = STORYBOARD.md.
#   0-3     pad, ocean wash, distant siren, star-1 ping (0.75)
#   3-6     drop: 808 sub, kick, clap, hats, 16th arp, star-2 ping
#   6-9     + siren lead (portamento), 16th hats, whooshes on whips, star-3 ping
#   9-11.25 chaos: riser, accelerating snare roll, 808 glides, star-4 ping
#   11.25   star-5 impact; 11.625-12.0 TRUE digital silence
#   12.0    title hit + reverb tail, pings at 12.75 and 13.5
# Usage: python3 scripts/make_track.py assets/audio/five-stars.wav
import numpy as np, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 15.0; N = int(SR * DUR)
B = 0.375; BAR = 4 * B; S16 = B / 4
rng = np.random.default_rng(1119)
t_all = np.arange(N) / SR

def buf(): return np.zeros((N, 2))
def idx(t): return int(round(t * SR))
def note(n): return 440.0 * 2 ** ((n - 69) / 12)      # MIDI -> Hz
def lp(x, fc, order=2): return sosfilt(butter(order, fc, "low", fs=SR, output="sos"), x, axis=0)
def hp(x, fc, order=2): return sosfilt(butter(order, fc, "high", fs=SR, output="sos"), x, axis=0)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
def place(dst, sig, t, gain=1.0, pan=0.0):
    i = idx(t)
    if sig.ndim == 1: sig = np.stack([sig * np.sqrt((1 - pan) / 2) * 1.414, sig * np.sqrt((1 + pan) / 2) * 1.414], 1)
    j = min(N, i + len(sig)); dst[i:j] += sig[: j - i] * gain
def saw(f, n, phase=0.0):
    ph = (np.cumsum(np.broadcast_to(f, (n,)) / SR) + phase) % 1.0
    return 2 * ph - 1
def env_ad(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def reverb_ir(seconds=2.6, decay=0.55, seed=7):
    r = np.random.default_rng(seed); n = int(seconds * SR); t = np.arange(n) / SR
    ir = r.standard_normal((n, 2)) * np.exp(-t / decay)[:, None]
    ir = lp(ir, 7000); ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]
    return ir / np.sqrt((ir ** 2).sum(0))
IR = reverb_ir(); IR_LONG = reverb_ir(4.0, 1.1, 9)
def verb(x, ir=IR, mix=0.3):
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in range(2)], 1)
    return x * (1 - mix) + wet * mix

# chords per bar (F minor): Fm, Db, Ab, Eb ... MIDI roots
PROG = [(53, [0, 3, 7, 10]), (49, [0, 4, 7, 11]), (56, [0, 4, 7, 11]), (51, [0, 4, 7, 10])]
def chord_at(t): return PROG[int(t // BAR) % 4]

# ---------------------------------------------------------------- pad (0 - 11.625)
pad = buf()
for bar in range(8):
    t0 = bar * BAR; n = int(BAR * SR) + int(0.4 * SR)
    root, ivs = PROG[bar % 4]
    v = np.zeros(n)
    for k in ivs:
        for det in (-0.08, 0.0, 0.09):
            v += saw(note(root + 12 + k) * 2 ** (det / 12), n, rng.random())
    e = np.minimum(1, np.arange(n) / (0.25 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.4 * SR))
    v *= e
    place(pad, v, t0, 0.05, pan=0.0)
cut = np.ones(N); cut[t_all >= 11.625] = 0
# filter opens as the stars climb
pad_lo = lp(pad, 900); pad_hi = lp(pad, 3200)
mixw = np.clip((t_all - 3.0) / 6.0, 0, 1)[:, None]
pad = (pad_lo * (1 - mixw) + pad_hi * mixw) * np.clip(t_all / 1.2, 0, 1)[:, None]
pad = verb(pad, mix=0.35)

# ---------------------------------------------------------------- ocean + distant siren (0 - 3.4)
ocean = buf()
n = idx(3.6); w = rng.standard_normal((n, 2))
w = lp(w, 1400) * (0.55 + 0.45 * np.sin(2 * np.pi * np.arange(n) / SR / 2.4 - 1.2) ** 2)[:, None]
w *= np.clip(np.arange(n) / (0.4 * SR), 0, 1)[:, None] * np.clip((idx(3.6) - np.arange(n)) / (0.8 * SR), 0, 1)[:, None]
ocean[:n] = w * 0.10
siren = buf()
n = idx(2.9); tt = np.arange(n) / SR
f = 760 + 230 * np.sin(2 * np.pi * tt / 1.7)
s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
s *= np.clip(tt / 0.8, 0, 1) * np.clip((n - np.arange(n)) / (0.5 * SR), 0, 1)
s = lp(s, 1800)
place(siren, s, 0.25, 0.035, pan=0.45)
siren = verb(siren, IR_LONG, mix=0.75)

# ---------------------------------------------------------------- drums
drums = buf(); sub = buf()
def kick():
    n = int(0.28 * SR); tt = np.arange(n) / SR
    f = 45 + 130 * np.exp(-tt / 0.03)
    k = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.12)
    click = rng.standard_normal(n) * np.exp(-tt / 0.004) * 0.4
    return np.tanh(2.2 * (k + click))
def snare(bright=1.0):
    n = int(0.25 * SR); tt = np.arange(n) / SR
    body = np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.05)
    nz = bp(rng.standard_normal(n), 1500, 9000) * np.exp(-tt / (0.09 * bright))
    return np.tanh(1.6 * (0.6 * body + 1.4 * nz))
def clap():
    n = int(0.3 * SR); tt = np.arange(n) / SR; nz = bp(rng.standard_normal(n), 900, 5000)
    e = sum(np.exp(-np.clip(tt - d, 0, None) / 0.01) * (tt >= d) for d in (0, 0.011, 0.023)) + 0.8 * np.exp(-np.clip(tt - 0.03, 0, None) / 0.09) * (tt >= 0.03)
    return nz * e
def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR); tt = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7000) * np.exp(-tt / (0.06 if open_ else 0.012))
def sub808(f0, dur, glide_to=None):
    n = int(dur * SR); tt = np.arange(n) / SR
    f = np.full(n, f0) if glide_to is None else f0 * (glide_to / f0) ** np.clip(tt / (dur * 0.6), 0, 1)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR)
    e = np.minimum(1, tt / 0.004) * np.exp(-tt / (dur * 0.55))
    return np.tanh(1.8 * s * e)

F1 = note(29)  # F1 = 43.65 Hz
ROOT_SUB = {53: note(29), 49: note(25 + 12) / 2, 56: note(32), 51: note(27)}
for bar in range(2, 8):            # 3.0 .. 12.0
    t0 = bar * BAR
    root = PROG[bar % 4][0]; fsub = ROOT_SUB[root]
    for s16 in (0, 6, 10):
        tk = t0 + s16 * S16
        if tk >= 11.25: continue
        place(drums, kick(), tk, 0.55)
        place(sub, sub808(fsub, 0.55 if s16 == 0 else 0.3), tk, 0.55)
    if t0 + 8 * S16 < 11.25:
        place(drums, clap(), t0 + 8 * S16, 0.42, pan=0.05)
        place(drums, snare(), t0 + 8 * S16, 0.38)
    # hats: 8ths in act 2, 16ths in act 3, rolls in act 4
    for s16 in range(16):
        th = t0 + s16 * S16
        if th >= 11.25: continue
        if th < 6.0 and s16 % 2: continue
        acc = 1.0 if s16 % 4 == 0 else 0.6
        place(drums, hat(open_=(s16 == 14)), th, 0.16 * acc, pan=0.25)
        if th >= 6.0 and s16 in (11, 15):  # trap triplet flicks
            for r in (1, 2): place(drums, hat(), th + r * S16 / 3, 0.09, pan=0.25)
# 808 glides in the chaos
for tg, a, b in ((9.0, note(29), note(41)), (9.75, note(32), note(29)), (10.5, note(29), note(44)), (10.875, note(36), note(29))):
    place(sub, sub808(a, 0.36, b), tg, 0.5)
# accelerating snare roll 9.0 -> 11.25
tr, step = 9.0, B / 2
while tr < 11.25 - 1e-6:
    prog = (tr - 9.0) / 2.25
    place(drums, snare(0.6), tr, 0.10 + 0.25 * prog, pan=-0.1)
    tr += step
    if tr >= 9.75: step = B / 4
    if tr >= 10.5: step = B / 8
drums = verb(drums, mix=0.12)

# ---------------------------------------------------------------- arp (3.0 - 11.25) 16th notes
arp = buf()
pat = [0, 1, 2, 3, 2, 1, 3, 2]
k = 0; ta = 3.0
while ta < 11.25 - 1e-6:
    root, ivs = chord_at(ta)
    nn = root + 12 + ivs[pat[k % 8] % len(ivs)] + (12 if k % 16 >= 8 else 0)
    n = int(0.16 * SR); tt = np.arange(n) / SR
    v = (saw(note(nn), n) * 0.6 + np.sign(np.sin(2 * np.pi * note(nn) * tt)) * 0.4) * np.exp(-tt / 0.07)
    place(arp, v, ta, 0.05, pan=0.35 if k % 2 else -0.35)
    k += 1; ta += S16
cut_open = np.clip((t_all - 3.0) / 6.0, 0, 1)
arp = lp(arp, 1800) * (1 - cut_open[:, None]) + lp(arp, 5200) * cut_open[:, None]
arp = verb(arp, mix=0.25)

# ---------------------------------------------------------------- siren lead (6.0 - 11.25): portamento saw, vibrato
lead = buf()
melody = [(6.0, 77, 0.75), (6.75, 80, 0.75), (7.5, 82, 0.375), (7.875, 80, 0.375), (8.25, 77, 0.75),
          (9.0, 84, 0.375), (9.375, 82, 0.375), (9.75, 84, 0.375), (10.125, 87, 0.375), (10.5, 89, 0.75)]
n = idx(11.25) - idx(6.0); tt = np.arange(n) / SR + 6.0
target = np.zeros(n)
for (ts, nn, d) in melody: target[(tt >= ts)] = note(nn)
# one-pole glide
f = np.zeros(n); f[0] = target[0]; a = np.exp(-1 / (0.045 * SR))
for i in range(1, n): f[i] = a * f[i - 1] + (1 - a) * target[i]
f *= 2 ** (0.25 * np.sin(2 * np.pi * 5.5 * (tt - 6.0)) * np.clip((tt - 6.0) / 0.5, 0, 1) / 12)
v = saw(f, n) + saw(f * 1.006, n, 0.3)
v = lp(v, 3600) * 0.5
place(lead, v, 6.0, 0.06, pan=-0.15)
lead = verb(lead, mix=0.3)

# ---------------------------------------------------------------- riser + whooshes
fx = buf()
n = idx(11.25) - idx(9.0); tt = np.arange(n) / SR
nz = rng.standard_normal(n); out = np.zeros(n)
for seg in range(0, n, 2400):   # stepped bandpass sweep up
    c = 600 * (12000 / 600) ** (seg / n)
    out[seg:seg + 2400] = bp(nz[max(0, seg - 800):seg + 2400], c * 0.7, min(c * 1.4, 20000))[-len(out[seg:seg + 2400]):]
ris = out * (tt / tt[-1]) ** 2 * 0.5
tone = np.sin(2 * np.pi * np.cumsum(200 * (10 ** (tt / tt[-1]))) / SR) * (tt / tt[-1]) ** 3 * 0.25
place(fx, ris + tone, 9.0, 0.5)
def whoosh(d=0.32):
    n = int(d * SR); tt = np.arange(n) / SR; nz = rng.standard_normal(n); o = np.zeros(n)
    for seg in range(0, n, 1200):
        c = 400 + 5000 * np.sin(np.pi * seg / n); o[seg:seg + 1200] = bp(nz[seg:seg + 1200], c * 0.6, c * 1.5)
    return o * np.sin(np.pi * tt / d) ** 2
for tw in (6.375, 7.125, 7.875, 8.625):
    place(fx, whoosh(), tw - 0.16, 0.28, pan=(-0.5 if tw in (6.375, 7.875) else 0.5))
place(fx, whoosh(0.5), 2.75, 0.18)   # the breath before the drop

# ---------------------------------------------------------------- star pings (FM bell + shimmer)
pings = buf()
def bell(fc, d=1.2, bright=2.0):
    n = int(d * SR); tt = np.arange(n) / SR
    m = np.sin(2 * np.pi * fc * 1.41 * tt) * bright * np.exp(-tt / 0.25)
    v = np.sin(2 * np.pi * fc * tt + m) * np.exp(-tt / 0.45) + 0.3 * np.sin(2 * np.pi * fc * 2 * tt) * np.exp(-tt / 0.2)
    return v * np.minimum(1, tt / 0.002)
for ts, nn, g in ((0.75, 84, 0.16), (3.0, 87, 0.20), (6.0, 89, 0.22), (9.0, 92, 0.24)):
    place(pings, bell(note(nn)), ts, g, pan=0.4)
    place(pings, bell(note(nn + 12), 0.6, 1.0), ts + 0.005, g * 0.4, pan=0.6)
pings = verb(pings, mix=0.35)

# ---------------------------------------------------------------- star-5 impact (11.25 - 11.625, then hard stop)
imp = buf()
n = int(0.6 * SR); tt = np.arange(n) / SR
boom = np.sin(2 * np.pi * np.cumsum(30 + 90 * np.exp(-tt / 0.06)) / SR) * np.exp(-tt / 0.5)
crash = hp(rng.standard_normal(n), 2500) * np.exp(-tt / 0.25)
place(imp, np.tanh(2.5 * boom), 11.25, 0.8)
place(imp, crash, 11.25, 0.30, pan=0.0)
place(imp, snare(1.4), 11.25, 0.6)
place(imp, bell(note(96), 0.6, 3.0), 11.25, 0.22, pan=0.4)
place(imp, kick(), 11.25, 0.8)

# ---------------------------------------------------------------- title hit (12.0 -> 15.0) with long tail
title = buf()
n = int(3.0 * SR); tt = np.arange(n) / SR
boom = np.tanh(2.0 * np.sin(2 * np.pi * np.cumsum(32 + 70 * np.exp(-tt / 0.08)) / SR) * np.exp(-tt / 0.9))
stab = np.zeros(n)
for k in (53, 60, 63, 67, 70, 72, 75):          # Fm9 voicing
    for det in (-0.07, 0.07): stab += saw(note(k) * 2 ** (det / 12), n, rng.random())
stab = lp(stab * np.exp(-tt / 0.7) * np.minimum(1, tt / 0.003), 4200) * 0.06
place(title, boom, 12.0, 0.7)
place(title, stab, 12.0, 1.0)
place(title, kick(), 12.0, 0.6)
place(title, bell(note(84), 1.5, 1.2), 12.75, 0.10, pan=-0.3)
place(title, bell(note(91), 1.5, 1.2), 13.5, 0.09, pan=0.3)
title = verb(title, IR_LONG, mix=0.45)
title[: idx(12.0)] = 0

# ---------------------------------------------------------------- mix
music = pad * 1.0 + ocean + siren + drums + sub * 0.9 + arp + lead + fx + pings + imp
music = hp(music, 25)
music *= cut[:, None]                 # TRUE silence 11.625 -> 12.0 (and nothing from the montage leaks into the title)
mix = music + title
fade = np.clip((15.0 - t_all) / 0.6, 0, 1) ** 1.5
mix *= fade[:, None]
mix = np.tanh(mix * 1.6) / 1.6
mix /= np.abs(mix).max() / 0.89
mix[idx(11.625):idx(12.0)] = 0.0
from scipy.io import wavfile
wavfile.write(sys.argv[1] if len(sys.argv) > 1 else "five-stars.wav", SR, mix.astype(np.float32))
print("wrote", sys.argv[1] if len(sys.argv) > 1 else "five-stars.wav")
