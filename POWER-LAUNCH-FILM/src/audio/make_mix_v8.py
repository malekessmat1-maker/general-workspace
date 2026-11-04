#!/usr/bin/env python3
"""POWER v8 mix: ElevenLabs "Ezra" v8 VO + an ORIGINAL synthesised cinematic score that builds with the eras + picture-locked SFX
(projector clatter, the Lumière train rush, gunshots, splices, film runout, the hard silence before "They won with the edit", hits).
  python3 src/audio/make_mix_v8.py -> assets/music/power-film-mix-v8.flac, assets/music/stems-v8/, production/audio/CUE-SHEET-v8.csv
Score (D minor): drone + sparse piano for the silent era -> strings pad + 70 BPM pulse -> chapter brass swells -> the pulse
accelerates with the eras (90 -> 120 -> per-cut hits) -> silence -> full modern pulse under POWER -> end swell.
Ducking -13 dB under the VO; master: loudnorm -14 LUFS, 15.5 kHz LP + limiter so the AAC stays <= -1 dBTP."""
import os, sys, json, wave, subprocess, csv
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
V84 = os.environ.get("PV") == "v84"; V83 = os.environ.get("PV") in ("v83", "v84"); V82 = os.environ.get("PV") in ("v82", "v83", "v84"); SUF = "v84" if V84 else ("v83" if V83 else ("v82" if V82 else "v8")); RT = "V8.4" if V84 else ("V8.3" if V83 else "V8.2")
PLAN = json.load(open(os.path.join(ROOT, "src/v8/plan84.json" if V84 else "src/v8/plan83.json" if V83 else "src/v8/plan82.json" if V82 else "src/v8/plan.json")))
WORDS = json.load(open(os.path.join(ROOT, "src/v8/words.json")))
os.environ["POWER_DUR"] = str(PLAN["dur"] + 0.6)
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from instruments import *  # noqa
from scipy.signal import butter, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d
DUR = PLAN["dur"]; NN = int(DUR * SR); TMP = "/dev/shm/power-audio8"; os.makedirs(TMP, exist_ok=True)
OUTD = os.path.join(ROOT, "assets/music"); os.makedirs(OUTD + f"/stems-{SUF}", exist_ok=True)
def W(word, n=1):
    k = 0
    for w in WORDS:
        if w["w"].strip(".,").lower() == word.strip(".,").lower():
            k += 1
            if k == n: return w["t0"]
def sos(kind, fc, order=4): return butter(order, fc, btype=kind, fs=SR, output="sos")
def decode(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
def put(buf, sig, at, g=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= len(buf) or i + len(sig) <= 0: return
    if i < 0: sig = sig[-i:]; i = 0
    sig = sig[: len(buf) - i]
    buf[i:i + len(sig), 0] += sig * g * np.sqrt(0.5 * (1 - pan)); buf[i:i + len(sig), 1] += sig * g * np.sqrt(0.5 * (1 + pan))
def mx(*s):
    n = max(len(x) for x in s); o = np.zeros(n)
    for x in s: o[:len(x)] += x
    return o
V = np.zeros((NN, 2)); put(V, decode(os.path.join(ROOT, PLAN["vo"])), PLAN["vo_offset"])
M = np.zeros((NN, 2)); S = np.zeros((NN, 2))
# ---------------- score ----------------
Dm = [38, 45, 50, 53, 57]; Bb = [34, 46, 50, 53, 58]; F_ = [41, 48, 53, 57, 60]; C_ = [36, 48, 52, 55, 60]; Am = [33, 45, 52, 57, 60]
PROG = [Dm, Bb, F_, C_]
def drone8(d, f=36.71):
    t = t_(d); y = sum(np.sin(2 * np.pi * f * h * t + h) / h for h in (1, 2, 3, 4)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t))
    return lp(y, 600) * np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.0) * 0.5
put(M, drone8(W("every") + 0.5), 0, 0.5)                                     # silent era: drone
for k, (t, n) in enumerate([(0.0, 62), (2.6, 69), (5.0, 65), (7.4, 62), (9.9, 57), (12.3, 62), (14.6, 65), (16.9, 69)]):
    put(M, piano(n, 2.6, 0.7), t, 0.22, pan=(-0.3 if k % 2 else 0.3))
def pulse(a, b, bpm, g=0.3, big=False, hat_=False):
    t = a; bt = 60 / bpm
    while t < b:
        put(M, kick(big), t, g);
        if hat_: put(M, hat(), t + bt / 2, g * 0.25, 0.2)
        t += bt
def pads(a, b, bright=900, g=0.2, bar=2.4):
    t = a; k = 0
    while t < b:
        d = min(bar, b - t) + 0.4; put(M, pad_chord([hz(x) for x in PROG[k % 4]], d, bright=bright, att=0.4), t, g); t += bar; k += 1
pads(W("every"), W("first"), 800, 0.18); pulse(W("every"), W("first"), 70, 0.22)
pads(W("first"), W("last"), 1100, 0.2, 2.0); pulse(W("first"), W("second"), 90, 0.28); pulse(W("second"), W("last"), 100, 0.3)
for t in (W("first"), W("second"), W("last")): put(M, brass([50, 57, 62], 2.2, 2000), t, 0.22)
storm = W("storm") - 0.62
for k in range(9): put(M, kick(True), storm + k * (0.33 * 0.86 ** k), 0.35)   # Odessa: the storm hits accelerate
pads(W("last"), W("every", 2), 1600, 0.2, 2.0); pulse(W("last"), W("every", 2), 110, 0.3, hat_=True)
pads(W("every", 2), W("powerful"), 2400, 0.22, 1.6)
for x in PLAN["shots"]:                                                        # the cut gets faster: a hit on every cut
    if W("every", 2) <= x["t0"] < W("powerful"): put(M, kick(True), x["t0"], 0.32)
put(M, drone8(W("they") - W("notice") - 0.3, 34.65), W("notice"), 0.6)       # tension
for t in (W("notice") + 0.6, W("notice") + 1.4): put(M, heartbeat(), t, 0.4)
pads(W("that's"), DUR, 2800, 0.24, 1.7); pulse(W("that's"), W("link"), 120, 0.34, big=True, hat_=True)
for t in (W("editing."), W("motion."), W("growth.")): put(M, brass([50, 57, 62, 69], 1.0, 3200), t, 0.24)
put(M, pad_chord([hz(x) for x in (50, 57, 62, 65, 69, 74)], 3.2, bright=2600, att=0.2), W("link"), 0.34)
if V83:   # v8.3: the second half builds harder: 16th hats, an 8th-note bass ostinato, kicks every beat, up to the drop-out before "They won"
    for (a_, b_, bpm, g_) in ((W("second"), W("last"), 110, 0.26), (W("last"), W("every", 2), 120, 0.30), (W("every", 2), W("powerful"), 132, 0.34)):
        bt = 60 / bpm; t_x = a_; k_ = 0
        while t_x < b_:
            put(M, kick(), t_x, g_); put(M, hat(), t_x + bt / 4, g_ * 0.22, 0.3); put(M, hat(), t_x + bt * 3 / 4, g_ * 0.22, -0.3)
            if k_ % 2: put(M, clap(), t_x, g_ * 0.5)
            put(M, np.tanh(2 * bass_note(hz([38, 38, 41, 36][(k_ // 4) % 4]), bt * 0.9)), t_x, g_ * 0.5); t_x += bt; k_ += 1
    put(M, riser(1.2, 300, 8000), W("notice") - 1.2 + 0.3 if False else W("powerful") - 1.2, 0.35)
M = sosfiltfilt(sos("high", 30), M, axis=0)
# ---------------- SFX ----------------
def clatter(d, rate=18.0, g=0.5):                                             # projector: shutter clicks + motor hum
    t = t_(d); y = np.zeros(len(t)); per = int(SR / rate); rr = np.random.default_rng(3)
    for i in range(0, len(t) - 300, per): y[i:i + 300] += hp(rr.standard_normal(300), 2500) * np.exp(-np.arange(300) / 50) * (0.6 + 0.4 * rr.random())
    return (y * 0.6 + np.sin(2 * np.pi * 120 * t) * 0.05 + lp(rr.standard_normal(len(t)), 900) * 0.06) * g
def splice():
    d = 0.25; t = t_(d); return mx(hp(noise(0.03), 2000) * np.exp(-t_(0.03) / 0.003) * 1.6, np.sin(2 * np.pi * (110 + 80 * np.exp(-t / 0.01)) * t) * np.exp(-t / 0.05) * 0.8,
                                     bp_sweep(noise(d), 3000, 1500, q=1.2, blocks=6) * np.exp(-t / 0.04) * 0.6)
def gunshot():
    d = 1.4; t = t_(d); crack = hp(noise(d), 1200) * np.exp(-t / 0.012) * 2.2
    body = np.sin(2 * np.pi * (60 + 140 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.18) * 1.2
    return np.tanh(mx(crack, body, lp(noise(d), 500) * np.exp(-t / 0.5) * 0.4) * 1.4)
def train_rush(d):
    t = t_(d); y = bp_sweep(noise(d), 200, 2200, q=0.8, blocks=40) * (t / d) ** 1.6 * 1.6
    return mx(y, lp(noise(d), 180) * (t / d) ** 2 * 1.2, clatter(d, 9.0, 0.6) * (t / d))
def runout(d):
    t = t_(d); rate = 30; y = np.zeros(len(t)); rr = np.random.default_rng(9); per = int(SR / rate)
    for i in range(0, len(t) - 400, per): y[i:i + 400] += hp(rr.standard_normal(400), 1500) * np.exp(-np.arange(400) / 80) * (1 - i / len(t))
    return y
def impact():
    d = 1.6; t = t_(d); return mx(np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(42 + 90 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.45)) * 0.9, crash(d) * 0.3, hp(noise(d), 800) * np.exp(-t / 0.03) * 0.7)
def burn(): d = 0.7; t = t_(d); return mx(whoosh(0.6, True) * 0.7, hp(noise(d), 4000) * (np.random.default_rng(4).random(len(t)) > 0.97) * np.exp(-t / 0.3) * 2.0)
def freeze(): d = 0.9; t = t_(d); return mx(np.sin(2 * np.pi * np.cumsum(900 * np.exp(-t / 0.2) + 80) / SR) * np.exp(-t / 0.4) * 0.4, hp(noise(d), 5000) * np.exp(-t / 0.05) * 0.4)
def power_on(): d = 1.1; t = t_(d); return mx(np.sin(2 * np.pi * np.cumsum(40 + 260 * (t / d) ** 1.5) / SR) * np.minimum(1, t / 0.3) * 0.5, splice() * 0.8)
def sonic():
    o = np.zeros(int(2.4 * SR)); k_ = kick(big=True); o[:len(k_)] += k_ * 0.8; s_ = sub(73.42, 2.2); o[:len(s_)] += s_ * 0.6
    p1 = ping(1760); o[int(0.02 * SR):int(0.02 * SR) + len(p1)] += p1 * 0.8; return o
SYN = dict(splice=lambda e: splice(), flash=lambda e: mx(shimmer(0.4, 2637.0) * 0.4, hp(noise(0.2), 6000) * np.exp(-t_(0.2) / 0.03) * 0.3), burn=lambda e: burn(),
           whoosh=lambda e: whoosh(0.45, True), projector_start=lambda e: clatter(2.0, 18, 0.9) * np.minimum(1, t_(2.0) / 0.3), train_rush=lambda e: train_rush(e.get("d", 4)),
           gunshot=lambda e: gunshot(), freeze=lambda e: freeze(), hit=lambda e: mx(impact(), kick(big=True) * 0.6), sub=lambda e: sub(55.0, 0.9) * 0.8,
           boom=lambda e: mx(impact(), boom(2.0) * 0.6), runout=lambda e: runout(e.get("d", 0.3)), power_on=lambda e: power_on(), sonic=lambda e: sonic(),
           riser=lambda e: riser(e.get("d", 1.5), 250, 7000), tick=lambda e: tick_())
def tick_(): d = 0.06; t = t_(d); return np.sin(2 * np.pi * 2100 * t) * np.exp(-t / 0.01) * 0.5 + hp(noise(d), 4000) * np.exp(-t / 0.004) * 0.6
rows = []
for e in PLAN["sfx"]:
    put(S, SYN[e["kind"]](e), e["t"], e["g"] * 0.5, ((hash(e["kind"]) % 7) - 3) * 0.05); rows.append(["SFX", e["kind"], f"{e['t']:.3f}", f"{e.get('d', '')}", f"gain {e['g']}"])
if V82:                                                                        # v8.2: ONLY the client's SFX pack (stem rendered by its engine)
    S[:] = 0; rows = []
    pk = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(ROOT, f"production/reports/{RT}-SFX-STEM.flac"), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    pk = np.frombuffer(pk, np.float32).reshape(-1, 2).astype(np.float64); S[:min(NN, len(pk))] = pk[:NN] * 2.8   # 2.8 = the pack's own stem gains restored to mix level (its gains are relative presets)
    for p_ in json.load(open(os.path.join(ROOT, f"production/reports/{RT}-SFX-PLAN.json")))["sfx_placements"]: rows.append(["SFX-PACK", p_["asset_id"], f"{p_['start_ms'] / 1000:.3f}", f"{p_['duration_ms'] / 1000:.3f}", f"gain {p_['gain_db']} ({p_['category']})"])
for a, b in ([] if V82 else PLAN["weave"]):                                     # the projector runs under the film eras
    put(S, clatter(b - a, 18, 0.16) * np.minimum(1, t_(b - a) / 0.2) * np.minimum(1, (b - a - t_(b - a)) / 0.3), a, 1.0)
# ---------------- ducking, the hard silence, sum ----------------
env = maximum_filter1d(np.abs(V[:, 0]), int(0.03 * SR)); env = uniform_filter1d(env, int(0.05 * SR)); act = (env > 10 ** (-38 / 20)).astype(float)
att, rel = int(0.025 * SR), int(0.38 * SR); sm = np.zeros_like(act); g = 0.0
for i in range(0, len(act), 64):
    tgt = act[i]; g += (tgt - g) * (64 / att if tgt > g else 64 / rel); g = min(1, max(0, g)); sm[i:i + 64] = g
duck = 10 ** ((-13 * sm) / 20); tt = np.arange(NN) / SR; duck *= np.where(tt >= W("link"), 10 ** (4 / 20), 1.0); M *= duck[:, None]
if V82: S *= (10 ** ((-4 * sm) / 20))[:, None]                                  # SFX never mask the VO: -4 dB more under speech
s0, s1 = PLAN["silence"]; i0, i1 = int(s0 * SR), int(s1 * SR); fade = int(0.03 * SR)
for B in ((M,) if V82 else (M, S)):
    B[i0 - fade:i0] *= np.linspace(1, 0, fade)[:, None]; B[i0:i1] = 0
put(S, runout(s1 - s0) * 0.0, s0)   # (runout already placed by the cue; the silence wins)
mix = V * 1.0 + M * 0.62 + S * 0.32
k = int(0.8 * SR); mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
def write24(path, arr):
    arr = np.clip(arr, -1, 1); x = (arr * (2 ** 23 - 1)).astype(np.int32); bb = np.zeros((x.size, 3), np.uint8); f = x.reshape(-1)
    bb[:, 0] = f & 255; bb[:, 1] = (f >> 8) & 255; bb[:, 2] = (f >> 16) & 255
    w = wave.open(path, "wb"); w.setnchannels(arr.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(bb.tobytes()); w.close()
gn = 0.5 / np.abs(mix).max(); raw = os.path.join(TMP, "mix-raw.wav"); write24(raw, mix * gn)
for nm, arr in {"music": M * 0.62, "sfx": S * 0.32, "vo": V}.items():
    p = os.path.join(TMP, f"{nm}.wav"); write24(p, arr * gn); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", os.path.join(OUTD, f"stems-{SUF}", f"{nm}.flac")], check=True); os.remove(p)
def measure(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    return json.loads(r[r.rindex("{"):])
m = measure(raw); out = os.path.join(TMP, "mix-master.wav")
af = (f"loudnorm=I=-13.55:TP=-2.0:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,alimiter=limit=0.79:attack=1:release=40:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, f"power-film-mix-{SUF}.flac")], check=True)
with open(os.path.join(ROOT, f"production/audio/CUE-SHEET-{SUF}.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["type", "kind", "time_s", "dur_s", "notes"]); w.writerow(["VO", "ElevenLabs Ezra v8 master", "0.000", "71.549", PLAN["vo"]])
    w.writerow(["MUSIC", "original synth score (D minor, builds by era)", "0.000", f"{DUR:.3f}", f"hard silence {s0:.2f}-{s1:.2f}"]); w.writerows(rows)
m2 = measure(out); print("mix", SUF + ":", m["input_i"], "->", m2["input_i"], "LUFS,", m2["input_tp"], "dBTP"); os.remove(raw); os.remove(out)
