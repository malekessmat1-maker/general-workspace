#!/usr/bin/env python3
"""POWER v6.2 - DJ-style multi-song mix (Drip Too Hard / In & Out / Paranoid / EURO JACK) + trailer SFX + Odom VO, on the v6.1 picture.
  python3 src/audio/make_mix_v62.py -> assets/music/power-film-mix-v62.flac/.m4a, assets/music/stems-v62/*, production/audio/CUE-SHEET-v6.2.csv (song sections)
                                       + production/audio/CUE-SHEET-v62.csv (full flattened cue sheet)
Based on make_mix_v4.py (PV=v6 data: src/v6/plan.json for VO, SFX, hook, scenes). Only the MUSIC block is new (see below); SFX/VO/duck/master unchanged
except: music-bus glue compression, side widening when no VO, Growth +3.5 dB, Motion section left un-boosted.
All four songs are client-supplied commercial recordings with NO sync licence: PRIVATE REFERENCE FILM ONLY."""
import os, sys, json, wave, subprocess, csv
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PVv = "v62"; V41 = True; SUF = {"v41": "v41", "v5": "v5", "v51": "v51", "v52": "v52", "v6": "v6", "v62": "v62"}.get(PVv, "v4")   # PV=v41 -> v4.1 (Odom VO); PV=v5 -> v5 (3D cue additions)
PLAN = json.load(open(os.path.join(ROOT, {"v41": "src/v41/plan.json", "v5": "src/v5/plan.json", "v51": "src/v51/plan.json", "v52": "src/v52/plan.json", "v6": "src/v6/plan.json", "v62": "src/v6/plan.json"}.get(PVv, "src/v4/plan.json"))))
os.environ["POWER_DUR"] = str(PLAN["dur"] + 0.5)
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from instruments import *  # noqa
from scipy.signal import butter, sosfilt, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d
TMP = "/dev/shm/power-audio62"; os.makedirs(TMP, exist_ok=True)
OUTD = os.path.join(ROOT, "assets", "music"); os.makedirs(OUTD + f"/stems-{SUF}", exist_ok=True)
VODIR = os.path.join(ROOT, "production", "voiceover", "elevenlabs-odom" if V41 else "chatterbox-v4"); os.makedirs(VODIR + "/final", exist_ok=True)
SONG = os.path.join(ROOT, "_src/drive/launch-songs/Drip Too Hard (Lil Baby & Gunna).mp3")
B = PLAN["beat"]

def decode(p, ch=2):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
song = decode(SONG)
def sos(kind, fc, order=4): return butter(order, fc, btype=kind, fs=SR, output="sos")

# ============================================================ MUSIC v6.2: DJ-style four-song mix, beat-matched to the film grid
# Songs (client-supplied, Drive "Launch Songs"; PRIVATE REFERENCE FILM ONLY). Analysis (librosa-free: onset autocorrelation + band energy):
#   Drip Too Hard  74.98 BPM  first beat 0.668 s  native film tempo (no stretch)      quiet keys intro, drop at bar 2.3, outro keys from 128.7 s
#   In & Out      154.20 BPM  first beat 0.190 s  atempo 0.97253 -> 149.96 (2x grid)  flat high energy; low-vocal intro (beats 0-16) and outro (256+); breakdown ~62-74 s
#   Paranoid      101.93 BPM  first beat 0.339 s  atempo 1.10341 -> 112.47 (1.5x)     bouncy, flat; lowest-vocal blocks at beats 48 / 144-176
#   EURO JACK     125.28 BPM  first beat 0.180 s  atempo 0.89775 -> 112.47 (1.5x)     dense, loud, vocal-forward throughout -> used only LP-filtered under VO
#   Keys were NOT analysed/pitch-shifted (no reliable key detector offline); key clashes are avoided by never overlapping two songs' tonal content:
#   every change is a cut-on-downbeat with filter / echo / tape-stop / backspin / reverse-cymbal / silence between.
from scipy.signal import sosfilt_zi
def bt(b): return round(round(b * B * 24) / 24, 4)
def decode_af(p, af):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", af, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
SD = os.path.join(ROOT, "_src/drive/launch-songs")
def rms(x): return np.sqrt(np.mean(x[int(10 * SR):int(70 * SR)] ** 2))
SONGS = {"drip": dict(x=song, at=1.0, ph=0.668, per=B, name="Drip Too Hard (Lil Baby & Gunna)", bpm="74.98 (native)")}
for k, fn, at, ph, per, bpm in (("inout", "In & Out.mp3", 0.97253, 0.190, 60 / 154.20, "154.20 -> 149.96"),
                                 ("paranoid", "Paranoid.mp3", 1.10341, 0.339, 60 / 101.93, "101.93 -> 112.47"),
                                 ("euro", "EURO JACK.mp3", 0.89775, 0.180, 60 / 125.28, "125.28 -> 112.47")):
    x = decode_af(os.path.join(SD, fn), f"atempo={at}")
    SONGS[k] = dict(x=x * (rms(song) / rms(x)), at=at, ph=ph / at, per=per / at, name=fn[:-4], bpm=bpm)   # level-matched to Drip
MUS = np.zeros((N, 2)); MSEC = []
def tv_filter(y, kind, fcs, order=2, bs=512):
    """time-varying Butterworth: coefficients per block, filter state carried across blocks (click-free sweep)"""
    out = np.zeros_like(y); zi = None
    for s_ in range(0, len(y), bs):
        fc = float(np.clip(fcs[min(s_, len(fcs) - 1)], 20, 20000)); so = sos(kind, fc, order)
        if zi is None: zi = np.stack([sosfilt_zi(so) * y[0, c] for c in (0, 1)], -1)
        blk, zi = sosfilt(so, y[s_:s_ + bs], axis=0, zi=zi); out[s_:s_ + bs] = blk
    return out
def section(song_, sb, fb0, fb1, tr, gain=0.0, lp=None, lp_in=None, lp_out=None, hp_out=None, tapestop=0.0, echo=0.0, fin=0.004, fout=0.012, fadeout=0.0, dropouts=()):
    """place song beat `sb` exactly on film beat `fb0` (frame-snapped) and play to film beat fb1"""
    S = SONGS[song_]; f0, f1 = bt(fb0), bt(fb1); ts = S["ph"] + sb * S["per"] + (f0 - fb0 * B)
    a = int(round(ts * SR)); n = int(round((f1 - f0) * SR)); y = S["x"][a:a + n].copy()
    if tapestop:                                         # varispeed to zero over the last `tapestop` s
        k = int(tapestop * SR); rate = (1 - np.linspace(0, 1, k)) ** 1.3; pos = np.cumsum(rate)
        src = S["x"][a + n - k: a + n - k + int(pos[-1]) + 2]
        y[-k:] = np.stack([np.interp(pos, np.arange(len(src)), src[:, c]) for c in (0, 1)], 1) * np.linspace(1, 0.2, k)[:, None]
    if lp: y = sosfiltfilt(sos("low", lp), y, axis=0)
    u = np.linspace(0, 1, n)
    if lp_in:                                            # (beats, fc0, fc1): LP opening at the start
        k = int(lp_in[0] * B * SR); fc = np.full(n, 20000.0); fc[:k] = lp_in[1] * (lp_in[2] / lp_in[1]) ** (np.linspace(0, 1, k) ** 1.5); y = tv_filter(y, "low", fc)
    if lp_out:                                           # (beats, fc_end): LP closing at the end
        k = int(lp_out[0] * B * SR); fc = np.full(n, 20000.0); fc[-k:] = 16000 * (lp_out[1] / 16000) ** (np.linspace(0, 1, k) ** 0.7); y = tv_filter(y, "low", fc)
    if hp_out:                                           # (beats, fc_end): HP rising at the end (thins out, kick leaves first)
        k = int(hp_out[0] * B * SR); fc = np.full(n, 20.0); fc[-k:] = 20 * (hp_out[1] / 20) ** (np.linspace(0, 1, k) ** 1.2); y = tv_filter(y, "high", fc)
    y *= 10 ** (gain / 20)
    for d0, d1 in dropouts:                              # silence drop-outs (film beats) before the hits
        i0, i1 = int((bt(d0) - f0) * SR), int((bt(d1) - f0) * SR); y[i0:i1] = 0
        y[max(0, i0 - 96):i0] *= np.linspace(1, 0, min(96, i0))[:, None]
    if fadeout: k = int(fadeout * SR); y[-k:] *= (np.linspace(1, 0, k) ** 1.6)[:, None]
    i = int(round(f0 * SR)); A_ = int(fin * SR); Z_ = int(fout * SR)
    if A_: y[:A_] *= np.linspace(0, 1, A_)[:, None]
    if Z_: y[-Z_:] *= np.linspace(1, 0, Z_)[:, None]
    MUS[i:i + n] += y
    if echo:                                             # echo-out: last half-beat fed into a dotted-8th delay (HP 350 Hz), `echo` beats of tail
        tail = S["x"][a + n - int(B / 2 * SR): a + n] * 10 ** (gain / 20); dl = int(0.75 * B * SR); L = int(echo * B * SR) + len(tail)
        e_ = np.zeros((L, 2)); g_ = 0.55
        for r in range(1, 12):
            o = r * dl
            if o >= L: break
            seg = tail[: L - o]; e_[o:o + len(seg)] += seg * g_ ** r * (np.array([1, 0.6]) if r % 2 else np.array([0.6, 1]))
        e_ = sosfiltfilt(sos("high", 350), e_, axis=0); MUS[i + n - len(tail): i + n - len(tail) + L] += e_[: max(0, N - (i + n - len(tail)))]
    MSEC.append(dict(song=S["name"], bpm=S["bpm"], src_in=ts * S["at"], src_out=(ts + (f1 - f0)) * S["at"], fb0=fb0, fb1=fb1, f0=f0, f1=f1, tr=tr))
def backspin(at_b, dur_b=0.5, song_="drip", sb_end=None):
    """vinyl backspin into film beat at_b: the last beat played in reverse at accelerating speed"""
    S = SONGS[song_]; e0 = bt(at_b); n = int((e0 - bt(at_b - dur_b)) * SR)
    end = int(round((S["ph"] + sb_end * S["per"]) * SR)); rate = 1.0 + 5.0 * np.linspace(0, 1, n) ** 1.4; pos = end - np.cumsum(rate)
    y = np.stack([np.interp(pos, np.arange(len(S["x"])), S["x"][:, c]) for c in (0, 1)], 1)
    y = sosfiltfilt(sos("high", 180), y, axis=0) * (np.linspace(1, 0, n) ** 0.8)[:, None] * 0.9
    i = int(round(bt(at_b - dur_b) * SR)); MUS[i:i + n] += y
def rev_cymbal(at_b, dur_b=1.0, g=0.35):
    d = dur_b * B; t = t_(d); c = hp(noise(d), 5000) * (t / d) ** 3 + hp(noise(d), 9000) * (t / d) ** 5 * 0.6
    c *= g / (np.abs(c).max() + 1e-9); i = int(round((bt(at_b) - d) * SR)); MUS[i:i + len(c)] += c[:, None] * 0.9
# ---- the section map (film body beats) ----
section("drip", 0, 0, 14, "start: dark, tense intro - LP 900 Hz slowly opening to 7 kHz into the b14 drop", lp_in=(14, 900, 7000), gain=-1.0, fin=0.0)
section("inout", 0, 14, 24.6, "hard cut on the b14 drop (low-vocal intro block); 1/2-beat silence drop-out -> ATTENTION hit b22; tape-stop into the title stop b24",
        dropouts=((21.5, 22),), tapestop=0.6 * B)
section("drip", 161, 26, 28, "LP keys (far away)", lp=700, gain=-7, fin=0.4, fout=0.5)
section("euro", 32, 28, 35.5, "warm groove LP 1.6 kHz under the creator lines", lp=1600, gain=-5, fin=0.25, fout=0.35)
section("drip", 170.5, 35.5, 41, "LP keys, then silence b41-43", lp=700, gain=-7, fin=0.5, fout=0.6)
section("drip", 48, 43, 63.5, "POWER ON drop (after 2-beat silence); drop-out b47.5-48 -> Editing wipe b48; echo-out", dropouts=((47.5, 48),), echo=2.0, fout=0.02)
backspin(64, 0.5, "drip", sb_end=48 + 20.5)
section("paranoid", 144, 64, 80, "backspin in; bouncy groove for Motion; HP-out over the last bar + reverse cymbal into Growth", hp_out=(4, 1800), dropouts=((79.75, 80),), gain=-1.0)
rev_cymbal(80, 1.0, 0.32)
section("inout", 256, 80, 92, "biggest energy at Growth (low-vocal outro block); LP-out over the last bar into the callback", lp_out=(3, 300), gain=0.5)
# finale = the v6 Drip ending (proven on picture): callback sweep -> FULL POWER drop -> particle LP -> outro keys
S_ = SONGS["drip"]
def drip_sweep(sb, fb0, fb1):
    f0, f1 = bt(fb0), bt(fb1); ts = S_["ph"] + sb * B + (f0 - fb0 * B); a = int(round(ts * SR)); n = int(round((f1 - f0) * SR)); seg = song[a:a + n]
    fc = 250 * (9000 / 250) ** (np.linspace(0, 1, n) ** 1.6); y = tv_filter(seg, "low", fc) * (10 ** ((-12 + 9 * np.linspace(0, 1, n) ** 1.4) / 20))[:, None]
    k = int(0.05 * SR); y[:k] *= np.linspace(0, 1, k)[:, None]; y[-int(0.25 * B * SR):] = 0       # 1/4-beat silence before the FULL POWER hit
    MUS[int(round(f0 * SR)):int(round(f0 * SR)) + n] += y
    MSEC.append(dict(song=S_["name"], bpm=S_["bpm"], src_in=ts, src_out=ts + f1 - f0, fb0=fb0, fb1=fb1, f0=f0, f1=f1, tr="callback: LP sweep 250 Hz -> 9 kHz riser, 1/4-beat silence"))
drip_sweep(120, 92, 96)
section("drip", 124, 96, 99.5, "FULL POWER drop on b96; cut to keys on the particle convergence hit b99.5")
section("drip", 161, 99.5, 102, "LP keys under the particles; drop-out before the dot landing", lp=700, gain=-8, fin=0.0, fout=0.02, dropouts=((101.75, 102),))
section("drip", 143, 102, 114, "clean outro keys from the dot landing b102 (logo/end card), fade", fin=0.02, fadeout=2.5)
# glue compression on the music bus (RMS, 2:1 above -14 dBFS rel. peak, 10 ms / 180 ms), then M/S width +2.5 dB on the side when no VO (applied after the duck)
pkM = np.abs(MUS).max(); lvl = np.sqrt(np.maximum(0, uniform_filter1d(((MUS[:, 0] + MUS[:, 1]) / 2) ** 2, int(0.03 * SR)))) / pkM + 1e-9
ldb = 20 * np.log10(lvl); over = np.maximum(0, ldb - (-14)); gr = -over * (1 - 1 / 2.0)
from scipy.signal import lfilter
def smooth_gr(g):   # attack/release ballistics on gain reduction
    a_ = np.exp(-1 / (0.010 * SR)); r_ = np.exp(-1 / (0.180 * SR)); o = np.empty_like(g); s_ = 0.0
    for i0 in range(0, len(g), 4800):   # coarse vectorised: one-pole per block with min-tracking
        blk = g[i0:i0 + 4800]; y_ = lfilter([1 - r_], [1, -r_], blk, zi=[s_])[0]; y_ = np.minimum(y_, lfilter([1 - a_], [1, -a_], blk, zi=[s_])[0]); o[i0:i0 + 4800] = y_; s_ = y_[-1]
    return o
grs = smooth_gr(gr); MUS *= (10 ** (grs / 20))[:, None]; print("glue GR max %.1f dB, mean %.2f dB" % (grs.min(), grs.mean()))

# (the stretched-song source times written to the cue sheets are converted back to the original files)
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
for a_, b2, gd in ((14, 24, 2.5), (43, 64, 2.5), (80, 92, 3.5), (96, 99.5, 2.5), (102, 114, 1.0)): ga[Bt(a_):Bt(b2)] = 10 ** (gd / 20)
ga = uniform_filter1d(ga, size=int(0.06 * SR))
Mid = (MUSd[:, 0] + MUSd[:, 1]) / 2; Sid = (MUSd[:, 0] - MUSd[:, 1]) / 2 * 10 ** (2.5 * (1 - env) / 20); MUSd = np.stack([Mid + Sid, Mid - Sid], 1)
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
af = (f"loudnorm=I=-13.0:TP=-2.0:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,lowpass=f=15000:poles=2,alimiter=limit=0.78:attack=1:release=40:level=false,aresample=48000")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "flac", os.path.join(OUTD, f"power-film-mix-{SUF}.flac")], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-c:a", "aac", "-b:a", "256k", os.path.join(OUTD, f"power-film-mix-{SUF}.m4a")], check=True)
# cue sheet (single source of truth, flattened)
os.makedirs(os.path.join(ROOT, "production/audio"), exist_ok=True)
with open(os.path.join(ROOT, "production/audio/CUE-SHEET-v62.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["type", "id/kind", "time_s", "dur_s", "section/pan", "text/notes"])
    for s in PLAN["scenes"]: w.writerow(["SCENE", s["id"], f"{s['start']:.3f}", f"{s['dur']:.3f}", "", ""])
    for d in PLAN["drops"]: w.writerow(["DROP", "music", f"{d:.3f}", "", "", "beat-synced drop"])
    for mm in MSEC: w.writerow(["MUSIC", mm["song"], f"{mm['f0']:.3f}", f"{mm['f1'] - mm['f0']:.3f}", f"src {mm['src_in']:.3f}", mm["tr"]])
    for r_ in cue_rows: w.writerow(r_)
    for e_ in PLAN["sfx"]: w.writerow(["SFX", e_["kind"], f"{e_['t']:.3f}", f"{e_.get('dur', '')}", f"{e_['pan']:.2f}", f"gain {e_['g']}"])
    for i, sh in enumerate(PLAN["open"]["shots"]): w.writerow(["CUT", f"open-{i}", f"{sh['t0']:.3f}", f"{sh['t1'] - sh['t0']:.3f}", "", sh["src"]])
HO = PLAN.get("hookOffset", 0.0)
with open(os.path.join(ROOT, "production/audio/CUE-SHEET-v6.2.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["#", "song", "tempo_bpm (orig -> played)", "source_in_s", "source_out_s", "film_in_s", "film_out_s", "body_in_s", "body_out_s", "film_beat_in", "film_beat_out", "transition / treatment"])
    w.writerow([0, "(hook: SFX only, no music)", "", "", "", "0.000", f"{HO:.3f}", "", "", "", "", "pre-VO hook: static, heartbeat, shutters, eye-open impact"])
    for i, mm in enumerate(sorted(MSEC, key=lambda m: m["f0"]), 1):
        w.writerow([i, mm["song"], mm["bpm"], f"{mm['src_in']:.3f}", f"{mm['src_out']:.3f}", f"{mm['f0'] + HO:.3f}", f"{mm['f1'] + HO:.3f}", f"{mm['f0']:.3f}", f"{mm['f1']:.3f}", mm["fb0"], mm["fb1"], mm["tr"]])
    w.writerow(["", "(all source times refer to the ORIGINAL unstretched files; stretch ratios: In & Out x0.97253, Paranoid x1.10341, EURO JACK x0.89775; no pitch shift)", "", "", "", "", "", "", "", "", "", ""])
print("mix", SUF, "written", m["input_i"], "LUFS in")
