#!/usr/bin/env python3
"""POWER v3 ("POWER ON") — original score, sound design, sonic logo and final mix (numpy synthesis + ffmpeg). No samples.
  POWER_DUR=90 python3 src/audio/make_score_v3.py  -> assets/music/power-film-mix-v3.flac (+ .m4a), stems-v3/*, chatterbox-v3/final/vo-stem-v3.flac
Cues come from src/v3/plan.json (VO placements, every flash -> shutter click / heartbeat / thwack, power-on events).
Arc: mysterious (archive) -> a single low piano note under burst 1 -> pulse that builds through the bursts (heartbeat rising in Act 4)
     -> brief lift on the held award -> dark minimal, things dissolve -> SILENCE -> heartbeat, a hand on the switch -> CLUNK x4 + hum
     -> surge and confident finale -> sonic logo = breaker clunk + rising chord. Full drop-outs: 19.30-20.80 and 121.40-123.00."""
import os, sys, json, wave, subprocess
os.environ.setdefault("POWER_DUR", "90.0")
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from instruments import *  # noqa
TMP = "/dev/shm/power-audio"; os.makedirs(TMP, exist_ok=True)
OUTD = os.path.join(ROOT, "assets", "music"); os.makedirs(OUTD + "/stems-v3", exist_ok=True)
VODIR = os.path.join(ROOT, "production", "voiceover", "chatterbox-v3")
BEAT = 60 / 84; BAR = 4 * BEAT
PLAN = json.load(open(os.path.join(ROOT, "src/v3/plan.json")))
VO_STARTS = {k: v[0] for k, v in PLAN["vo"].items()}
VOGAIN = {"v3_13": 0.55}   # the whisper-quiet line under the spark
def read_wav(p):
    w = wave.open(p); n = w.getnframes(); sw = w.getsampwidth(); raw = w.readframes(n); sr = w.getframerate(); w.close()
    if sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3); x = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16))
        x = np.where(x >= 1 << 23, x - (1 << 24), x) / float(1 << 23)
    else:
        x = np.frombuffer(raw, "<i2") / 32768.0
    return x.astype(np.float64), sr

# extra voices for this film -------------------------------------------------------------------------------
def thock(d=0.25, f=180):   # tennis ball on clay / racket string, distant
    t = t_(d); return (np.sin(2 * np.pi * (f + 260 * np.exp(-t / 0.004)) * t) * np.exp(-t / 0.035) + bp_sweep(noise(d), 2400, 1400, q=1.2, blocks=4) * np.exp(-t / 0.006) * 0.8)
def racket_hit():           # close string impact: bright ping + body thump + air
    d = 0.6; t = t_(d)
    ping_ = (np.sin(2 * np.pi * 620 * t) + 0.5 * np.sin(2 * np.pi * 1310 * t)) * np.exp(-t / 0.05) * 0.6
    body = np.sin(2 * np.pi * (140 + 300 * np.exp(-t / 0.006)) * t) * np.exp(-t / 0.05) * 1.0
    snap = bp_sweep(noise(d), 4000, 2500, q=1.5, blocks=4) * np.exp(-t / 0.004) * 1.4
    return np.tanh(1.4 * (ping_ + body + snap))
def crickets(d):
    t = t_(d); car = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 32 * t) > 0.3) * ((t * 1.7) % 1 < 0.35)
    car2 = np.sin(2 * np.pi * 4720 * t) * (np.sin(2 * np.pi * 29 * t) > 0.4) * (((t + 0.4) * 1.3) % 1 < 0.3)
    return (car + 0.7 * car2) * 0.05 * np.minimum(1, t / 1.0) * np.minimum(1, (d - t) / 1.0)
def wind(d, g=1.0):
    t = t_(d); return lp(noise(d), 500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t + 1)) * 0.25 * g * np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.5)
def room(d, g=1.0):
    t = t_(d); return lp(noise(d), 260) * 0.12 * g * np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 0.8)
def rev_swell(note=62, d=2.0):
    y = piano(note, d, 0.8)[::-1]; t = t_(len(y) / SR); return y * (t / t[-1]) ** 1.5
def footstep():
    d = 0.18; t = t_(d); return (np.sin(2 * np.pi * (70 + 90 * np.exp(-t / 0.01)) * t) * np.exp(-t / 0.04) + lp(noise(d), 1500) * np.exp(-t / 0.02) * 0.5)
def tread_hum(d):
    t = t_(d); return (np.sin(2 * np.pi * 100 * t) * 0.3 + np.sin(2 * np.pi * 200 * t) * 0.1 + lp(noise(d), 800) * 0.4) * 0.12 * np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
def film_flap(d):           # the tail of the film slapping the reel after it runs out
    out = np.zeros(int(SR * d)); k = 0.0
    while k < d - 0.03:
        c = clock_tick(hi=False) * 0.9; i = int(k * SR); out[i:i + len(c)] += c[: len(out) - i]; k += 0.041
    return out
def pluck(note, d=0.45, vel=0.7):
    return piano(note, d, vel) * np.minimum(1, (d - t_(d)) / 0.08)
def string_pad(notes, d, bright=1200, g=1.0):
    t = t_(d); y = np.zeros(len(t))
    for nt in notes:
        for dt in (-0.003, 0.0, 0.004):
            y += saw(hz(nt), d, dt, 10) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * t))
    return lp(y, bright) * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.0) * 0.045 * g

def chords_over(a, b, prog, bright, g, bar=BAR, pan=0.25):
    st = a; k = 0
    while st < b - 1e-6:
        d = min(bar, b - st); ch = prog[k % len(prog)]
        add(string_pad(ch, d + 0.6, bright, g), st, 1.0, -pan); add(string_pad([n - 12 for n in ch], d + 0.6, bright * 0.7, g * 0.7), st, 1.0, pan)
        st += bar; k += 1

Dm = [62, 65, 69]; Bbmaj7 = [58, 62, 65, 69]; Fadd9 = [53, 57, 60, 67]; C = [60, 64, 67]; Gm = [55, 58, 62]; Am = [57, 60, 64]; F = [53, 57, 60]; Bb = [58, 62, 65]
REFLECT = [Dm, Bbmaj7, Fadd9, C]
FINALE = [F, C, Dm, Bb]


# ------------------------------------------------------------- v2 voices
def shutter():   # mechanical camera shutter: mirror slap + curtain, two clicks 25 ms apart
    d = 0.12; t = t_(d); y = np.zeros(len(t))
    for o, g, f in ((0.0, 1.0, 3200), (0.026, 0.7, 2400)):
        tt = np.clip(t - o, 0, None); y += bp_sweep(noise(d), f * 1.3, f, q=1.6, blocks=3) * np.exp(-tt / 0.006) * (t >= o) * g
    return y * 1.5 + np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.012) * 0.3
def breaker():   # heavy electrical breaker / contactor: hard metallic snap + low body thump + sub + short buzz
    d = 1.6; t = t_(d)
    snap = bp_sweep(noise(d), 4500, 1800, q=1.2, blocks=8) * np.exp(-t / 0.01) * 2.4
    body = np.sin(2 * np.pi * (60 + 90 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.18) * 1.6
    ring = (np.sin(2 * np.pi * 890 * t) + 0.6 * np.sin(2 * np.pi * 1530 * t)) * np.exp(-t / 0.09) * 0.25
    buzz = np.tanh(3 * np.sin(2 * np.pi * 100 * t)) * np.exp(-t / 0.08) * 0.10   # soft-clipped (a hard square aliases and overshoots in AAC)
    return np.tanh(1.3 * (snap + body + ring + buzz))
def hum(d, f=100.0):   # floodlight ballast / mains hum with slow beating
    t = t_(d); y = sum(np.sin(2 * np.pi * f * k * t) / k for k in (1, 2, 3, 5)) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t))
    return lp(y, 900) * 0.18 * np.minimum(1, t / 0.08)
def roll(d):   # a tennis ball rolling across clay: grainy low noise with a slow rotation tick
    t = t_(d); n = bp_sweep(noise(d), 700, 380, q=1.0, blocks=16) * (0.6 + 0.4 * np.sin(2 * np.pi * 6.5 * t * (1 - 0.5 * t / d)) ** 2)
    return n * np.minimum(1, t / 0.1) * (1 - t / d) ** 0.6 * 0.8
def burn(d=0.25):  # film burn crackle
    t = t_(d); return hp(noise(d), 3000) * (rng.random(len(t)) > 0.985) * 1.5 * np.exp(-t / 0.15)


def tick():      # dead-battery tick: tiny relay click + 2 kHz blip
    d = 0.06; t = t_(d); return (np.sin(2 * np.pi * 2100 * t) * np.exp(-t / 0.01) * 0.5 + hp(noise(d), 4000) * np.exp(-t / 0.004) * 0.6)
def crt_on():    # a screen flickering on: degauss thump + rising whine
    d = 0.35; t = t_(d); return (np.sin(2 * np.pi * (60 + 40 * t / d) * t) * np.exp(-t / 0.1) * 0.6 + np.sin(2 * np.pi * np.cumsum(4000 + 9000 * t / d) / SR) * 0.06 * np.exp(-t / 0.2) + hp(noise(d), 5000) * np.exp(-t / 0.02) * 0.3)
def crt_off():   # power-down: falling tone + click
    d = 0.5; t = t_(d); f = 1400 * np.exp(-t / 0.08) + 60
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18) * 0.5 + hp(noise(0.5), 3000) * np.exp(-t / 0.006) * 0.5
def zap(d=0.18, seed=0):
    rr = np.random.default_rng(seed); t = t_(d); y = hp(rr.standard_normal(len(t)), 1800) * (rr.random(len(t)) > 0.6)
    return y * np.exp(-t / (d * 0.5)) * 0.9 + np.sin(2 * np.pi * (1800 + 600 * rr.random()) * t) * np.exp(-t / 0.03) * 0.2
def whine(d, f0=180, f1=2400):
    t = t_(d); f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.15 + 0.85 * (t / d) ** 2) * 0.35
def snip():      # jump cut: tape slice
    d = 0.08; t = t_(d); return bp_sweep(noise(d), 6000, 2500, q=1.4, blocks=3) * np.exp(-t / 0.008) * 1.2
def ping(f=1760):
    d = 1.8; t = t_(d); return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.2)) * np.exp(-t / 0.5) * 0.4
def jsrand(seed):   # same LCG as the compositions' seeded()
    s = [seed]
    def r(): s[0] = (s[0] * 1103515245 + 12345) & 0x7fffffff; return s[0] / 0x7fffffff
    return r
T8 = PLAN["T8"]; NT = 12
# ===================================================== ACT 1 — LOW POWER (0-14)
use("sfx")
add(hum(20.0, 50.0), 0.5, 0.35); add(room(20.0, 0.4), 0.3, 1.0)
for k in range(21): add(tick(), 1.0 + k * 1.0 + 0.5, 0.5 if k == 0 else 0.22)          # the low-power blink
r = jsrand(31)
for i in range(NT): add(crt_on(), 1.9 + i * 0.32 + r() * 0.2, 0.32, (i % 4 - 1.5) * 0.25)
use("music")
add(drone(20.0, base=36.71), 1.0, 0.65); add(sub(36.71, 19.0), 1.5, 0.15)
for at, n in ((3.0, 50), (7.5, 53), (11.5, 48)): add(piano(n, 4.5, 0.32), at, 0.4)
# ===================================================== ACT 2 — THE PROBLEM (14-22)
use("sfx")
add(mouse_click(), 15.0, 0.7); add(deck_clunk(), 15.05, 0.5)                              # the camera's OFF switch
for k in range(NT): add(crt_off(), 16.2 + k * (3.6 / NT), 0.42, ((k * 7) % NT / NT - 0.5) * 0.8)
# ---- SILENCE 20.20 - 22.15
# ===================================================== ACT 3 — POWER ON (22-28)
use("sfx")
add(blip(880, 0.12), 22.2, 0.3); add(mouse_click(), 22.95, 0.6)
add(boom(2.6), 23.0, 0.55); add(crash(1.5), 23.0, 0.25); add(hum(4.0, 100.0), 23.0, 0.55)
rr = np.random.default_rng(5)
for k in range(26): add(zap(0.12 + 0.12 * rr.random(), k), 23.0 + k * 0.065 + rr.random() * 0.03, 0.45 * (1 - k / 30), rr.random() * 1.6 - 0.8)
add(kick(big=True), 24.62, 0.45); add(sub(55.0, 1.6), 24.62, 0.4); add(whoosh(0.6, True), 27.3, 0.45)
use("music")
add(whine(1.0, 120, 1400), 22.0, 0.25); add(brass([38, 45, 50], 2.0, 1500), 24.62, 0.3)
# ===================================================== ACT 4 — EDITING (28-44): + percussion
use("sfx")
for c in PLAN["cuts"]: add(snip(), c, 0.38, 0.1)
add(whoosh(0.6, True), PLAN["split"] - 0.2, 0.35); add(shimmer(1.2, 1318.5), PLAN["colour"], 0.12)
use("music")
for x in beats(28.0, 43.9, BEAT):
    add(kick(), x, 0.55); add(hat(), x + BEAT / 2, 0.08, 0.3)
for x in beats(28.0 + BEAT, 43.9, BEAT * 2): add(clap(), x, 0.3)
for k, x in enumerate(beats(28.0, 43.9, BEAT / 2)): add(pluck([50, 57, 62, 65][k % 4], 0.35, 0.4), x, 0.22, 0.3 if k % 2 else -0.3)
chords_over(28.0, 44.0, [[50, 57, 62], [46, 53, 58], [41, 48, 53], [48, 55, 60]], 900, 0.4)
# ===================================================== ACT 5 — MOTION (44-58): + synths
use("sfx")
for at in (44.25, 44.61, 44.97): add(kick(big=True), at, 0.35); add(whoosh(0.3, True), at - 0.15, 0.2)
add(whoosh(0.5, True), 46.95, 0.25); add(blip(1320, 0.1), 47.6, 0.2); add(blip(1760, 0.1), 48.0, 0.2)
add(boom(2.0), PLAN["knight"][0], 0.45); add(shimmer(3.0, 880.0), PLAN["knight"][0] + 0.3, 0.12)
use("music")
for x in beats(44.0, 57.9, BEAT):
    add(kick(), x, 0.6); add(hat(), x + BEAT / 2, 0.1, 0.3)
for x in beats(44.0 + BEAT, 57.9, BEAT * 2): add(snare(), x, 0.32)
for k, x in enumerate(beats(44.0, 57.9, BEAT / 4)):
    n = [62, 65, 69, 72, 69, 65, 62, 57][k % 8] + (0 if int((x - 44) / BAR) % 2 == 0 else -2)
    add(lp(saw(hz(n), 0.16, 0.003, 10), 2600) * np.exp(-t_(0.16) / 0.06) * 0.07, x, 1.0, 0.4 if k % 2 else -0.4)
chords_over(44.0, 58.0, [[62, 65, 69], [58, 62, 65], [60, 64, 67], [57, 60, 64]], 1600, 0.5)
add(sub(36.71, 7.6), PLAN["knight"][0], 0.25)
# ===================================================== ACT 6 — GROWTH (58-70): full drums + bass
use("sfx")
for k in range(6): add(zap(0.14, 100 + k), 60.4 + k * 0.32, 0.3, -0.6 + 0.24 * k); add(blip(1200 + 120 * k, 0.08), 61.0 + k * 0.32, 0.18)
add(riser(2.4, 300, 5000), 67.4, 0.22)
use("music")
FIN = [[53, 57, 60], [60, 64, 67], [62, 65, 69], [58, 62, 65]]
for k, x in enumerate(beats(58.0, 69.9, BEAT / 2)):
    if k % 2 == 0: add(kick(), x, 0.62)
    add(hat(open_=(k % 4 == 3)), x + BEAT / 4, 0.1, 0.3)
    if k % 4 == 2: add(clap(), x, 0.32)
    ch = FIN[int((x - 58.0) / BAR) % 4]; add(bass_note(hz(ch[0] - 24), 0.3), x, 0.3)
chords_over(58.0, 70.0, FIN, 2200, 0.6)
for k, x in enumerate(beats(58.0, 69.9, BEAT)): add(piano(FIN[int((x - 58.0) / BAR) % 4][k % 3] + 12, 1.4, 0.45), x, 0.28)
# ===================================================== ACT 7 — THE SPARK (70-74)
use("sfx")
for s_ in PLAN["spark"]: add(shutter(), s_["t"], 0.32, 0.2 if PLAN["spark"].index(s_) % 2 else -0.2)
add(ping(1760), T8["dot"], 0.32)
use("music"); add(string_pad([50, 57, 62], 3.6, 700, 0.5), 70.4, 1.0)
# ===================================================== ACT 8 — FULL POWER (74-90)
use("sfx")
add(whine(T8["reignite"] - 74.0, 200, 2200), 74.0, 0.8)                                     # charging to 100 %
add(kick(big=True), T8["reignite"], 0.55); add(boom(2.2), T8["reignite"], 0.45); add(crash(2.0), T8["reignite"], 0.3)
for i in range(NT): add(crt_on(), T8["reignite"] + (i % 3) / 24, 0.12, (i % 4 - 1.5) * 0.3)
add(riser(T8["flood"] - T8["reignite"] + 0.3, 400, 7000), T8["reignite"] + 0.2, 0.25)
add(boom(3.0), T8["flood"] + 0.4, 0.6); add(crash(2.5), T8["flood"] + 0.4, 0.35)            # white-hot
# SONIC LOGO (original): a charge-up whine resolving into a deep hit + the red-dot ping
add(whine(T8["dotland"] - T8["mark"], 300, 3200), T8["mark"], 0.45)
add(kick(big=True), T8["dotland"], 0.55); add(sub(36.71 * 2, 2.4), T8["dotland"], 0.45); add(ping(1760), T8["dotland"] + 0.02, 0.55); add(ping(2637), T8["dotland"] + 0.12, 0.25)
use("music")
for x in beats(T8["reignite"], T8["flood"] + 0.3, BEAT / 2): add(kick(), x, 0.5); add(hat(), x + BEAT / 4, 0.1, 0.3)
chords_over(T8["reignite"], T8["flood"] + 0.4, [[53, 57, 60, 65]], 3000, 0.8)
chords_over(T8["dotland"], T8["fade"] + 0.6, [[50, 57, 62, 66], [55, 59, 62, 67], [52, 57, 61, 64], [50, 57, 62, 66]], 1800, 0.55, bar=2.6)
for at, n in ((T8["l1"], 74), (T8["l2"], 78), (T8["endcard"], 81), (T8["endcard"] + 1.4, 86)): add(piano(n, 3.0, 0.45), at, 0.4, 0.2); add(piano(n - 24, 3.0, 0.32), at, 0.3)

# ===================================================== VO bus + ducking (Chatterbox narrator)
use("vo")
act = np.zeros(N)
ir_t = t_(0.4); ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.08); ir[: int(0.010 * SR)] = 0; ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
for lid, st in VO_STARTS.items():
    src = os.path.join(VODIR, "processed", f"vo_{lid}.flac"); tmpw = os.path.join(TMP, f"v3_{lid}.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ar", "48000", "-ac", "1", "-c:a", "pcm_s24le", tmpw], check=True)
    x, sr = read_wav(tmpw)
    wet = np.convolve(x, ir)[: len(x) + int(0.35 * SR)]; dry = np.concatenate([x, np.zeros(len(wet) - len(x))])
    add((dry * 0.94 + wet * 0.07) * VOGAIN.get(lid, 1.0), st, 1.0, 0.0)
    a, b = int(st * SR), min(N, int((st + len(x) / SR) * SR)); act[a:b] = 1
k = int(0.03 * SR); env = np.convolve(act, np.ones(k) / k, mode="same")
from scipy.ndimage import maximum_filter1d, uniform_filter1d
env = maximum_filter1d(env, size=int(0.30 * SR)); env = uniform_filter1d(env, size=int(0.35 * SR))
duck_m = 10 ** (-9.0 * env / 20); duck_s = 10 ** (-3.5 * env / 20)

# ======================================================================== mix
# ======================================================================== mix
def gate_all(a, b, fade=0.03):
    for nm in ("music", "sfx"):
        for ch in BUS[nm]:
            g0, g1 = int(a * SR), int(b * SR); f = np.linspace(1, 0, int(fade * SR))
            ch[g0 - len(f):g0] *= f; ch[g0:g1] = 0
            fi = np.linspace(0, 1, int(0.02 * SR)); ch[g1:g1 + len(fi)] *= fi
gate_all(20.20, 22.15)          # the silence before POWER ON
M = [BUS["music"][c] * duck_m * 0.5 for c in (0, 1)]
S = [BUS["sfx"][c] * duck_s * 0.9 for c in (0, 1)]
V = [BUS["vo"][c] * 1.3 for c in (0, 1)]
mix = np.stack([M[0] + S[0] + V[0], M[1] + S[1] + V[1]], 1)
# gentle fade-out tail
tail = int(1.2 * SR); mix[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 2

def write24(path, arr):
    arr = np.clip(arr, -1, 1); x = (arr * (2 ** 23 - 1)).astype(np.int32)
    b = np.zeros((x.size, 3), np.uint8); f = x.reshape(-1)
    b[:, 0] = f & 255; b[:, 1] = (f >> 8) & 255; b[:, 2] = (f >> 16) & 255
    w = wave.open(path, "wb"); w.setnchannels(arr.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b.tobytes()); w.close()

pk = np.abs(mix).max(); mix = mix / pk * 0.5
raw = os.path.join(TMP, "mix-raw.wav"); write24(raw, mix)
for nm, arr in (("music", np.stack(M, 1)), ("sfx", np.stack(S, 1)), ("vo", np.stack(V, 1)), ("music-and-effects", np.stack([M[0] + S[0], M[1] + S[1]], 1))):
    p = os.path.join(TMP, f"stem-{nm}.wav"); write24(p, arr / pk * 0.5)
    dst = os.path.join(VODIR, "final", "vo-stem-v3.flac") if nm == "vo" else os.path.join(OUTD, "stems-v3", f"{nm}.flac")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", dst], check=True); os.remove(p)
# two-pass loudnorm to -14 LUFS / -1.0 dBTP (linear), then a true-peak limiter safety
def measure(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "loudnorm=I=-14:TP=-1.2:LRA=14:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    return json.loads(r[r.rfind("{"):r.rfind("}") + 1])
m = measure(raw)
out = os.path.join(TMP, "power-film-mix-v3.wav")
af = (f"loudnorm=I=-13.7:TP=-1.5:LRA=14:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,lowpass=f=15000:poles=2,alimiter=limit=0.84:attack=1:release=40:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
os.remove(raw)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, "power-film-mix-v3.flac")], check=True)          # master (lossless)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "aac", "-b:a", "256k", os.path.join(OUTD, "power-film-mix-v3.m4a")], check=True)  # for the composition / Studio
print("final:", measure(out)["input_i"], "LUFS", measure(out)["input_tp"], "dBTP ->", out)
