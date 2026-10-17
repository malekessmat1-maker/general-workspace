#!/usr/bin/env python3
"""ERA AI — INFINITE ZOOM: synthesised score built around the camera dive (numpy only), mixed to -14 LUFS / <= -1 dBTP with ffmpeg.

Derived from launch-v2/scripts/make_track.py (same instrument kit), re-scored for a one-take zoom:
  * a continuous rising drone + a 120 BPM pulse (0 -> 19.75), brighter with depth
  * an AIR layer: band-passed noise whose centre frequency and level follow the zoom speed (e-folds of scale per second),
    computed from the SAME camera curve as index.html (KNOTS / PULL are parsed out of index.html)
  * a soft hit as each layer opens (u = 1..5 at 3.5, 7.0, 10.5, 14.0, 17.5)
  * a reverse-whoosh rocket on the pull-out (19.75 -> 21.9), silence 21.9-22.0
  * flip hit + shimmer at 22.0, pill pop 24.6, morph swish 26.5, warm major pad to the end.
Usage: python3 scripts/make_track.py   (writes assets/audio/era-zoom-track.wav)
"""
import os, re, json, wave, subprocess
import numpy as np

SR = 48000
DUR = 30.0
N = int(SR * DUR)
BEAT = 0.5
FLIP = 22.0
rng = np.random.default_rng(11)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_DIR = os.path.join(ROOT, "assets", "audio")
TMP = os.path.join(ROOT, "renders", "audio")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TMP, exist_ok=True)

# ---------------- camera curve (identical maths to index.html) ----------------
html = open(os.path.join(ROOT, "index.html")).read()
KNOTS = json.loads(re.search(r"const KNOTS = (\[.*?\]);", html).group(1))
pm = re.search(r"const PULL = \{ t0: ([\d.]+), t1: ([\d.]+), u0: ([\d.\-]+), u1: ([\d.\-]+) \}", html)
PULL = dict(t0=float(pm.group(1)), t1=float(pm.group(2)), u0=float(pm.group(3)), u1=float(pm.group(4)))
KX = [k[0] for k in KNOTS]; KY = [k[1] for k in KNOTS]; n = len(KNOTS)
H = [KX[i + 1] - KX[i] for i in range(n - 1)]
D = [(KY[i + 1] - KY[i]) / H[i] for i in range(n - 1)]
M = [0.0] * n
M[0] = D[0]; M[-1] = 0.0
for i in range(1, n - 1):
    if D[i - 1] * D[i] <= 0:
        M[i] = 0.0
    else:
        w1, w2 = 2 * H[i] + H[i - 1], H[i] + 2 * H[i - 1]
        M[i] = (w1 + w2) / (w1 / D[i - 1] + w2 / D[i])


def pull_ease(x):
    return 0.5 * (x / 0.4) ** 3 if x < 0.4 else 1 - 0.5 * ((1 - x) / 0.6) ** 4.5


def U(t):
    if t >= PULL["t0"]:
        x = min(1.0, max(0.0, (t - PULL["t0"]) / (PULL["t1"] - PULL["t0"])))
        return PULL["u0"] + (PULL["u1"] - PULL["u0"]) * pull_ease(x)
    if t <= KX[0]:
        return KY[0]
    i = 0
    while i < n - 2 and t > KX[i + 1]:
        i += 1
    h = H[i]; s = (t - KX[i]) / h
    return ((2 * s**3 - 3 * s**2 + 1) * KY[i] + (s**3 - 2 * s**2 + s) * h * M[i]
            + (-2 * s**3 + 3 * s**2) * KY[i + 1] + (s**3 - s**2) * h * M[i + 1])


# ln(1/r) per segment j = -1..5 (end->L0 is measured in the page; ~ln(1920/(0.92*AI width)))
LNR = {-1: 3.0, 0: np.log(1102 / 14), 1: np.log(1010 / 16), 2: np.log(1102 / 46), 3: np.log(1102 / 52), 4: np.log(1102 / 11), 5: np.log(1 / 0.4)}
CR = 200  # control rate
tc = np.arange(int(DUR * CR)) / CR
uc = np.array([U(t) for t in tc])
duc = np.gradient(uc, 1 / CR)
efc = np.array([abs(d) * LNR[int(min(5, max(-1, np.floor(u))))] for u, d in zip(uc, duc)])  # e-folds / s
efc[tc >= 21.9] = 0.0


def ctrl(x):  # control-rate -> audio-rate
    return np.interp(np.arange(N) / SR, tc, x)


L = np.zeros(N); R = np.zeros(N)


def t_(d):
    return np.arange(int(SR * d)) / SR


def add(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
    R[i:i + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))


def lp_fast(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / fc) ** 4)
    return np.fft.irfft(X, len(x))


def hp_fast(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (fc / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X, len(x))


def bp_sweep(noise, f0, f1, q=3.0, blocks=64):
    out = np.zeros_like(noise); nn = len(noise); bs = nn // blocks + 1
    for b in range(blocks):
        s, e = b * bs, min(nn, (b + 1) * bs)
        if s >= e:
            break
        seg = noise[max(0, s - 256):min(nn, e + 256)]
        fc = f0 * (f1 / f0) ** (b / max(1, blocks - 1))
        X = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / SR)
        X *= np.exp(-0.5 * ((f - fc) / (fc / q)) ** 2)
        y = np.fft.irfft(X, len(seg)); off = s - max(0, s - 256)
        out[s:e] = y[off:off + (e - s)]
    return out


def bp_track(noise, fc_curve, q=2.2, hop=1024):
    """time-varying band-pass, overlap-add with Hann windows; fc_curve is audio-rate."""
    win = 2 * hop; w = np.hanning(win); out = np.zeros(len(noise) + win)
    f = np.fft.rfftfreq(win, 1 / SR)
    for s in range(0, len(noise) - win, hop):
        fc = max(80.0, fc_curve[s + hop])
        X = np.fft.rfft(noise[s:s + win] * w)
        X *= np.exp(-0.5 * ((f - fc) / (fc / q)) ** 2)
        out[s:s + win] += np.fft.irfft(X, win)
    return out[:len(noise)]


def kick(big=False):
    d = 0.6 if big else 0.42; t = t_(d)
    f = 45 + (150 if big else 110) * np.exp(-t / 0.045)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.32 if big else 0.2))
    click = rng.standard_normal(len(t)) * np.exp(-t / 0.004) * 0.25
    return np.tanh(1.6 * (body + click))


def saw(freq, d, detune=0.0, harmonics=10):
    t = t_(d); y = np.zeros(len(t))
    for h in range(1, harmonics + 1):
        y += np.sin(2 * np.pi * freq * (1 + detune) * h * t) / h
    return y


def pad_chord(freqs, d, bright=900):
    t = t_(d); y = np.zeros(len(t))
    for fq in freqs:
        for dt in (-0.004, 0.0, 0.005):
            y += saw(fq, d, dt, 8)
    y = lp_fast(y, bright)
    return y * np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.6) * 0.06


def boom(d=2.2):
    t = t_(d); f = 36 + 60 * np.exp(-t / 0.08)
    return np.tanh(1.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7))


def crash(d=2.5, hp=3500):
    t = t_(d)
    return hp_fast(rng.standard_normal(len(t)), hp) * np.exp(-t / 0.7) * 0.5


def shimmer(d=1.6, base=1318.5):
    t = t_(d); y = np.zeros(len(t))
    for k, fq in enumerate([base, base * 1.25, base * 1.5, base * 2.0, base * 2.5]):
        st = k * 0.07; tt = np.clip(t - st, 0, None)
        y += np.sin(2 * np.pi * fq * tt) * (t >= st) * np.exp(-tt / 0.5) * (1 + 0.3 * np.sin(2 * np.pi * 6 * tt))
    return y * 0.22


def bell(freq, d=1.4):
    t = t_(d)
    y = np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t / 0.15) + 0.25 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t / 0.06)
    return y * np.exp(-t / 0.55) * 0.35


def blip(freq=880, d=0.09):
    t = t_(d)
    return np.sin(2 * np.pi * freq * t * (1 + 0.5 * np.exp(-t / 0.02))) * np.exp(-t / 0.03)


def whoosh(d=0.6, up=True):
    y = bp_sweep(rng.standard_normal(int(SR * d)), 400 if up else 5000, 5000 if up else 400, q=1.8, blocks=48)
    t = t_(d)
    return y * np.sin(np.pi * t / d) ** 2 * 2.0


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


ta = np.arange(N) / SR
u_a = ctrl(uc); ef_a = ctrl(efc)
depth = np.clip((u_a + 0.0) / 5.1, 0, 1)
dark = (ta < 21.9).astype(float)
# fade the dark-half beds out in the last 60 ms before the silence gap
dark *= np.clip((21.9 - ta) / 0.06, 0, 1)

# ---- 1. drone: detuned saw stack, root glides A1 -> E2 with depth, filter opens with depth ----
root = hz(33) * 2 ** (7 * depth / 12)
ph = 2 * np.pi * np.cumsum(root) / SR
drone = np.zeros(N)
for mult, g in ((1, 1.0), (1.5, 0.45), (2, 0.5), (3, 0.18)):
    for det in (-0.003, 0.0, 0.004):
        p = ph * mult * (1 + det)
        drone += g * (np.sin(p) + 0.35 * np.sin(2 * p) + 0.15 * np.sin(3 * p))
# depth-dependent brightness: blend dark/bright filtered versions
d_lo = lp_fast(drone, 300); d_hi = lp_fast(drone, 1600)
drone = d_lo * (1 - depth) + d_hi * depth
drone_env = np.clip(ta / 1.5, 0, 1) * dark * (0.55 + 0.45 * depth)
add(drone * drone_env * 0.05, 0, 1.0)

# ---- 2. pulse: soft 120 BPM thump + gated octave pluck, louder with depth ----
for b in np.arange(0.0, 19.75, BEAT):
    g = 0.25 + 0.45 * min(1, U(b) / 5)
    add(kick(), b, g * 0.75)
for b in np.arange(0.25, 19.75, 0.25):
    m = 45 + (7 if (b // 2) % 2 else 0) + 12 * ((int(b * 4) % 2))
    tt = t_(0.18)
    pl = np.sin(2 * np.pi * hz(m) * 2 ** (7 * min(1, U(b) / 5.1) / 12) * tt) * np.exp(-tt / 0.06)
    add(lp_fast(np.tanh(2 * pl), 2500), b, 0.07 + 0.08 * min(1, U(b) / 5), 0.3 if int(b * 4) % 2 else -0.3)

# ---- 3. AIR layer: band-passed noise, pitch & level follow zoom speed ----
noise = rng.standard_normal(N)
fc = 260 + 520 * ef_a + 18 * ef_a ** 2
fc = np.minimum(fc, 9000)
air = bp_track(noise, fc, q=1.6)
lev = np.clip(ef_a / 6, 0, 1) ** 0.8 * 0.9 + 0.03 * dark
air *= lev * dark * 1.4
add(air, 0, 1.0, -0.15)
noise2 = rng.standard_normal(N)
add(bp_track(noise2, fc * 1.32, q=1.6) * lev * dark * 1.1, 0, 1.0, 0.15)

# ---- 4. soft hit as each layer opens ----
for i, at in enumerate([3.5, 7.0, 10.5, 14.0, 17.5]):
    add(kick(big=True), at, 0.55)
    add(boom(1.4), at, 0.35)
    add(bell(hz(69 + [0, 2, 4, 7, 9][i]), 1.6), at, 0.5, (-0.3, 0.3, -0.2, 0.2, 0.0)[i])
    add(crash(1.2, 6000), at, 0.12)
# particles gathering + dot pulses at the top
for k in range(16):
    add(blip(1760 + 120 * (k % 5), 0.05), 0.3 + k * 0.07, 0.04 + 0.004 * k, (k % 7 - 3) / 3.5)
add(bell(hz(81), 1.2), 1.3, 0.35)
add(blip(660, 0.1), 1.6, 0.25); add(blip(660, 0.1), 2.1, 0.25)
# ring sweep + playhead travel + sticker pops (small)
for i, at in enumerate([7.45, 7.7, 7.95]):
    add(blip(880 * (1, 1.25, 1.5)[i], 0.08), at, 0.18, (-0.5, 0.0, 0.5)[i])
add(whoosh(1.6, up=True), 10.8, 0.18)
add(shimmer(1.4, 1046.5), 12.3, 0.3)
add(whoosh(1.0, up=True), 14.6, 0.1)
add(blip(1318.5, 0.1), 16.2, 0.2)

# ---- 5. PULL-OUT: reverse-whoosh rocket 19.75 -> 21.9 ----
d = 21.9 - 19.75
t = t_(d)
x = t / d
env = np.where(x < 0.4, (x / 0.4) ** 2.2, 1.0) * np.clip((1 - x) / 0.05, 0, 1) ** 0.5
roar = bp_sweep(rng.standard_normal(len(t)), 7000, 220, q=1.2, blocks=96)  # reverse: high -> low as the world recedes
add(roar * env * 1.5, 19.75, 0.7)
rev = crash(d, 2500)[::-1] * 1.4  # reverse cymbal swelling into the reveal
add(rev, 19.75, 0.45)
tone_f = 880 * (0.25 ** x)
add(np.sin(2 * np.pi * np.cumsum(tone_f) / SR) * env * 0.25, 19.75, 0.5)
add(boom(1.6), 19.75, 0.35)
# silence gap
g0, g1 = int(21.9 * SR), int(FLIP * SR)
fade = np.linspace(1, 0, int(0.03 * SR))
L[g0 - len(fade):g0] *= fade; R[g0 - len(fade):g0] *= fade
L[g0:g1] = 0; R[g0:g1] = 0

# ---- 6. FLIP hit + shimmer, end card ----
add(kick(big=True), FLIP, 1.0)
add(boom(2.6), FLIP, 0.8)
add(crash(3.0), FLIP, 0.55)
add(shimmer(2.2, 1318.5), FLIP + 0.05, 0.9)
add(bell(hz(84), 2.0), FLIP, 0.4)
MAJOR = [[48, 52, 55, 59, 64], [53, 57, 60, 64], [55, 59, 62, 67], [48, 52, 55, 62]]
for k, st in enumerate([FLIP, 24.0, 26.0, 28.0]):
    dd = 2.15 if k < 3 else 2.0
    add(pad_chord([hz(m + 12) for m in MAJOR[k]], dd, 1900), st, 1.0, -0.25)
    add(pad_chord([hz(m) for m in MAJOR[k]], dd, 1400), st, 0.9, 0.25)
for b in np.arange(23.0, 29.0, 1.0):
    add(kick(), b, 0.35)
add(blip(784, 0.1), 23.05, 0.15); add(blip(988, 0.1), 23.45, 0.15)
add(blip(659, 0.14), 24.6, 0.45); add(bell(hz(76), 1.0), 24.6, 0.25)
add(whoosh(0.5, up=True), 26.3, 0.3)
add(shimmer(1.4, 1760), 26.75, 0.4)
add(bell(hz(79), 1.5), 27.3, 0.2)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.15) / 1.15
fo = int(1.4 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.6
fi = int(0.01 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
raw = os.path.join(TMP, "track-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"):p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
out = os.path.join(OUT_DIR, "era-zoom-track.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-t", str(DUR), out], check=True)
print("measured in:", m["input_i"], "LUFS, TP", m["input_tp"], "-> wrote", out)
np.savetxt(os.path.join(TMP, "speed.csv"), np.stack([tc, uc, efc], 1)[::10], fmt="%.3f", delimiter=",", header="t,u,efolds_per_s")
