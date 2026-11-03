#!/usr/bin/env python3
"""POWER v2 ("FLASHBACK") — original score, sound design, sonic logo and final mix (numpy synthesis + ffmpeg). No samples.
  POWER_DUR=155 python3 src/audio/make_score_v2.py  -> assets/music/power-film-mix-v2.flac (+ .m4a), stems-v2/*, chatterbox/final/vo-stem-v2.flac
Cues come from src/v2/plan.json (VO placements, every flash -> shutter click / heartbeat / thwack, power-on events).
Arc: mysterious (archive) -> a single low piano note under burst 1 -> pulse that builds through the bursts (heartbeat rising in Act 4)
     -> brief lift on the held award -> dark minimal, things dissolve -> SILENCE -> heartbeat, a hand on the switch -> CLUNK x4 + hum
     -> surge and confident finale -> sonic logo = breaker clunk + rising chord. Full drop-outs: 19.30-20.80 and 121.40-123.00."""
import os, sys, json, wave, subprocess
os.environ.setdefault("POWER_DUR", "155.0")
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from instruments import *  # noqa
TMP = "/dev/shm/power-audio"; os.makedirs(TMP, exist_ok=True)
OUTD = os.path.join(ROOT, "assets", "music"); os.makedirs(OUTD + "/stems-v2", exist_ok=True)
VODIR = os.path.join(ROOT, "production", "voiceover", "chatterbox")
BEAT = 60 / 84; BAR = 4 * BEAT
PLAN = json.load(open(os.path.join(ROOT, "src/v2/plan.json")))
VO_STARTS = {k: v[0] for k, v in PLAN["vo"].items()}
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

FL = PLAN["flashes"]; PW = PLAN["power"]
# ===================================================== ACT 2-4: the flashback bursts over the night court
use("sfx")
add(wind(100.0, 0.55), 20.6, 1.0); add(room(100.0, 0.6), 20.6, 1.0)          # the empty court at night: air, distant city
add(crickets(40.0), 22.0, 0.55)
for f in FL:
    if f["snd"] == "shutter": add(shutter(), f["t"], 0.55, 0.15 if FL.index(f) % 2 else -0.15)
    elif f["snd"] == "heart": add(heartbeat(), f["t"] - 0.02, 0.6); add(shutter(), f["t"], 0.25)
    elif f["snd"] == "thwack": add(racket_hit(), f["t"], 0.95, 0.1); add(boom(1.8), f["t"], 0.3)
    if f["frames"] >= 8: add(burn(0.3), f["t"] + f["frames"] / 24 - 0.06, 0.25)
add(thock(0.3, 120), PLAN["thwack"] - 0.42, 0.3); add(thock(0.3, 130), PLAN["thwack"] - 0.85, 0.22)
b0, b1 = PLAN["ball"]; add(thock(0.25, 140), b0, 0.3, -0.4); add(roll(b1 - b0), b0 + 0.15, 0.55, -0.2)
use("music")
add(piano(38, 8.0, 0.55), 21.0, 0.7); add(piano(50, 7.0, 0.35), 21.02, 0.4)       # a single low piano note under burst 1
add(drone(20.0, base=36.71), 21.0, 0.7)
for k, (at, n) in enumerate(((27.0, 62), (31.4, 65), (35.6, 69), (39.4, 60))): add(piano(n, 3.0, 0.38), at, 0.45, 0.2)
chords_over(22.0, 42.0, [[50, 57, 62], [46, 53, 58], [41, 48, 53], [48, 55, 60]], 600, 0.55)
for k, x in enumerate(beats(43.0, 64.5, BEAT / 2)):                                # a pulse that builds through burst 2
    add(pluck([50, 57, 62, 57][k % 4], 0.4, 0.42 + 0.25 * min(1, (x - 43) / 20)), x, 0.3 + 0.15 * min(1, (x - 43) / 20), 0.3 if k % 2 else -0.3)
chords_over(43.0, 65.0, [[62, 65, 69], [58, 62, 65], [53, 57, 60], [60, 64, 67]], 900, 0.55)
add(boom(2.0), PLAN["thwack"], 0.3)
for x in beats(66.0, 84.8, BEAT):                                                    # Act 4: heartbeat-tempo kick, rising
    add(kick(), x, 0.42 + 0.25 * (x - 66) / 19); add(hat(), x + BEAT / 2, 0.07, 0.35)
for k, x in enumerate(beats(66.0, 84.8, BEAT / 2)): add(bass_note(hz([38, 38, 45, 38, 41, 38, 45, 43][k % 8]), 0.3), x, 0.26)
chords_over(66.0, 85.0, [[62, 65, 69], [55, 58, 62], [58, 62, 65], [60, 64, 67]], 1000, 0.5)
add(riser(2.0, 300, 4000), 83.0, 0.2)
# ===================================================== ACT 5: the held award (a brief lift), then darker
use("sfx"); add(room(13.0, 0.6), 85.0, 1.0)
use("music")
chords_over(85.6, 93.5, [[58, 62, 65, 69], [53, 57, 60, 67], [60, 64, 67, 74]], 2200, 0.8, bar=2.7)
for at, n in ((86.4, 77), (88.0, 81), (89.6, 79), (91.2, 84)): add(piano(n, 3.0, 0.5), at, 0.5, 0.25); add(piano(n - 12, 3.0, 0.32), at, 0.32, -0.25)
add(shimmer(2.0, 1396.9), 86.4, 0.18)
add(drone(5.0, base=36.71), 93.4, 0.9)
for at, n in ((94.6, 62), (95.6, 61), (96.6, 58)): add(piano(n, 3.0, 0.45), at, 0.5); add(piano(n - 24, 3.0, 0.32), at, 0.36)
# ===================================================== ACT 6: unfinished things dissolve into the mist; the pool of light dies
use("sfx")
for u in PLAN["unfinished"]: add(shutter(), u["t"], 0.3); add(whoosh(1.2, False), u["out"] - 1.0, 0.16)
add(whoosh(2.6, False), PLAN["unfinished"][-1]["out"], 0.24); add(shimmer(2.4, 659.3), PLAN["unfinished"][-1]["out"] + 0.4, 0.12)
use("music")
add(drone(23.0, base=36.71), 98.4, 0.75); add(sub(36.71, 22.6), 98.8, 0.16)
for at, n in ((98.8, 62), (102.2, 65), (105.6, 60), (108.8, 58), (111.6, 57), (116.0, 62), (118.3, 53)): add(piano(n, 4.0, 0.36), at, 0.46, 0.2); add(piano(n - 12, 4.0, 0.26), at + 0.02, 0.3, -0.2)
add(string_pad([50, 53, 57], 9.0, 500, 0.6), 112.0, 1.0)
# ---- DROP-OUT 2: 121.40 - 123.00
# ===================================================== ACT 7: black, heartbeat, a hand finds the switch
use("sfx")
add(room(9.0, 0.3), 123.0, 1.0)
for at in (124.4, 125.7, 127.0, 128.2, 129.3, 130.2, 131.0): add(heartbeat(), at, 0.55 + 0.05 * (at - 123.6) / 1.2)
add(mouse_click(), PW["switch"], 0.5); add(deck_clunk(), PW["switch"] + 0.08, 0.25)      # fingers on the switch lever
use("music"); add(rev_swell(50, 2.0), PW["banks"][0] - 2.05, 0.45); add(riser(1.2, 200, 2500), PW["banks"][0] - 1.25, 0.18)
# ===================================================== ACT 8: CLUNK x4, hum, surge, finale, sonic logo
use("sfx")
for i, b in enumerate(PW["banks"]):
    add(breaker(), b, 0.95 - 0.08 * i, (-0.3, 0.3, -0.15, 0.15)[i]); add(hum(PW["logo"] - b + 0.5, 100.0 + i * 0.7), b + 0.02, 0.5)
    add(boom(2.0), b, 0.35 + 0.1 * (i == 3))
add(whoosh(1.4, True), PW["logo"] - 1.2, 0.4); add(crash(2.5), PW["logo"], 0.18)
use("music")
add(kick(big=True), PW["banks"][3], 0.9); add(brass([53, 60, 65], 2.4, 2200), PW["banks"][3], 0.32)
FIN = [[53, 57, 60], [60, 64, 67], [62, 65, 69], [58, 62, 65]]
chords_over(PW["banks"][3], PW["endcard"] - 0.5, FIN, 2400, 0.85)
for k, x in enumerate(beats(PW["banks"][3], PW["endcard"] - 0.6, BEAT)):
    ch = FIN[int((x - PW["banks"][3]) / BAR) % 4]
    add(kick(), x, 0.55); add(hat(), x + BEAT / 2, 0.09, 0.35)
    if k % 2 == 1: add(clap(), x, 0.25)
    add(bass_note(hz(ch[0] - 24), 0.5), x, 0.3); add(piano(ch[k % 3] + 12, 1.6, 0.45), x, 0.28, 0.3 if k % 2 else -0.3)
chords_over(PW["endcard"] - 0.5, PW["sonic"] + 0.2, [[58, 62, 65, 69]], 1500, 0.55)
# ---- SONIC LOGO (original): breaker CLUNK + rising chord D-A-D'-F#' (D major lift), 
use("sfx")
add(breaker(), PW["sonic"], 0.9)
for k, n in enumerate((62, 69, 74, 78)):
    add(piano(n, 3.4, 0.7), PW["sonic"] + 0.12 + k * 0.14, 0.62, -0.2 + 0.13 * k); add(piano(n - 12, 3.4, 0.45), PW["sonic"] + 0.12 + k * 0.14, 0.4)
add(string_pad([62, 66, 69, 74], 3.4, 2000, 0.65), PW["sonic"] + 0.1, 1.0); add(sub(73.42, 2.4), PW["sonic"], 0.32)
add(shimmer(2.6, 1174.7), PW["sonic"] + 0.6, 0.25)

# ===================================================== VO bus + ducking (Chatterbox narrator)
use("vo")
act = np.zeros(N)
ir_t = t_(0.4); ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.08); ir[: int(0.010 * SR)] = 0; ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
for lid, st in VO_STARTS.items():
    src = os.path.join(VODIR, "processed", f"vo_{lid}.flac"); tmpw = os.path.join(TMP, f"v2_{lid}.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ar", "48000", "-ac", "1", "-c:a", "pcm_s24le", tmpw], check=True)
    x, sr = read_wav(tmpw)
    wet = np.convolve(x, ir)[: len(x) + int(0.35 * SR)]; dry = np.concatenate([x, np.zeros(len(wet) - len(x))])
    add(dry * 0.94 + wet * 0.07, st, 1.0, 0.0)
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
gate_all(19.30, 20.80)          # drop-out 1
gate_all(121.40, 123.00)        # drop-out 2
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
    dst = os.path.join(VODIR, "final", "vo-stem-v2.flac") if nm == "vo" else os.path.join(OUTD, "stems-v2", f"{nm}.flac")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", dst], check=True); os.remove(p)
# two-pass loudnorm to -14 LUFS / -1.0 dBTP (linear), then a true-peak limiter safety
def measure(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "loudnorm=I=-14:TP=-1.2:LRA=14:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    return json.loads(r[r.rfind("{"):r.rfind("}") + 1])
m = measure(raw)
out = os.path.join(TMP, "power-film-mix-v2.wav")
af = (f"loudnorm=I=-14:TP=-2.0:LRA=14:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,alimiter=limit=0.79:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
os.remove(raw)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, "power-film-mix-v2.flac")], check=True)          # master (lossless)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "aac", "-b:a", "256k", os.path.join(OUTD, "power-film-mix-v2.m4a")], check=True)  # for the composition / Studio
print("final:", measure(out)["input_i"], "LUFS", measure(out)["input_tp"], "dBTP ->", out)
