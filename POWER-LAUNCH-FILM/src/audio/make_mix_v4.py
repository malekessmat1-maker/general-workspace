#!/usr/bin/env python3
"""POWER v4 "ATTENTION" — music edit + sound design + VO + final mix, all driven by src/v4/plan.json (the cue sheet).
  python3 src/audio/make_mix_v4.py  -> assets/music/power-film-mix-v4.flac/.m4a, assets/music/stems-v4/*, production/voiceover/chatterbox-v4/final/*,
                                       production/audio/CUE-SHEET-v4.csv
Music bed: "Drip Too Hard" (Lil Baby & Gunna), client-supplied from Drive "Launch Songs" — PRIVATE FILM ONLY (no sync licence).
The song is re-cut to picture on its own beat grid (74.98 BPM): drops land on film beats 10 / 39 / 92 (8.00 s, 31.21 s, 73.62 s).
SFX are original numpy synthesis (src/audio/instruments.py + below). The VO is the local Chatterbox narrator (generic synthetic voice, not a clone).
Ducking: music -9 dB broadband + an extra -5 dB on the 250 Hz-5 kHz band under VO (keeps the kick/808 weight, clears the voice band); smooth
40 ms attack / 450 ms release. Master: two-pass loudnorm to -14 LUFS, 15 kHz LP before a true-peak limiter (<= -1 dBTP after AAC)."""
import os, sys, json, wave, subprocess, csv
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PVv = os.environ.get("PV", "v4"); V41 = PVv in ("v41", "v5", "v51", "v52", "v6"); SUF = {"v41": "v41", "v5": "v5", "v51": "v51", "v52": "v52", "v6": "v6"}.get(PVv, "v4")   # PV=v41 -> v4.1 (Odom VO); PV=v5 -> v5 (3D cue additions)
PLAN = json.load(open(os.path.join(ROOT, {"v41": "src/v41/plan.json", "v5": "src/v5/plan.json", "v51": "src/v51/plan.json", "v52": "src/v52/plan.json", "v6": "src/v6/plan.json"}.get(PVv, "src/v4/plan.json"))))
os.environ["POWER_DUR"] = str(PLAN["dur"] + 0.5)
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from instruments import *  # noqa
from scipy.signal import butter, sosfilt, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d
TMP = "/dev/shm/power-audio4"; os.makedirs(TMP, exist_ok=True)
OUTD = os.path.join(ROOT, "assets", "music"); os.makedirs(OUTD + f"/stems-{SUF}", exist_ok=True)
VODIR = os.path.join(ROOT, "production", "voiceover", "elevenlabs-odom" if V41 else "chatterbox-v4"); os.makedirs(VODIR + "/final", exist_ok=True)
SONG = os.path.join(ROOT, "_src/drive/launch-songs/Drip Too Hard (Lil Baby & Gunna).mp3")
B = PLAN["beat"]

def decode(p, ch=2):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
song = decode(SONG)
def sos(kind, fc, order=4): return butter(order, fc, btype=kind, fs=SR, output="sos")

# ============================================================ MUSIC: the song re-cut to picture
MUS = np.zeros((N, 2))
def place(seg, f0, fade_in=0.004, fade_out=0.012):
    i = int(round(f0 * SR)); seg = seg[: max(0, N - i)].copy(); n = len(seg)
    a = int(fade_in * SR); b = int(fade_out * SR)
    if a: seg[:a] *= np.linspace(0, 1, a)[:, None]
    if b: seg[-b:] *= np.linspace(1, 0, b)[:, None]
    MUS[i:i + n] += seg
for m in PLAN["music"]:
    f0, f1, s0, fx = m["f0"], m["f1"], m["s0"], m["fx"]; L_ = f1 - f0
    a = int(round(s0 * SR)); seg = song[a:a + int(round(L_ * SR))]
    if fx == "dry": place(seg, f0)
    elif fx == "dry-fadeout":
        seg = seg.copy(); k = int(1.25 * SR); seg[-k:] *= (np.linspace(1, 0, k) ** 1.6)[:, None]; place(seg, f0)
    elif fx == "tapestop":                      # varispeed slow-down to zero over the segment (classic tape stop)
        d = L_; n = int(d * SR); rate = (1 - np.linspace(0, 1, n)) ** 1.3; pos = np.cumsum(rate); pos = pos[pos < len(song) - a - 1]
        y = np.stack([np.interp(pos, np.arange(len(song) - a), song[a:, c]) for c in (0, 1)], 1); y *= np.linspace(1, 0.2, len(y))[:, None]
        place(y, f0, 0.002, 0.03)
    elif fx == "lowpass":                       # far away: LP 700 Hz, -12 dB, slow fades
        y = sosfiltfilt(sos("low", 700), seg, axis=0) * 10 ** (-12 / 20); k = int(0.6 * SR); y[:k] *= np.linspace(0, 1, k)[:, None]; y[-k:] *= np.linspace(1, 0, k)[:, None]
        place(y, f0, 0.0, 0.0)
    elif fx == "groove":                        # comfy: the beat, warm and filtered (LP 1400 Hz, -10 dB), soft fades
        y = sosfiltfilt(sos("low", 1400), seg, axis=0) * 10 ** (-10 / 20); k = int(0.25 * SR); y[:k] *= np.linspace(0, 1, k)[:, None]; y[-k:] *= np.linspace(1, 0, k)[:, None]
        place(y, f0, 0.0, 0.0)
    elif fx == "sweep":                         # opening filter into the drop: LP 250 Hz -> 9 kHz, -12 dB -> -3 dB (block-wise)
        n = len(seg); y = np.zeros_like(seg); bs = 1024
        for s_ in range(0, n, bs):
            u = s_ / n; fc = 250 * (9000 / 250) ** (u ** 1.6); blk = seg[max(0, s_ - 2048):s_ + bs]
            yy = sosfilt(sos("low", fc, 2), blk, axis=0); y[s_:s_ + bs] = yy[-min(bs, n - s_):] * 10 ** ((-12 + 9 * u ** 1.4) / 20)
        place(y, f0, 0.05, 0.004)
# the low-power section must be dead quiet at the end (the silence before POWER ON): gate 29.6 -> drop
X0 = 4 if V41 else 0; g0, g1 = int((37 + X0) * B * SR), int((39 + X0) * B * SR) - int(0.004 * SR); MUS[g0:g1] = 0

# ============================================================ SFX: every cue in the plan
def mx(*sigs):   # sum signals of different lengths (zero-padded)
    n = max(len(x) for x in sigs); o = np.zeros(n)
    for x in sigs: o[:len(x)] += x
    return o
def shutter():
    d = 0.12; t = t_(d); c1 = bp_sweep(noise(d), 4200, 2600, q=1.4, blocks=4) * np.exp(-t / 0.006) * 1.4
    t2 = np.clip(t - 0.035, 0, None); c2 = bp_sweep(noise(d), 3000, 1800, q=1.2, blocks=4) * np.exp(-t2 / 0.008) * (t >= 0.035) * 1.1
    return c1 + c2 + np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.02) * 0.4
def gate():  # film gate thump
    d = 0.18; t = t_(d); return np.sin(2 * np.pi * (70 + 50 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.05) * 0.9 + hp(noise(d), 1500) * np.exp(-t / 0.01) * 0.25
def impact():
    d = 1.6; t = t_(d); body = np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(42 + 90 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.45))
    return mx(body * 0.9, crash(d) * 0.55, hp(noise(d), 800) * np.exp(-t / 0.03) * 0.8)
def whoosh_s(): return whoosh(0.28, True) * 0.9
def flash(): return mx(shimmer(0.5, 2637.0) * 0.6, hp(noise(0.25), 6000) * np.exp(-t_(0.25) / 0.04) * 0.4)
def tapestop_hit(): return tape_stop(0.5) * 1.4
def tick():
    d = 0.06; t = t_(d); return np.sin(2 * np.pi * 2100 * t) * np.exp(-t / 0.01) * 0.5 + hp(noise(d), 4000) * np.exp(-t / 0.004) * 0.6
def crt_on():
    d = 0.35; t = t_(d); return (np.sin(2 * np.pi * (60 + 40 * t / d) * t) * np.exp(-t / 0.1) * 0.6 + np.sin(2 * np.pi * np.cumsum(4000 + 9000 * t / d) / SR) * 0.06 * np.exp(-t / 0.2) + hp(noise(d), 5000) * np.exp(-t / 0.02) * 0.3)
def crt_off():
    d = 0.5; t = t_(d); f = 1400 * np.exp(-t / 0.08) + 60
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18) * 0.5 + hp(noise(0.5), 3000) * np.exp(-t / 0.006) * 0.5
def zap1(seed=0):
    rr = np.random.default_rng(seed); d = 0.16; t = t_(d); y = hp(rr.standard_normal(len(t)), 1800) * (rr.random(len(t)) > 0.6)
    return y * np.exp(-t / (d * 0.5)) * 0.9 + np.sin(2 * np.pi * (1800 + 600 * rr.random()) * t) * np.exp(-t / 0.03) * 0.2
def zaps(d):
    out = np.zeros(int(d * SR) + int(0.3 * SR)); rr = np.random.default_rng(5)
    for k in range(int(d / 0.065)):
        z = zap1(k) * 0.9 * (1 - k / (d / 0.065 + 4)); i = int((k * 0.065 + rr.random() * 0.03) * SR); out[i:i + len(z)] += z[: len(out) - i]
    return out
def snip():
    d = 0.08; t = t_(d); return bp_sweep(noise(d), 6000, 2500, q=1.4, blocks=3) * np.exp(-t / 0.008) * 1.2 + np.sin(2 * np.pi * 160 * t) * np.exp(-t / 0.015) * 0.5
def swipe(): return whoosh(0.5, False) * 0.8
def cap_tick():
    d = 0.04; t = t_(d); return mx(np.sin(2 * np.pi * 2400 * t) * np.exp(-t / 0.006) * 0.6, pop() * 0.4)
def slam():
    d = 0.5; t = t_(d); return mx(kick(big=True) * 0.8, hp(noise(d), 1200) * np.exp(-t / 0.02) * 0.6)
def whine_(d, f0=200, f1=2400):
    t = t_(d); f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.15 + 0.85 * (t / d) ** 2) * 0.35
def heartbeats(d):
    out = np.zeros(int(d * SR) + SR)
    for k in range(int(d / 0.8) + 1):
        h = heartbeat() * (0.5 + 0.5 * k / max(1, d / 0.8)); i = int(k * B * SR); out[i:i + len(h)] += h[: len(out) - i]
    return out[: int(d * SR) + int(0.6 * SR)]
def sonic_logo():
    d = 2.6; t = t_(d); out = np.zeros(len(t))
    k = kick(big=True); out[: len(k)] += k * 0.9
    s = sub(73.42, 2.4); out[: len(s)] += s * 0.7
    p1 = ping(1760); out[int(0.02 * SR):int(0.02 * SR) + len(p1)] += p1 * 1.0
    p2 = ping(2637); out[int(0.12 * SR):int(0.12 * SR) + len(p2)] += p2 * 0.45
    return out
def drone_(d): return drone(d, base=36.71) * 0.8
def revhit():   # reversed crash/impact swelling INTO the hit (0.9 s)
    x = impact()[: int(0.9 * SR)]; x = x[::-1].copy(); x *= np.linspace(0.2, 1, len(x)) ** 2; return x * 0.9
def braaam():   # trailer horn hit: detuned saw cluster on low D, slow filter bloom, sub
    d = 2.6; t = t_(d); y = np.zeros(len(t))
    for f, g in ((36.71, 1.0), (36.71 * 1.003, 0.8), (73.42, 0.7), (73.42 * 0.997, 0.6), (55.0, 0.5), (110.0, 0.35)):
        ph = 2 * np.pi * np.cumsum(np.full(len(t), f)) / SR; y += g * (2 * ((ph / (2 * np.pi)) % 1) - 1)
    y = bp_sweep(y, 200, 900, q=0.7, blocks=40) * 2.0 + y * 0.25
    env = np.minimum(1, t / 0.06) * np.exp(-np.maximum(0, t - 0.4) / 0.9)
    return np.tanh(1.6 * y * env) * 0.8 + boom(d)[: len(t)] * 0.5
def glitch_(): return glitch(0.18) * 1.4
def shatter():   # glass/particle burst: bright noise crackle + falling glints + low thud
    d = 1.4; t = t_(d); rr = np.random.default_rng(77); cr = hp(rr.standard_normal(len(t)), 3500) * (rr.random(len(t)) > 0.985) * np.exp(-t / 0.35) * 4.0
    gl = np.zeros(len(t))
    for k in range(14):
        st = rr.random() * 0.9; f = 2500 + 4000 * rr.random(); tt = np.clip(t - st, 0, None); gl += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.05) * (t >= st) * 0.12
    return mx(cr, gl, impact()[: len(t)] * 0.5)
def shockwave():  # sub drop + air rush (reverse-swept noise) for the POWER ON ring
    d = 1.6; t = t_(d); sw = bp_sweep(noise(d), 3000, 120, q=1.2, blocks=40) * np.exp(-t / 0.5) * 1.6
    return mx(sw, boom(1.6) * 0.8)
SYN = dict(shutter=lambda e: shutter(), gate=lambda e: gate(), pop=lambda e: pop() * 1.2, riser=lambda e: riser(e["dur"], 300, 7000), impact=lambda e: impact(),
           boom=lambda e: boom(2.4), whoosh_s=lambda e: whoosh_s(), whoosh=lambda e: whoosh(0.6, True), flash=lambda e: flash(), tapestop_hit=lambda e: tapestop_hit(),
           tick=lambda e: tick(), crt_on=lambda e: crt_on(), crt_off=lambda e: crt_off(), blip=lambda e: blip(1320, 0.1), click=lambda e: mouse_click() * 1.5,
           zaps=lambda e: zaps(e["dur"]), zap=lambda e: zap1(int(e["t"] * 100)), snip=lambda e: snip(), swipe=lambda e: swipe(), cap_tick=lambda e: cap_tick(),
           slam=lambda e: slam(), drone=lambda e: drone_(e["dur"]), ping=lambda e: ping(1760), whine=lambda e: whine_(e["dur"]), heartbeat=lambda e: heartbeats(e["dur"]),
           sonic_logo=lambda e: sonic_logo(), shatter=lambda e: shatter(), shockwave=lambda e: shockwave(), shimmer=lambda e: shimmer(1.4, 1760.0), revhit=lambda e: revhit(), braaam=lambda e: braaam(), glitch=lambda e: glitch_())
use("sfx")
for e in PLAN["sfx"]: add(SYN[e["kind"]](e), e["t"], e["g"], e["pan"])
add(hum(12.8, 50.0) if "hum" in globals() else drone(12.8, 50.0) * 0.3, PLAN["scenes"][1]["start"], 0.25)   # mains hum under LOW POWER
SFX = np.stack(BUS["sfx"], 1)

# ============================================================ VO: per-line placement, per-section stems
VO = np.zeros((N, 2)); act = np.zeros(N); SECT = {}; depth = np.zeros(N)   # depth = this line's duck amount (dB, negative)
VM = PLAN.get("vo_meta", {})
ir_t = t_(0.4); ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.07); ir[: int(0.010 * SR)] = 0; ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
cue_rows = []
for lid, (st, du, text, sec) in sorted(PLAN["vo"].items(), key=lambda kv: kv[1][0]):
    src = os.path.join(VODIR, "processed", f"vo_{lid}.flac")
    if not os.path.exists(src): print("missing VO", lid); continue
    x = decode(src, 1)[:, 0]
    wet = np.convolve(x, ir)[: len(x) + int(0.3 * SR)]; dry = np.concatenate([x, np.zeros(len(wet) - len(x))]); y = dry * 0.95 + wet * 0.06
    i = int(round(st * SR)); y = y[: N - i]
    VO[i:i + len(y), 0] += y; VO[i:i + len(y), 1] += y; act[i:i + len(x)] = 1; depth[i:i + len(x)] = np.minimum(depth[i:i + len(x)], VM.get(lid, {}).get("duck", -9.0))
    SECT.setdefault(sec, np.zeros(N))[i:i + len(y)] += y
    km = VM.get(lid, {}); cue_rows.append(["VO", lid, f"{st:.3f}", f"{len(x) / SR:.3f}", sec, text + (f" | onset {st + km.get('onset', 0):.3f}" if km else "") + (f" | KEY {km['key']['word']} @ {km['keyAt']:.3f}" if km.get("key") else "")])
# ducking envelope (smooth)
env = maximum_filter1d(act, size=int(0.25 * SR)); env = uniform_filter1d(env, size=int(0.30 * SR))
env = np.clip(env, 0, 1)
low = sosfiltfilt(sos("low", 250), MUS, axis=0); band = sosfiltfilt(sos("band", [250, 5000]), MUS, axis=0); hi = MUS - low - band
dep = maximum_filter1d(-depth, size=int(0.25 * SR)); dep = uniform_filter1d(dep, size=int(0.30 * SR))   # smooth duck depth (positive dB)
gm = 10 ** (-dep * env / 20); gb = 10 ** (-(dep + 5.0) * env / 20)    # broadband by the line's depth (whisper -20 / normal -9 / epic -5), +5 dB extra on the voice band
MUSd = low * gm[:, None] + band * gb[:, None] + hi * gm[:, None]
SFXd = SFX * (10 ** (-3.0 * env / 20))[:, None]
# dynamics arc: the drops hit harder than the intro / low-power sections (+2.5 dB music automation, 60 ms ramps)
ga = np.ones(N); Bt = lambda b: int(b * B * SR)
X_ = 4 if V41 else 0
for a_, b2 in ((10 + X_, 20 + X_), (39 + X_, 88 + X_), (92 + X_, 95.5 + X_), (99 + X_, 110 + X_)): ga[Bt(a_):Bt(b2)] = 10 ** (2.5 / 20)
ga = uniform_filter1d(ga, size=int(0.06 * SR))
M = MUSd * 0.62 * ga[:, None]; S_ = SFXd * 0.95; V = VO * 1.25
mix = M + S_ + V
tail = int(0.9 * SR); e = int(PLAN["dur"] * SR); mix[e - tail:e] *= (np.linspace(1, 0, tail) ** 2)[:, None]; mix[e:] = 0
mix = mix[:e]; M, S_, V = M[:e], S_[:e], V[:e]
# v5.2: the pre-VO hook is prepended (static, heartbeat, strobe shutters, the eye-open hit); every body track starts HOOK seconds later
if PLAN.get("hook"):
    HK = PLAN["hook"]; nh = int(round(PLAN["hookOffset"] * SR)); Hs = np.zeros((nh, 2))
    def static_(d): t = t_(d); return hp(noise(d), 1200) * 0.35 * (0.6 + 0.4 * (np.sin(2 * np.pi * 7 * t) > 0))
    HSYN = dict(SYN, static=lambda e: static_(e["dur"]))
    for e_ in HK["sfx"]:
        sig = HSYN[e_["kind"]](e_); i = int(e_["t"] * SR); sig = sig[: max(0, nh - i)]
        Hs[i:i + len(sig), 0] += sig * e_["g"] * 0.707; Hs[i:i + len(sig), 1] += sig * e_["g"] * 0.707
    Hs *= 0.95
    pad = lambda a: np.vstack([np.zeros((nh, a.shape[1])), a])
    mix = np.vstack([Hs, mix]); M, V = pad(M), pad(V); S_ = np.vstack([Hs, S_])
    SECT = {k: np.concatenate([np.zeros(nh), v]) for k, v in SECT.items()}; e = e + nh
def write24(path, arr):
    arr = np.clip(arr, -1, 1); x = (arr * (2 ** 23 - 1)).astype(np.int32)
    b = np.zeros((x.size, 3), np.uint8); f = x.reshape(-1)
    b[:, 0] = f & 255; b[:, 1] = (f >> 8) & 255; b[:, 2] = (f >> 16) & 255
    w = wave.open(path, "wb"); w.setnchannels(arr.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b.tobytes()); w.close()
pk = np.abs(mix).max(); g = 0.5 / pk
raw = os.path.join(TMP, "mix-raw.wav"); write24(raw, mix * g)
stems = {"music": M, "sfx": S_, "vo": V, "music-and-effects": M + S_}
for nm, arr in stems.items():
    p = os.path.join(TMP, f"stem-{nm}.wav"); write24(p, arr * g)
    dst = os.path.join(VODIR, "final", f"vo-stem-{SUF}.flac") if nm == "vo" else os.path.join(OUTD, f"stems-{SUF}", f"{nm}.flac")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", dst], check=True); os.remove(p)
for sec, arr in SECT.items():   # per-section VO stems (mono, same gain as the mix) for a later voice swap
    p = os.path.join(TMP, f"vo-{sec}.wav"); write24(p, (arr[:e] * 1.25 * g)[:, None])
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:a", "flac", os.path.join(VODIR, "final", f"vo-section-{sec}.flac")], check=True); os.remove(p)
def measure(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", "loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    return json.loads(r[r.rindex("{"):])
m = measure(raw); out = os.path.join(TMP, "mix-master.wav")
af = (f"loudnorm=I=-13.6:TP=-2.0:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,lowpass=f=15000:poles=2,alimiter=limit=0.78:attack=1:release=40:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, f"power-film-mix-{SUF}.flac")], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "aac", "-b:a", "256k", os.path.join(OUTD, f"power-film-mix-{SUF}.m4a")], check=True)
# cue sheet (single source of truth, flattened)
os.makedirs(os.path.join(ROOT, "production/audio"), exist_ok=True)
with open(os.path.join(ROOT, f"production/audio/CUE-SHEET-{SUF}.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["type", "id/kind", "time_s", "dur_s", "section/pan", "text/notes"])
    for s in PLAN["scenes"]: w.writerow(["SCENE", s["id"], f"{s['start']:.3f}", f"{s['dur']:.3f}", "", ""])
    for d in PLAN["drops"]: w.writerow(["DROP", "music", f"{d:.3f}", "", "", "beat-synced drop"])
    for mm in PLAN["music"]: w.writerow(["MUSIC", mm["fx"], f"{mm['f0']:.3f}", f"{mm['f1'] - mm['f0']:.3f}", f"src {mm['s0']:.3f}", "Drip Too Hard edit"])
    for r_ in cue_rows: w.writerow(r_)
    for e_ in PLAN["sfx"]: w.writerow(["SFX", e_["kind"], f"{e_['t']:.3f}", f"{e_.get('dur', '')}", f"{e_['pan']:.2f}", f"gain {e_['g']}"])
    for i, sh in enumerate(PLAN["open"]["shots"]): w.writerow(["CUT", f"open-{i}", f"{sh['t0']:.3f}", f"{sh['t1'] - sh['t0']:.3f}", "", sh["src"]])
print("mix", SUF, "written", m["input_i"], "LUFS in")
