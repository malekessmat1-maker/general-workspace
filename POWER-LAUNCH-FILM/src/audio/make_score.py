#!/usr/bin/env python3
"""POWER — original score, sound design, sonic logo and final mix (numpy synthesis + ffmpeg). No samples, no third-party music.

  python3 src/audio/make_score.py            -> assets/music/power-film-mix.flac (+ .m4a)  (165.0 s, -14 LUFS, <= -1 dBTP)
                                               + production/voiceover/ai-narrator/final/vo-stem.flac, assets/music/stems/*.flac
Cue sheet mirrors production/TIMELINE.md. Key: D minor. Tempo of the rhythmic sections: 84 BPM (beat 0.714 s).
Arc: mysterious -> reflective -> building -> rhythmic & restrained -> brief lift -> dark minimal -> SILENCE -> heartbeat / sub
     -> powerful return -> confident finale -> sonic logo.   Full drop-outs: 19.30-20.80 and 129.85-132.00 (music + sfx = 0).
VO (AI narrator, Kokoro-82M) is placed from VO_STARTS; music is ducked ~9 dB under it, sfx ~4 dB."""
import os, sys, json, wave, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from instruments import *  # noqa  (SR, DUR, N, BUS, use, add, instruments ...)
import instruments as I

TMP = "/dev/shm/power-audio"; os.makedirs(TMP, exist_ok=True)   # large intermediates on tmpfs (disk is nearly full)
OUTD = os.path.join(ROOT, "assets", "music"); os.makedirs(OUTD + "/stems", exist_ok=True)
VODIR = os.path.join(ROOT, "production", "voiceover", "ai-narrator")
BEAT = 60 / 84; BAR = 4 * BEAT

# ------------------------------------------------------------------ VO placements (seconds) — single source of truth
VO_STARTS = {
    "a1_1": 2.6, "a1_2": 6.6, "a1_3": 9.7, "a1_4": 13.6,
    "a2_1": 21.2, "a2_2": 24.3, "a2_3": 30.9, "a2_4": 35.0,
    "a3_1": 42.6, "a3_2": 45.8, "a3_3": 50.3, "a3_4": 58.4,
    "a4_1": 67.6, "a4_2": 72.6, "a4_3": 79.0,
    "a5_1": 87.6, "a5_2": 92.8, "a5_3": 96.2,
    "a6_1": 100.6, "a6_2": 104.0, "a6_3": 108.2, "a6_4": 112.4, "a6_5": 116.6, "a6_6": 123.6, "a6_7": 126.6,
    "a7_1": 133.0, "a7_2": 135.8, "a7_3": 139.4,
    "a8_1": 145.4, "a8_2": 149.8, "a8_3": 154.4, "a8_4": 158.6,
}
json.dump(VO_STARTS, open(os.path.join(VODIR, "vo-placements.json"), "w"), indent=1)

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

# ======================================================================== ACT 1 — BEFORE THE WORLD KNEW (0-20)
use("sfx")
add(boom(3.0), 0.15, 0.35)                                   # low rumble out of black
add(room(19.0, 0.6), 0.2, 1.0)
add(tape_start(0.9), 1.0, 0.55)                              # projector motor spins up
add(deck_clunk(), 1.15, 0.6)                                 # lamp strikes
add(projector(17.6), 1.25, 0.32)                             # projector runs
for at in (3.0, 5.6, 8.0, 10.6, 12.8, 14.8, 16.6):            # mechanical click on each plate change
    add(clock_tick(hi=False), at, 0.45, 0.2); add(clock_tick(hi=True), at + 0.012, 0.15, -0.2)
add(film_flap(0.75), 18.6, 0.35)                              # film runs out
add(tape_stop(0.55), 18.75, 0.6)
add(deck_clunk(), 19.28, 0.7)                                # lamp off
use("music")
add(drone(18.6, base=36.71), 0.7, 1.15)                       # D1 drone
add(sub(36.71, 18.4), 0.9, 0.22)
for at, n, v in ((3.0, 69, 0.38), (5.6, 65, 0.34), (8.0, 74, 0.36), (10.6, 64, 0.32), (12.8, 72, 0.36), (14.8, 69, 0.34), (16.6, 62, 0.4)):
    add(piano(n, 3.2, v), at + 0.03, 0.6, 0.15); add(piano(n - 24, 3.4, v * 0.6), at + 0.03, 0.35, -0.15)
add(string_pad([50, 57], 6.0, 600, 0.8), 12.9, 1.0)          # tension under "before anyone believed"
# ---- DROP-OUT 1: 19.30 - 20.80 (everything gated to zero below, after the mix is built)

# ======================================================================== ACT 2 — BEFORE I KNEW WHERE I WAS GOING (20-41)
use("sfx")
add(projector(9.5), 20.9, 0.07)                               # faint home-movie projector under the childhood photo
add(hiss(20.0), 20.9, 0.05)
add(rev_swell(69, 1.6), 29.2, 0.35)                           # film dissolve into the newer photo
add(whoosh(1.0, True), 40.0, 0.22)                            # light pass into Act 3
add(shimmer(1.6, 1174.7), 40.3, 0.25)
use("music")
st = 21.0                                                      # felt-piano arpeggio motif on the chord tones
for barn in range(7):
    ch = REFLECT[barn % 4]; base = st + barn * BAR
    pat = [ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1]]
    for k, n in enumerate(pat):
        at = base + k * BEAT * 0.66
        if at < 40.5: add(piano(n, 2.6, 0.42 + 0.06 * (k == 0)), at, 0.55, 0.2 - 0.08 * k)
    add(piano(ch[0] - 24, 3.4, 0.5), base, 0.45, -0.1)
chords_over(21.0, 40.8, REFLECT, 700, 0.75)

# ======================================================================== ACT 3 — THE COURT (41-66)
use("sfx")
add(crickets(5.2), 41.0, 1.0)                                 # night court (IMAGE 04)
add(room(5.0, 0.8), 41.0, 1.0)
add(wind(19.0, 0.9), 45.6, 1.0)                               # open clay court by day
for at in (46.3, 47.9, 49.6, 50.1, 51.9):                     # distant rally on other courts
    add(thock(0.25, 160), at, 0.10, 0.6)
for at in (52.2, 52.62):                                      # ball bounce on clay before the forehand
    add(thock(0.3, 120), at, 0.35, -0.2)
add(racket_hit(), 53.0, 0.85, 0.1)                            # THE CUT: impact on the forehand (IMAGE 07)
add(whoosh(0.5, False), 52.85, 0.2)
for at in (58.2, 61.2):
    add(thock(0.25, 150), at, 0.12, 0.5)
add(whoosh(1.1, True), 64.5, 0.6, -0.6)                       # tennis-ball transition crosses the frame
add(thock(0.3, 140), 65.55, 0.55, 0.6)
use("music")
for k, x in enumerate(beats(42.0, 64.6, BEAT / 2)):            # building pulse: muted plucks, 8ths
    n = [50, 57, 62, 57][k % 4] + (0 if x < 53 else 2 if (int((x - 53) / BAR) % 2) else 0)
    add(pluck(n, 0.4, 0.45 + 0.25 * min(1, (x - 42) / 20)), x, 0.32 + 0.18 * min(1, (x - 42) / 20), 0.3 if k % 2 else -0.3)
chords_over(42.0, 64.8, [Dm, Bb, F, C], 800, 0.6)
chords_over(53.0, 64.8, [[74, 77, 81], [70, 74, 77], [72, 77, 81], [72, 76, 79]], 1500, 0.45, pan=0.5)
for x in beats(50.0, 64.6, BEAT * 2):                          # soft kick on 1 and 3, rising
    add(kick(), x, 0.35 + 0.35 * min(1, (x - 50) / 14))
add(boom(2.0), 53.0, 0.35)
add(riser(2.2, 300, 5000), 62.4, 0.25)

# ======================================================================== ACT 4 — THE WORK NOBODY SEES (66-86)
use("sfx")
n_ = 0; x = 66.4
while x < 72.0:                                               # typing on the laptop
    add(key_click(), x, 0.18, 0.2); n_ += 1; x += 0.11 + 0.07 * ((n_ * 7) % 5) / 5 + (0.35 if n_ % 17 == 0 else 0)
add(room(20.0, 0.7), 66.0, 1.0)
for at in (74.3, 76.9):                                       # gym: plates settle on the rack, far away
    add(deck_clunk(), at, 0.18, -0.5)
add(tread_hum(7.0), 79.0, 0.9)                                 # alone, early: treadmill hum + steady steps (IMAGE 02 slot)
for x in beats(79.0, 85.8, 0.36):
    add(footstep(), x, 0.22, -0.15 if int(x / 0.36) % 2 else 0.15)
use("music")
for x in beats(66.0, 85.6, BEAT):                              # rhythmic & restrained: kick / tick, bass ostinato
    add(kick(), x, 0.55)
    add(hat(), x + BEAT / 2, 0.08, 0.35)
for k, x in enumerate(beats(66.0, 85.6, BEAT / 2)):
    add(bass_note(hz([38, 38, 45, 38, 41, 38, 45, 43][k % 8]), 0.3), x, 0.28)
for x in beats(66.0 + BEAT, 85.6, BEAT * 2): add(clap(), x, 0.18)
chords_over(66.0, 86.0, [Dm, Gm, Bb, C], 900, 0.55)

# ======================================================================== ACT 5 — A MOMENT OF RECOGNITION (86-99)
use("sfx")
add(room(13.0, 0.8), 86.0, 1.0)
use("music")
chords_over(86.0, 95.6, [Bbmaj7, Fadd9, [60, 64, 67, 74]], 2200, 0.85, bar=3.2)   # the brief lift
for at, n in ((86.2, 77), (87.8, 81), (89.4, 79), (91.0, 84), (92.6, 81), (94.2, 77)):
    add(piano(n, 3.0, 0.5), at, 0.5, 0.25); add(piano(n - 12, 3.0, 0.35), at, 0.35, -0.25)
add(shimmer(2.0, 1396.9), 86.1, 0.18)
add(drone(4.0, base=36.71), 95.3, 1.0)                         # turns darker
for at, n in ((96.1, 62), (97.0, 61), (97.9, 58)):              # descending: D C# Bb
    add(piano(n, 3.0, 0.45), at, 0.55); add(piano(n - 24, 3.0, 0.35), at, 0.4)

# ======================================================================== ACT 6 — THE THINGS NOBODY SAW (99-132)
use("sfx")
add(room(30.0, 0.9), 99.2, 1.0)
for k in range(28):                                             # cursor blink ticks, very soft
    add(clock_tick(hi=True), 99.6 + k * 0.5, 0.025, 0.4)
for at in (104.6, 108.8, 112.9):                                # a file closing, a folder shutting
    add(mouse_click(), at, 0.3, 0.2)
add(glitch(0.35), 111.5, 0.12)
add(rev_swell(57, 2.6), 113.0, 0.25)
add(glitch(0.3), 120.9, 0.1)
add(whoosh(2.4, False), 121.0, 0.22)                            # the concept dissolves into particles
add(shimmer(2.4, 659.3), 121.6, 0.12)
use("music")
add(drone(30.6, base=36.71), 99.0, 0.75)
add(sub(36.71, 30.0), 99.3, 0.18)
for at, n in ((100.2, 62), (104.0, 65), (108.0, 60), (112.2, 58), (116.4, 57), (123.2, 62), (126.4, 53)):
    add(piano(n, 4.0, 0.36), at, 0.48, 0.2); add(piano(n - 12, 4.0, 0.26), at + 0.02, 0.3, -0.2)
add(string_pad([50, 53, 57], 12.0, 500, 0.6), 117.0, 1.0)
# ---- DROP-OUT 2: 129.85 - 132.00 (total silence before the decision)

# ======================================================================== ACT 7 — THE DECISION (132-143)
use("sfx")
add(room(10.0, 0.35), 132.0, 1.0)
for at in (133.6, 135.0, 136.4, 137.7, 139.0, 140.2, 141.3):    # heartbeat, getting closer
    add(heartbeat(), at, 0.55 + 0.05 * (at - 133.6) / 1.2)
use("music")
add(rev_swell(50, 2.2), 139.9, 0.5)
add(riser(1.4, 200, 3000), 140.7, 0.22)
add(boom(3.0), 142.0, 0.95)                                    # the sub impact
add(sub(36.71, 1.2), 142.0, 0.5)

# ======================================================================== ACT 8 — POWER (143-165)
use("sfx")
add(whoosh(0.9, True), 142.55, 0.4)
add(crash(3.0), 143.0, 0.16)
for at in (147.2, 151.6, 155.9):                                # UI layers settle into depth
    add(whoosh(0.5, False), at, 0.12, 0.4)
use("music")
add(kick(big=True), 143.0, 0.9)
add(brass([53, 60, 65], 2.4, 2200), 143.0, 0.35)
chords_over(143.0, 158.6, FINALE, 2400, 0.9)
for k, x in enumerate(beats(143.0, 158.5, BEAT)):
    ch = FINALE[int((x - 143.0) / BAR) % 4]
    add(kick(), x, 0.6); add(hat(), x + BEAT / 2, 0.1, 0.35)
    if k % 2 == 1: add(clap(), x, 0.28)
    add(bass_note(hz(ch[0] - 24), 0.5), x, 0.32)
    add(piano(ch[k % len(ch)] + 12, 1.6, 0.5), x, 0.32, 0.3 if k % 2 else -0.3)
add(riser(1.6, 400, 6000), 157.0, 0.18)
chords_over(158.6, 162.6, [Bbmaj7], 1600, 0.6)                  # "This is POWER." — air under the line
# ---- SONIC LOGO (original): D5 - A5 - D6 rising on felt piano + sub + red spark + shimmer tail, 162.4
use("sfx")
for k, n in enumerate((74, 81, 86)):
    add(piano(n, 3.6, 0.75), 162.4 + k * 0.16, 0.7, -0.2 + 0.2 * k); add(piano(n - 12, 3.6, 0.5), 162.4 + k * 0.16, 0.45)
add(kick(big=True), 162.4, 0.6); add(sub(36.71 * 2, 2.4), 162.4, 0.35)
add(blip(1760, 0.12), 162.72, 0.25); add(shimmer(3.0, 1174.7), 162.75, 0.3)
add(string_pad([62, 69, 74, 81], 4.0, 2000, 0.6), 162.4, 1.0)

# ======================================================================== VO bus + ducking
use("vo")
lines = json.load(open(os.path.join(VODIR, "lines", "durations.json")))
act = np.zeros(N)
ir_t = t_(0.45); ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.11); ir[: int(0.012 * SR)] = 0; ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
for lid, st in VO_STARTS.items():
    src = os.path.join(VODIR, "processed", f"vo_{lid}.flac")
    if not os.path.exists(src): src = src[:-5] + ".wav"
    tmpw = os.path.join(TMP, f"vo_{lid}.wav"); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-c:a", "pcm_s24le", tmpw], check=True)
    x, sr = read_wav(tmpw)
    wet = np.convolve(x, ir)[: len(x) + int(0.4 * SR)]
    dry = np.concatenate([x, np.zeros(len(wet) - len(x))])
    add(dry * 0.92 + wet * 0.10, st, 1.0, 0.0)
    a, b = int(st * SR), min(N, int((st + len(x) / SR) * SR)); act[a:b] = 1
# smooth the duck envelope: 150 ms attack ahead of the line, 450 ms release
k = int(0.03 * SR); env = np.convolve(act, np.ones(k) / k, mode="same")
from scipy.ndimage import maximum_filter1d, uniform_filter1d
env = maximum_filter1d(env, size=int(0.30 * SR)); env = uniform_filter1d(env, size=int(0.35 * SR))
duck_m = 10 ** (-9.0 * env / 20); duck_s = 10 ** (-4.0 * env / 20)

# ======================================================================== mix
def gate_all(a, b, fade=0.03):
    for nm in ("music", "sfx"):
        for ch in BUS[nm]:
            g0, g1 = int(a * SR), int(b * SR); f = np.linspace(1, 0, int(fade * SR))
            ch[g0 - len(f):g0] *= f; ch[g0:g1] = 0
            fi = np.linspace(0, 1, int(0.02 * SR)); ch[g1:g1 + len(fi)] *= fi
gate_all(19.30, 20.80)          # drop-out 1
gate_all(129.85, 132.00)        # drop-out 2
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
    dst = os.path.join(VODIR, "final", "vo-stem.flac") if nm == "vo" else os.path.join(OUTD, "stems", f"{nm}.flac")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", dst], check=True); os.remove(p)
# two-pass loudnorm to -14 LUFS / -1.0 dBTP (linear), then a true-peak limiter safety
def measure(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "loudnorm=I=-14:TP=-1.2:LRA=14:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    return json.loads(r[r.rfind("{"):r.rfind("}") + 1])
m = measure(raw)
out = os.path.join(TMP, "power-film-mix.wav")
af = (f"loudnorm=I=-14:TP=-2.0:LRA=14:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,alimiter=limit=0.79:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
os.remove(raw)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, "power-film-mix.flac")], check=True)          # master (lossless)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "aac", "-b:a", "256k", os.path.join(OUTD, "power-film-mix.m4a")], check=True)  # for the composition / Studio
print("final:", measure(out)["input_i"], "LUFS", measure(out)["input_tp"], "dBTP ->", out)
