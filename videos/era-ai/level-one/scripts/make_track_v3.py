#!/usr/bin/env python3
"""ERA AI "LEVEL ONE" v3 — 76.45 s track. numpy synthesis only, mastered with ffmpeg loudnorm (-14 LUFS, TP -1.5).
Reuses the v2 instrument library (scripts/make_track_v2.py, executed up to its cue sheet) and the v2 world score,
which is rendered on the v2 clock and spliced onto the v3 clock:
  v2 [11.6, 15.0)  -> v3 16.0      (world arrival)
  awe insert          v3 19.0-22.6  (wind + held low chord + far shimmer: looking up at the moon)
  v2 [15.75, 51.05) -> v3 22.15     (HUD boot, abilities, boss, exit)
New in v3: desk stakes (phone buzz, clock, stare, exhale, hover/click), pull cues +4.4 s, the return + release,
the twist (hard silence, heartbeat, braams, tape-scrub rewind built from this mix, slam, type hits), end card, stinger.
Usage: python3 scripts/make_track_v3.py   (writes assets/audio/era-level-one-v3.wav)
"""
import os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
V2 = os.path.join(HERE, "make_track_v2.py")
src = open(V2).read()
defs = src[: src.index("# ===== REAL: 0-9.75 =====")]
world = src[src.index("# ===== WORLD 11.6"): src.index("# ===== REAL 51-55")]
g = {"__file__": V2, "__name__": "v2lib"}
exec(defs, g)
exec(world, g)                       # v2 world score on the v2 clock
WL, WR = g["L"].copy(), g["R"].copy()

SR = g["SR"]
DUR = 76.45
N = int(SR * DUR)
g["N"] = N; g["L"] = np.zeros(N); g["R"] = np.zeros(N); g["DUR"] = DUR
g["rng"] = np.random.default_rng(23)
g["WL"], g["WR"] = WL, WR

CUES = r'''
def splice(a2, b2, at3, fi=0.03, fo=0.03, gain=1.0):
    i0, i1 = int(a2 * SR), int(b2 * SR)
    sl, sr = WL[i0:i1], WR[i0:i1]; n = len(sl); e = np.ones(n)
    k = int(fi * SR); e[:k] = np.linspace(0, 1, k)
    k = int(fo * SR); e[n - k:] = np.linspace(1, 0, k)
    j = int(at3 * SR); L[j:j + n] += sl * e * gain; R[j:j + n] += sr * e * gain

def ceramic():
    d = 0.5; t = t_(d)
    y = (np.sin(2 * np.pi * 2830 * t) * 0.5 + np.sin(2 * np.pi * 4170 * t) * 0.3 + np.sin(2 * np.pi * 1290 * t) * 0.4) * np.exp(-t / 0.07)
    th = lp_fast(rng.standard_normal(len(t)), 700) * np.exp(-t / 0.02)
    return y * 0.5 + th * 0.8

def vib(d=0.42):
    t = t_(d)
    y = np.sin(2 * np.pi * 172 * t) * 0.7 + np.sign(np.sin(2 * np.pi * 172 * t)) * 0.15
    rattle = bp_sweep(rng.standard_normal(len(t)), 900, 1100, q=1.5, blocks=4) * 0.35
    am = 0.75 + 0.25 * np.sin(2 * np.pi * 31 * t)
    return (y + rattle) * am * np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.03)

def notif():
    d = 0.7; t = t_(d); y = np.zeros(len(t))
    for st, n in ((0.0, 88), (0.11, 93)):
        tt = np.clip(t - st, 0, None); y += np.sin(2 * np.pi * hz(n) * tt) * (t >= st) * np.exp(-tt / 0.16)
    return y * 0.35

def braam(d=2.2, root=33, bright=900):
    t = t_(d); y = np.zeros(len(t))
    for n, a in ((root, 1.0), (root + 12, 0.7), (root + 19, 0.35), (root + 24, 0.3)):
        y += saw(hz(n), d, 0.004, 24) * a
    y = lp_fast(y, bright) * 0.6 + lp_fast(np.tanh(2.5 * y), bright * 1.6) * 0.25
    e = np.minimum(1, t / 0.06) * np.exp(-np.maximum(0, t - 0.3) / (d * 0.45))
    return y * e

def sub_hit(f0=48, d=1.6):
    t = t_(d); f = f0 + 70 * np.exp(-t / 0.05)
    return np.tanh(1.6 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * 0.35)))

def scrub(mix_l, mix_r, a, b, at, d):
    """tape scrub: read the given mix backwards from b to a, accelerating, squeezed into d seconds."""
    n = int(d * SR); u = np.linspace(0, 1, n)
    prog = (u ** 1.6)                            # accelerating rewind
    pos = (b - (b - a) * prog) * SR
    idx = np.clip(pos, 0, len(mix_l) - 2)
    ol = np.interp(idx, np.arange(len(mix_l)), mix_l); orr = np.interp(idx, np.arange(len(mix_r)), mix_r)
    wob = 1 + 0.25 * np.sin(2 * np.pi * 7 * u * d)
    e = np.minimum(1, u * d / 0.05) * np.minimum(1, (1 - u) * d / 0.02)
    ol = lp_fast(ol, 5000) * wob * e; orr = lp_fast(orr, 5000) * wob * e
    j = int(at * SR); L[j:j + n] += ol; R[j:j + n] += orr

# =================== DESK 0-15.4 ===================
add(room_tone2(15.0), 0.3, 0.11)
type_stream(1.0, 3.1, rate=10.5, force=1.0, pan=0.2, seed=3)
for z in (1.35, 1.72, 2.1): add(mech_key(1.3), z, 0.6, -0.25)       # CTRL+Z
add(drone(12.0, 41.2), 3.2, 0.25)                                    # quiet dread under the desk
for k in range(9): add(clock_tick(k % 2 == 0), 3.4 + k * 1.0, 0.1, -0.5)   # wall clock: 02:47
add(mouse_slide(0.4), 3.9, 0.45, 0.35); add(mouse_click2(), 4.35, 0.6, 0.35); add(ui_err(), 4.4, 0.25)
add(ceramic(), 5.85, 0.45, -0.15); add(cloth(0.3), 5.65, 0.25)       # mug down
add(notif(), 6.62, 0.5, 0.1)                                          # message lands
add(vib(0.42), 6.95, 0.32, 0.15); add(vib(0.42), 7.65, 0.32, 0.15)   # phone buzz x2 (toast shakes)
add(breath(1.7, True), 9.15, 0.6)                                     # stares... exhales
add(mouse_slide(0.9), 9.55, 0.4, 0.35)                                # cursor drifts to Render (6 h)
add(soft_ping(1046.5, 0.6), 10.05, 0.08)
add(mouse_click2(), 10.68, 0.8, 0.35)                                 # click
# the pull (v2 cues +4.4)
add(drone(2.1, 41.2), 12.25, 1.0)
add(riser(1.9, 80, 2600), 12.25, 0.32)
add(whoosh(1.75, up=True) * 0.6, 12.4, 0.45)
t9 = t_(1.8); add(np.sin(2 * np.pi * (9000 + 3000 * t9 / 1.8) * t9) * 0.03 * (t9 / 1.8), 12.35, 1.0)
add(cloth(0.3), 13.38, 0.7); add(glitch(0.35), 14.0, 0.35)
add(boom(), 14.45, 0.8); add(whoosh(1.0, up=True), 14.45, 0.8); add(tape_wow(0.9), 14.5, 0.35)
gap(15.4, 16.0, 0.04)

# =================== WORLD (v2 score, spliced) ===================
splice(11.6, 15.0, 16.0, fi=0.02, fo=0.6)
# awe: looking up at the moon
add(wind(3.6), 19.0, 0.5)
pads(19.0, 22.6, [[45, 52, 59, 64]], 420, 0.42, bar=3.6)
add(shimmer(1.6, 1318.5), 20.35, 0.1); add(soft_ping(2637, 1.6), 20.6, 0.05, 0.3)
splice(15.75, 51.05, 22.15, fi=0.4, fo=0.03)
for k, n in enumerate([76, 79, 83, 88]): add(ui_tick(hz(n)), 22.2 + k * 0.08, 0.35, (k - 1.5) / 3)   # HUD boot

# =================== RETURN 57.45-62.5 ===================
add(thud(), 57.45, 0.6); add(room_tone2(5.1), 57.45, 0.1)
add(drone(1.6, 82.4) * 0.5, 57.45, 0.35)                             # knuckle glow hum
for b in (58.0, 58.22, 58.55): add(mech_key(0.6), b, 0.35, 0.2)
add(sting2(), 59.1, 0.22); add(soft_ping(1760, 1.0), 59.3, 0.12)     # ERA finished the edit
add(paper_crinkle(0.42, 260), 60.05, 0.55, -0.2); add(paper_land(), 60.55, 0.5, 0.1)
add(breath(1.6, True), 60.85, 0.6)                                    # release
pads(60.8, 62.5, [[48, 52, 55, 59, 62]], 1100, 0.55, bar=1.7)
add(wind(1.6), 61.0, 0.2)
gap(62.5, 62.78, 0.005)                                               # hard cut to silence

# =================== TWIST 62.5-70.6 ===================
add(heartbeat(), 62.8, 0.9); add(heartbeat(), 63.38, 0.95)
add(braam(2.6, 33, 700), 63.55, 0.8); add(whoosh(1.1, up=False), 63.5, 0.45)   # pull-back reveals the editor
add(drone(2.5, 55.0), 63.6, 0.6); add(riser(2.4, 120, 4000), 63.6, 0.25)
for k, b in enumerate(np.arange(63.9, 66.0, 0.25)): add(clock_tick(k % 2 == 0), b, 0.18 + 0.02 * k)
for k, b in enumerate(np.arange(64.0, 66.0, 0.5)): add(kick_soft(), b, 0.45 + 0.05 * k)
add(ui_tick(2600), 64.85, 0.35); add(soft_ping(1975, 1.0), 64.9, 0.22)   # ✓ Edited by ERA
add(riser(0.8, 300, 8000), 65.25, 0.35)
# rewind 66.0-67.4: tape scrub of the film's own track + glitch hits
_ml, _mr = L.copy(), R.copy()
scrub(_ml, _mr, 0.5, 62.4, 66.0, 1.4)
add(tape_wow(1.4), 66.0, 0.4); add(whoosh(1.4, up=True)[::-1], 66.0, 0.4)
for c in (66.25, 66.6, 66.88, 67.1, 67.26): add(glitch(0.18), c, 0.4); add(scratch(0.2), c, 0.25)
gap(67.38, 67.4, 0.005)
add(boom(), 67.4, 1.0); add(kick(big=True), 67.4, 0.9); add(crash(), 67.4, 0.35); add(sub_hit(40, 1.2), 67.4, 0.7)
for i, b in enumerate((67.62, 67.82, 68.02, 68.22)): add(kick_soft(), b, 0.55 + 0.1 * i); add(sub_hit(46 + 4 * i, 0.5), b, 0.3)
add(riser(0.5, 400, 7000), 68.25, 0.3)
gap(68.72, 68.75, 0.005)
add(braam(2.4, 33, 1200), 68.75, 1.0); add(boom(), 68.75, 0.9); add(kick(big=True), 68.75, 0.9); add(crash(), 68.75, 0.4)
add(sting2(), 68.76, 0.5); add(shimmer(1.6, 1318.5), 68.85, 0.35); add(whoosh(0.45, up=True), 68.8, 0.3, 0.4)
for i, b in enumerate((69.35, 69.6, 69.85)): add(kick_soft(), b, 0.7); add(sub_hit(44, 0.6), b, 0.4); add(ui_tick(hz(84 + 3 * i)), b, 0.2)
add(sting2(), 69.86, 0.35)

# =================== END CARD 70.6-74.2 (v2 cues +15.6) ===================
gap(70.58, 70.62, 0.02)
pads(70.62, 74.2, [[48, 52, 55, 59, 62]], 1300, 0.6, bar=3.6)
add(whoosh(0.5, up=True) * 0.5, 70.72, 0.25)
for k in range(6): add(ui_tick(hz(86 + (k % 3) * 3)), 71.3 + k * 0.1, 0.07, (k - 3) / 5)
add(soft_ping(1760, 1.6), 72.1, 0.25); add(shimmer(1.6, 1318.5), 72.1, 0.25)
add(ui_tick(1200), 72.85, 0.2); add(whoosh(0.3, up=True) * 0.4, 73.6, 0.2)

# =================== STINGER 74.2-76.45 ===================
add(room_tone2(2.25, fan=0.6), 74.2, 0.08)
for k, b in enumerate(np.linspace(74.5, 75.55, 15)): add(ui_tick(1900 + 80 * (k % 3)), b, 0.16, 0.05)
add(buzz(0.6), 75.7, 0.12)
gap(76.38, 76.45, 0.01)
'''
exec(CUES, g)
L, R = g["L"], g["R"]

# ---------- master (same chain as v2) ----------
import subprocess, json, wave
TMP = g["TMP"]; OUT_DIR = g["OUT_DIR"]
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.05) / 1.05
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
raw = os.path.join(TMP, "track-v3-raw.wav")
with wave.open(raw, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
p = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=14:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
m = json.loads(p.stderr[p.stderr.rfind("{"): p.stderr.rfind("}") + 1])
af = ("loudnorm=I=-14:TP=-1.5:LRA=14:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:"
      "measured_thresh={input_thresh}:offset={target_offset}:linear=true").format(**m)
wav_out = os.path.join(OUT_DIR, "era-level-one-v3.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af + ",apad", "-ar", "48000", "-t", str(DUR), wav_out], check=True)
padded = os.path.join(TMP, "track-v3-padded.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav_out, "-af", "apad=whole_len=%d" % N, "-c:a", "pcm_s16le", padded], check=True)
os.replace(padded, wav_out)
print("measured in:", m["input_i"], "LUFS -> wrote", wav_out)
