#!/usr/bin/env python3
"""POWER v7 mix: ElevenLabs "Ezra" VO (the spine) + an ORIGINAL synthesised dark half-time bed (numpy, src/audio/instruments.py;
no third-party music) + picture-locked SFX from src/v7/plan.json.
  python3 src/audio/make_mix_v7.py -> assets/music/power-film-mix-v7.flac, assets/music/stems-v7/{music,sfx,vo}.flac, production/audio/CUE-SHEET-v7.csv
Bed: 140 BPM half-time, A minor (Am - F - Dm - E), dark pad + 808 sub + soft trap hats + a sparse bell motif; drops out for the twist,
riser into "edit", full on "POWER", swells under the end card. Ducking: -13 dB under the VO (25 ms attack / 380 ms release), swells in gaps.
Master: two-pass loudnorm to -14 LUFS, true-peak limiter so the AAC in the MP4 stays <= -1 dBTP."""
import os, sys, json, wave, subprocess, csv
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SUF = os.environ.get("PV", "v7") if os.environ.get("PV") in ("v71", "v72") else "v7"
PLAN = json.load(open(os.path.join(ROOT, {"v72": "src/v7/plan72.json", "v71": "src/v7/plan71.json"}.get(SUF, "src/v7/plan.json"))))
os.environ["POWER_DUR"] = str(PLAN["dur"] + 0.6)
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from instruments import *  # noqa
from scipy.signal import butter, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d
TMP = "/dev/shm/power-audio7"; os.makedirs(TMP, exist_ok=True)
OUTD = os.path.join(ROOT, "assets", "music"); os.makedirs(OUTD + f"/stems-{SUF}", exist_ok=True)
DUR = PLAN["dur"]; NN = int(DUR * SR)
def sos(kind, fc, order=4): return butter(order, fc, btype=kind, fs=SR, output="sos")
def decode(p, ch=1):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
def put(buf, sig, at, g=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= len(buf) or i + len(sig) <= 0: return
    if i < 0: sig = sig[-i:]; i = 0
    sig = sig[: len(buf) - i]
    buf[i:i + len(sig), 0] += sig * g * np.sqrt(0.5 * (1 - pan)); buf[i:i + len(sig), 1] += sig * g * np.sqrt(0.5 * (1 + pan))
def mx(*sigs):
    n = max(len(x) for x in sigs); o = np.zeros(n)
    for x in sigs: o[:len(x)] += x
    return o

# ============================================================ VO
vo = decode(os.path.join(ROOT, PLAN["vo"]))[:, 0]
V = np.zeros((NN, 2)); put(V, vo, PLAN["vo_offset"], 1.0)

# ============================================================ MUSIC (original)
M = np.zeros((NN, 2)); BPM = 140.0; b = 60 / BPM; BAR = 4 * b
CH = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [38, 45, 50, 53, 57], [40, 47, 52, 56, 59]]   # Am F Dm E (midi)
ROOT_N = [33, 29, 26, 28]
def sect(t):
    if t < 4.0: return "intro"
    if 63.6 <= t < 67.24: return "twist"
    if t >= 75.8: return "end"
    if t >= 71.68: return "power"
    return "body"
nbars = int(DUR / BAR) + 1
for k in range(nbars):
    t0 = k * BAR; c = k % 4; s = sect(t0 + 0.01)
    if t0 >= DUR: break
    # pad (dark, low-passed)
    pd = pad_chord([hz(n) for n in CH[c]], BAR + 0.3, bright=650 if s != "power" else 1400, att=0.3)
    put(M, pd, t0, 0.20 if s != "twist" else 0.26)
    if s in ("twist",):
        continue
    # 808 sub on 1 and the 'and' of 3
    for off, ln in ((0, 1.6 * b), (2.5 * b, 1.3 * b)):
        tt_ = t_(ln); f8 = hz(ROOT_N[c]) * (1 + 1.5 * np.exp(-tt_ / 0.03))
        sb = np.sin(2 * np.pi * np.cumsum(f8) / SR) * np.minimum(1, tt_ / 0.003) * np.exp(-tt_ / 0.55) * np.minimum(1, (ln - tt_) / 0.05)
        put(M, np.tanh(1.8 * sb), t0 + off, 0.34 if s != "intro" else 0.22)
    if s == "intro" or s == "end":
        continue
    # kick + clap (half-time: clap on beat 3)
    put(M, kick(), t0, 0.42); put(M, kick(), t0 + 2.5 * b, 0.3)
    put(M, clap(), t0 + 2 * b, 0.26)
    # hats: 8ths, 16th roll on the last beat of every 2nd bar
    for j in range(8):
        put(M, hat(), t0 + j * b / 2, 0.10 + 0.04 * (j % 2 == 0), pan=0.25)
    if k % 2:
        for j in range(4): put(M, hat(), t0 + 3 * b + j * b / 4, 0.07, pan=-0.2)
    # bell motif every 4 bars (sparse, dark)
    if k % 4 == 0:
        for j, n in enumerate([69, 72, 76, 74]):
            put(M, ping(hz(n)) * 0.6, t0 + j * b * 0.75, 0.10, pan=(-0.4 if j % 2 else 0.4))
M = sosfiltfilt(sos("high", 28), M, axis=0)
# end swell: sustained chord + sonic tail
put(M, pad_chord([hz(n) for n in (45, 52, 57, 60, 64, 69)], 3.0, bright=1600, att=0.15), 75.8, 0.32)

# ============================================================ SFX (picture-locked, from the plan)
S = np.zeros((NN, 2))
def shutter():
    d = 0.12; t = t_(d); c1 = bp_sweep(noise(d), 4200, 2600, q=1.4, blocks=4) * np.exp(-t / 0.006) * 1.4
    t2 = np.clip(t - 0.035, 0, None); c2 = bp_sweep(noise(d), 3000, 1800, q=1.2, blocks=4) * np.exp(-t2 / 0.008) * (t >= 0.035) * 1.1
    return c1 + c2 + np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.02) * 0.4
def paper():
    d = 0.32; t = t_(d); return bp_sweep(noise(d), 1800, 5200, q=0.9, blocks=12) * np.sin(np.pi * np.minimum(1, t / d)) ** 1.5 * 0.9
def clack():   # heavy toggle switch: click transient + metal body + low thunk
    d = 0.22; t = t_(d); return mx(hp(noise(0.02), 2500) * np.exp(-t_(0.02) / 0.002) * 1.6, np.sin(2 * np.pi * 1850 * t) * np.exp(-t / 0.012) * 0.5,
                                   np.sin(2 * np.pi * (95 + 60 * np.exp(-t / 0.01)) * t) * np.exp(-t / 0.05) * 0.9)
def hum():
    d = 1.4; t = t_(d); return (np.sin(2 * np.pi * 50 * t) + 0.5 * np.sin(2 * np.pi * 100 * t) + 0.2 * np.sin(2 * np.pi * 150 * t)) * np.minimum(1, t / 0.08) * np.exp(-t / 0.7) * 0.35
def marker(d):
    t = t_(d); y = bp_sweep(noise(d), 2400, 3400, q=2.5, blocks=24) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t) ** 2) * 0.35
    return y * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.1)
def slash():
    d = 0.3; t = t_(d); return mx(bp_sweep(noise(d), 7000, 1200, q=1.2, blocks=12) * np.exp(-t / 0.08) * 1.1, np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.06) * 0.6)
def drop():
    d = 0.9; t = t_(d); f = 600 * np.exp(-t / 0.15) + 45; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.4) * 0.6
def snip():
    d = 0.08; t = t_(d); return bp_sweep(noise(d), 6000, 2500, q=1.4, blocks=3) * np.exp(-t / 0.008) * 1.2 + np.sin(2 * np.pi * 160 * t) * np.exp(-t / 0.015) * 0.5
def tick_():
    d = 0.06; t = t_(d); return np.sin(2 * np.pi * 2100 * t) * np.exp(-t / 0.01) * 0.5 + hp(noise(d), 4000) * np.exp(-t / 0.004) * 0.6
def flash_(): return mx(shimmer(0.5, 2637.0) * 0.5, hp(noise(0.25), 6000) * np.exp(-t_(0.25) / 0.04) * 0.4)
def impact():
    d = 1.6; t = t_(d); body = np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(42 + 90 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.45))
    return mx(body * 0.9, crash(d) * 0.4, hp(noise(d), 800) * np.exp(-t / 0.03) * 0.8)
def shatter():
    d = 1.2; t = t_(d); rr = np.random.default_rng(77); cr = hp(rr.standard_normal(len(t)), 3500) * (rr.random(len(t)) > 0.985) * np.exp(-t / 0.3) * 3.0
    return mx(cr, impact()[: len(t)] * 0.4)
def power_on():
    d = 1.1; t = t_(d); f = 40 + 260 * (t / d) ** 1.5
    return mx(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.3) * 0.5, hum()[: len(t)] * 0.8, clack() * 0.8)
def sonic():
    d = 2.4; o = np.zeros(int(d * SR)); k_ = kick(big=True); o[:len(k_)] += k_ * 0.8
    s_ = sub(55.0, 2.2); o[:len(s_)] += s_ * 0.6; p1 = ping(1760); o[int(0.02 * SR):int(0.02 * SR) + len(p1)] += p1 * 0.8
    p2 = ping(2637); o[int(0.12 * SR):int(0.12 * SR) + len(p2)] += p2 * 0.35; return o
SYN = dict(whoosh=lambda e: whoosh(0.45, True), flash=lambda e: flash_(), tick=lambda e: tick_(), paper=lambda e: paper(), shutter=lambda e: shutter(),
           clack=lambda e: clack(), hit_soft=lambda e: mx(kick() * 0.6, hp(noise(0.2), 1500) * np.exp(-t_(0.2) / 0.02) * 0.3), hum=lambda e: hum(),
           key=lambda e: key_click(), marker=lambda e: marker(e.get("d", 2.0)), slash=lambda e: slash(), drop=lambda e: drop(), snip=lambda e: snip(),
           shatter=lambda e: shatter(), snap=lambda e: mx(snip() * 1.2, kick() * 0.4), power_on=lambda e: power_on(), sonic=lambda e: sonic(),
           boom=lambda e: impact(), clock=lambda e: clock_tick(True), riser=lambda e: riser(e.get("d", 1.5), 250, 7000),
           hit=lambda e: mx(impact(), kick(big=True) * 0.6), sub=lambda e: sub(55.0, 0.9) * 0.8)
rows = []
for e in PLAN["sfx"]:
    sig = SYN[e["kind"]](e); pan = ((hash(e["kind"]) % 7) - 3) * 0.06
    put(S, sig, e["t"], e["g"] * 0.5, pan); rows.append(["SFX", e["kind"], f"{e['t']:.3f}", f"{e.get('d', '')}", f"gain {e['g']}"])

# ============================================================ ducking + sum
env = np.abs(V[:, 0]); env = maximum_filter1d(env, int(0.03 * SR)); env = uniform_filter1d(env, int(0.05 * SR))
act = (env > 10 ** (-38 / 20)).astype(float)
att, rel = int(0.025 * SR), int(0.38 * SR)
sm = np.zeros_like(act); g = 0.0
for i in range(0, len(act), 64):       # block-wise attack/release follower
    tgt = act[i]; g += (tgt - g) * (64 / att if tgt > g else 64 / rel); g = min(1, max(0, g)); sm[i:i + 64] = g
duck = 10 ** ((-13 * sm) / 20)
tt = np.arange(NN) / SR
duck *= np.where(tt >= 75.8, 10 ** (4 / 20), 1.0)      # end card swell
M *= duck[:, None]
mix = V * 1.0 + M * 0.6 + S * 0.45
def write24(path, arr):
    arr = np.clip(arr, -1, 1); x = (arr * (2 ** 23 - 1)).astype(np.int32)
    bb = np.zeros((x.size, 3), np.uint8); f = x.reshape(-1)
    bb[:, 0] = f & 255; bb[:, 1] = (f >> 8) & 255; bb[:, 2] = (f >> 16) & 255
    w = wave.open(path, "wb"); w.setnchannels(arr.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(bb.tobytes()); w.close()
# fade the very end
k = int(0.8 * SR); mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
pk = np.abs(mix).max(); gn = 0.5 / pk
raw = os.path.join(TMP, "mix-raw.wav"); write24(raw, mix * gn)
for nm, arr in {"music": M * 0.6, "sfx": S * 0.45, "vo": V}.items():
    p = os.path.join(TMP, f"stem-{nm}.wav"); write24(p, arr * gn)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", os.path.join(OUTD, f"stems-{SUF}", f"{nm}.flac")], check=True); os.remove(p)
def measure(p, extra=""):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    return json.loads(r[r.rindex("{"):])
m = measure(raw); out = os.path.join(TMP, "mix-master.wav")
af = (f"loudnorm=I=-13.55:TP=-2.0:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,alimiter=limit=0.79:attack=1:release=40:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, f"power-film-mix-{SUF}.flac")], check=True)
os.makedirs(os.path.join(ROOT, "production/audio"), exist_ok=True)
with open(os.path.join(ROOT, f"production/audio/CUE-SHEET-{SUF}.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["type", "kind", "time_s", "dur_s", "notes"])
    w.writerow(["VO", "ElevenLabs Ezra v7 master", f"{PLAN['vo_offset']:.3f}", f"{len(vo) / SR:.3f}", PLAN["vo"]])
    w.writerow(["MUSIC", "original synth bed (140 BPM half-time, Am-F-Dm-E)", "0.000", f"{DUR:.3f}", "drops out 63.6-67.24 (twist), full from 71.68, swell 75.8"])
    for r_ in rows: w.writerow(r_)
m2 = measure(out); print("mix", SUF + ":", m["input_i"], "LUFS raw ->", m2["input_i"], "LUFS,", m2["input_tp"], "dBTP")
for p in (raw, out): os.remove(p)
