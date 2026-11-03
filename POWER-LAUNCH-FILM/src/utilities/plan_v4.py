#!/usr/bin/env python3
"""POWER v4 "ATTENTION": the single source of truth (cue sheet) -> src/v4/plan.json.

Everything is on one 74.98 BPM grid (the music bed's tempo): scene starts, per-scene time remaps, VO starts, every cut / pop / caption pop /
whoosh / impact, the meter keys, and the music edit (film beat -> source beat). Scenes reuse the v3/v3.1 choreography through a piecewise-linear
remap (anchors: v3-local time -> v4-local time), so every hard-coded v3 event lands on a v4 beat.
  python3 src/utilities/plan_v4.py            -> src/v4/plan.json   (v4: Chatterbox VO)
  PV=v41 python3 src/utilities/plan_v4.py     -> src/v41/plan.json  (v4.1: the client's ElevenLabs "Odom" trailer read; cold open +4 beats;
                                                 VO placed by speech onset / stressed-word onset, music + SFX hits on ATTENTION / POWER / MOVE / FINAL)"""
import json, os, wave, subprocess
V41 = os.environ.get("PV") == "v41"; X = 4 if V41 else 0            # v4.1 inserts one bar (4 beats) of intro before the drop
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P3 = json.load(open(f"{R}/src/v3/plan.json"))
BPM = 74.98; B = 60.0 / BPM; SRC_PHASE = 0.668          # song beat k is at SRC_PHASE + k*B (measured: tempo 74.98, first beat 0.668 s)
bt = lambda n: round(round(n * B * 24) / 24, 4)           # every cue snapped to the nearest frame (24 fps) so picture and sound land on the same frame
DUR = bt(110 + X)                                      # v4 88.04 s, v4.1 91.25 s

def pl(anchors, x):                                    # piecewise-linear map
    for (a0, b0), (a1, b1) in zip(anchors, anchors[1:]):
        if x <= a1 or (a1, b1) == anchors[-1]: return b0 + (b1 - b0) * (x - a0) / (a1 - a0)
    return anchors[-1][1]
# ---- scenes: (id, v4 start beat, v4 length beats, track, v3 global start, anchors v3-local -> v4-local BEATS)
SCENES = [
 ("v4-open", 0, 22 + X, 0, None, None),
 ("v4-a12", 22 + X, 16, 1, 0.0, [(0, 0), (1.9, 2), (13.9, 9.5), (16.1, 11.5), (16.2, 11.56), (19.8, 14.5), (22.0, 16)]),
 ("v4-a3", 38 + X, 6, 0, 22.0, [(0, 0), (1.0, 1), (2.62, 2), (4.7, 4.5), (5.35, 5.3), (6.0, 6)]),
 ("v4-a4", 44 + X, 16, 1, 28.0, [(0, 0), (2.2, 2), (3.6, 3.5), (5.0, 5), (5.9, 6), (7.4, 7.5), (8.1, 8), (11.0, 11), (16.0, 16)]),
 ("v4-a5", 60 + X, 16, 0, 44.0, [(0, 0), (0.25, 0.5), (0.61, 1), (0.97, 1.5), (1.35, 2), (2.3, 3.5), (2.6, 4), (3.21, 4.5), (3.82, 5), (4.43, 5.5), (5.04, 6), (5.65, 6.9), (5.8, 7), (7.0, 7.5), (13.4, 15.5), (14.0, 16)]),
 ("v4-a6", 76 + X, 12, 1, 58.0, [(0, 0), (3.4, 3), (8.2, 6.5), (8.8, 7), (11.6, 11.5), (12.0, 12)]),
 ("v4-a78", 87.5 + X, 22.5, 0, 70.0, [(0, 0), (2.13, 1.0), (3.9, 2.75), (4.0, 3.0), (5.2, 4.4), (5.25, 4.5), (7.7, 7.5), (8.8, 9.0), (10.1, 10.5), (10.8, 11.5), (13.5, 14.5), (16.4, 17.5), (19.4, 21.5), (20.0, 22.5)]),
]
scenes = []
for sid, sb, lb, tr, v3s, anc in SCENES:
    d = dict(id=sid, start=bt(sb), dur=bt(lb), track=tr)
    if anc: d.update(v3start=v3s, remap=[[a, bt(b)] for a, b in anc])
    scenes.append(d)
SC = {s["id"]: s for s in scenes}
def G(t3):                                             # v3 global time -> v4 global time
    for s in scenes[1:]:
        v3s = s["v3start"]; v3e = v3s + s["remap"][-1][0]
        if t3 <= v3e + 1e-9 or s is scenes[-1]: return round(s["start"] + pl(s["remap"], t3 - v3s), 4)
def Ginv(t4):
    for s in scenes[1:]:
        if t4 <= s["start"] + s["dur"] + 1e-9 or s is scenes[-1]:
            inv = [[b, a] for a, b in s["remap"]]; return round(s["v3start"] + pl(inv, t4 - s["start"]), 4)
# ---- VO placements (beats); durations filled from the selected takes when present
VOB = {"v4_01": 0.5, "v4_02": 2.5, "v4_03": 4.5, "v4_04": 7.5, "v4_05": 12, "v4_06": 15, "v4_07": 20.25, "v4_08": 22.5, "v4_09": 25.5, "v4_10": 28,
       "v4_11": 31.5, "v4_12": 33.75, "v4_13": 40, "v4_14": 45.5, "v4_15": 49, "v4_16": 61.25, "v4_17": 67, "v4_18": 77, "v4_19": 79.5, "v4_20": 83,
       "v4_21": 88.25, "v4_22": 99, "v4_23": 102}
LINES = dict(json.load(open(f"{R}/src/audio/vo_lines_v4.json")))
SECTION = {**{k: "cold-open" for k in ("v4_01", "v4_02", "v4_03", "v4_04", "v4_05", "v4_06", "v4_07")}, **{k: "low-power" for k in ("v4_08", "v4_09", "v4_10", "v4_11", "v4_12")},
           "v4_13": "power-on", "v4_14": "editing", "v4_15": "editing", "v4_16": "motion", "v4_17": "motion", "v4_18": "growth", "v4_19": "growth", "v4_20": "growth",
           "v4_21": "callback", "v4_22": "full-power", "v4_23": "full-power"}
def wav_dur(p):
    if not os.path.exists(p): return None
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout.strip()
    return float(r) if r else None
vo = {}; vo_meta = {}
if not V41:
    for k, b in VOB.items():
        d = wav_dur(f"{R}/production/voiceover/chatterbox-v4/processed/vo_{k}.flac") or 0.42 * len(LINES[k].split()) + 0.4
        vo[k] = [bt(b), round(d, 3), LINES[k].replace("...", "…"), SECTION[k]]; vo_meta[k] = dict(onset=0.0, speech=d - 0.3, duck=-9.0)
    TAIL = 0.3
else:
    OD = json.load(open(f"{R}/production/voiceover/elevenlabs-odom/odom-lines.json"))
    # targets: ("on", beat) = speech onset on that beat; ("key", beat) = the stressed word lands on that beat (frame-snapped)
    TGT = {"v4_01": ("on", 0.5), "v4_02": ("on", 4), "v4_03": ("on", 7), "v4_04": ("on", 11), "v4_05": ("on", 15), "v4_06": ("key", 22), "v4_07": ("on", 24.25),
           "v4_08": ("on", 27.5), "v4_09": ("on", 31), "v4_10": ("on", 33), "v4_11": ("on", 36), "v4_12": ("on", 38.5), "v4_13": ("key", 44), "v4_14": ("on", 49.5),
           "v4_15": ("on", 53), "v4_16": ("key", 65.5), "v4_17": ("on", 71), "v4_18": ("on", 81), "v4_19": ("on", 83.5), "v4_20": ("key", 89), "v4_21": ("on", 92),
           "v4_22": ("on", 103), "v4_23": ("on", 106)}
    EPIC = {"v4_06", "v4_13", "v4_16", "v4_20", "v4_22"}
    for k, (mode, b) in TGT.items():
        o = OD[k]; st = bt(b) - (o["key"]["at"] if mode == "key" else o["onset"])
        vo[k] = [round(st, 4), o["dur"], LINES[k].replace("...", "…"), SECTION[k]]
        vo_meta[k] = dict(onset=o["onset"], speech=o["speech"], whisper=o["whisper"], key=o["key"], keyAt=(round(st + o["key"]["at"], 4) if o["key"] else None),
                          duck=(-20.0 if o["whisper"] else (-5.0 if k in EPIC else -9.0)), words=o.get("words"))
    TAIL = 0.14
order = sorted(vo, key=lambda k: vo[k][0]); warn = []
for a, b_ in zip(order, order[1:]):
    if vo[a][0] + vo[a][1] - TAIL > vo[b_][0] + vo_meta[b_]["onset"] - 0.02: warn.append(f"{a} ends {vo[a][0] + vo[a][1]:.2f} > next {b_} onset {vo[b_][0] + vo_meta[b_]['onset']:.2f}")
# the captions inside reused scenes read VO ids in *v3 time* (they are remapped like every other position)
on_ = lambda k: vo[k][0] + vo_meta[k]["onset"]
vo_v3time = {"v3_07": [Ginv(on_("v4_14")), vo_meta["v4_14"]["speech"] * 0.8, vo["v4_14"][2]], "v3_08": [Ginv(on_("v4_15")), vo_meta["v4_15"]["speech"] * 0.8, vo["v4_15"][2]]}
# ---- meter (v3 keys remapped); hidden in the cold open
mk = [[round(G(t), 3) if t > 0 else bt(22 + X), p] for t, p in P3["meter"]["keys"] if t < 90]
mk = [[0.0, 3]] + mk + [[DUR, 100]]
meter = dict(keys=mk, eases=["none"] + P3["meter"]["eases"] + ["none"], big=[[round(G(a), 3), round(G(b), 3)] for a, b in P3["meter"]["big"]],
             corner=[[round(G(a), 3), round(G(b), 3)] for a, b in P3["meter"]["corner"]], lowBlink=[round(G(P3["meter"]["lowBlink"][0]), 3), round(G(P3["meter"]["lowBlink"][1]), 3)],
             ticks=[round(G(t), 3) for t in P3["meter"]["ticks"]], end=DUR)
# ---- the cold open (native v4): shots on the grid. kind: img|vid ; src ; media start for video ; object-position ; stamp
OPEN = [
 (0, 2, "img", "assets/founders/img/apple-garage.jpg", 0, "50% 55%", "1976 · LOS ALTOS, CA"),
 (2, 2.5, "img", "assets/historical/commons/apple-1-1976-chm-CCBYSA4.jpg", 0, "50% 50%", ""),
 (2.5, 4.5, "img", "assets/founders/img/zuck-2005.jpg", 0, "50% 30%", "2004 · HARVARD"),
 (4.5, 6, "img", "assets/historical/commons/falcon1-flight4-2008-CCBYSA3.jpg", 0, "50% 50%", "FALCON 1 · 2006–2008"),
 (6, 7.5, "vid", "assets/founders/video/nasa-pace-engine.mp4", 1.0, "50% 50%", ""),
 # 7.5-10: the question on black
 (10, 10.5, "vid", "assets/founders/video/nasa-pace-liftoff.mp4", 3.2, "50% 60%", ""),
 (10.5, 11, "img", "assets/founders/img/jobs-iphone-2007-b.jpg", 0, "50% 35%", ""),
 (11, 11.5, "img", "assets/founders/img/gates-2014.jpg", 0, "50% 25%", ""),
 (11.5, 12, "img", "assets/founders/img/zuck-f8-2008-a.jpg", 0, "50% 35%", ""),
 (12, 12.5, "img", "assets/founders/img/bezos-2005.jpg", 0, "50% 30%", ""),
 (12.5, 13, "img", "assets/founders/img/musk-press.jpg", 0, "50% 35%", ""),
 (13, 13.5, "img", "assets/founders/img/google-first-server.jpg", 0, "50% 50%", ""),
 (13.5, 14, "vid", "assets/founders/video/nasa-pace-engine.mp4", 11.0, "50% 50%", ""),
 (14, 14.5, "img", "assets/founders/img/jobs-leopard-2008.jpg", 0, "50% 35%", ""),
 (14.5, 15, "img", "assets/founders/img/zuck-f8-2008-b.jpg", 0, "50% 35%", ""),
 (15, 15.5, "img", "assets/founders/img/bezos-robotcoop-2005.jpg", 0, "50% 35%", ""),
 (15.5, 16, "img", "assets/founders/img/musk-2019.jpg", 0, "50% 30%", ""),
 (16, 17, "vid", "assets/founders/video/nasa-pace-flame.mp4", 1.5, "50% 55%", ""),
 (17, 17.5, "img", "assets/founders/img/jobs-gates-2007.jpg", 0, "50% 40%", ""),
 (17.5, 19.5, "vid", "assets/founders/video/landing.mp4", 15.6, "50% 55%", ""),
 (19.5, 20, "img", "assets/founders/img/apple-1-2019.jpg", 0, "50% 50%", ""),
]
if V41:   # the intro is one bar longer (trailer read is slower): intro shots stretched to 14 beats, montage +4 beats
    OPEN = [
     (0, 3, "img", "assets/founders/img/apple-garage.jpg", 0, "50% 55%", "1976 · LOS ALTOS, CA"),
     (3, 4, "img", "assets/historical/commons/apple-1-1976-chm-CCBYSA4.jpg", 0, "50% 50%", ""),
     (4, 7, "img", "assets/founders/img/zuck-2005.jpg", 0, "50% 30%", "2004 · HARVARD"),
     (7, 9, "img", "assets/historical/commons/falcon1-flight4-2008-CCBYSA3.jpg", 0, "50% 50%", "FALCON 1 · 2006–2008"),
     (9, 11, "vid", "assets/founders/video/nasa-pace-engine.mp4", 1.0, "50% 50%", ""),
    ] + [(a + 4, b + 4, k, s_, ms, pos, st) for a, b, k, s_, ms, pos, st in OPEN if a >= 10]
VPOS = {"apple-garage": "28% 55%", "jobs-iphone-2007-b": "36% 40%", "zuck-f8-2008-a": "88% 45%", "zuck-f8-2008-b": "76% 40%", "bezos-robotcoop-2005": "45% 40%",
        "jobs-leopard-2008": "44% 40%", "jobs-gates-2007": "58% 40%", "google-first-server": "45% 50%", "musk-press": "50% 40%"}
shots = [dict(t0=bt(a), t1=bt(b), kind=k, src=s, ms=ms, pos=pos, vpos=VPOS.get(os.path.basename(s).rsplit(".", 1)[0], pos), stamp=st) for a, b, k, s, ms, pos, st in OPEN]
QWORDS = [("WHAT", 7.5), ("DO", 8.0), ("THEY", 8.25), ("ALL", 8.5), ("HAVE", 9.0), ("IN", 9.25), ("COMMON?", 9.5)]
QB = 11 if V41 else 7.5
qw = [[w, round(round((vo["v4_04"][0] + at) * 24) / 24, 4)] for w, at in vo_meta["v4_04"]["words"]] if V41 else [[w, bt(b)] for w, b in QWORDS]   # pops on the spoken words
open_cues = dict(shots=shots, q=qw, qout=bt(10 + X), title=bt(20 + X), titleOut=bt(22 + X) - 0.05, drop=bt(10 + X), stop=bt(20 + X), flashes=[bt(b + X) for b in (12, 14, 16, 18)])
# ---- music edit: (film beat start, film beat end, source beat at film start, treatment)
MUSIC = [
 (0, 20, 0, "dry"),               # intro keys 0-8.0, DROP at film beat 10 (= source bar 2 beat 3)
 (20, 20.6, 20, "tapestop"),      # hard stop: tape-stop on the beat
 (22, 37, 161, "lowpass"),        # LOW POWER: the outro keys, far away (LP 700 Hz, -12 dB), out by 29.6
 (39, 88, 48, "dry"),             # POWER ON drop at film beat 39 = source bar 12 downbeat (re-entry after the break) ... through GROWTH
 (88, 92, 120, "sweep"),          # callback: filtered break, opening up into the drop
 (92, 95.5, 124, "dry"),          # FULL POWER drop at film beat 92 = source bar 31 downbeat
 (95.5, 99, 161, "lowpass"),      # logo forms in near-silence (keys), sonic logo at 98
 (99, 110, 144, "dry-fadeout"),   # end lines on the beat (source re-entry after the bar-35 break), fade 108.5-110
]
if V41:
    MUSIC = [
     (0, 8, 0, "dry"), (8, 12, 4, "dry"),      # intro keys: bars 0-1, then bar 1 again (one extra bar for the slower trailer read)
     (12, 24, 8, "dry"),                       # build + DROP at film beat 14 (= source bar 2 beat 3) ... montage to the stop
     (24, 24.6, 20, "tapestop"),
     (26, 41, 161, "lowpass"),
     (43, 92, 48, "dry"),                      # POWER ON drop at film beat 43
     (92, 96, 120, "sweep"),
     (96, 99.5, 124, "dry"),                   # FULL POWER drop at film beat 96
     (99.5, 103, 161, "lowpass"),
     (103, 114, 144, "dry-fadeout"),
    ]
music = [dict(f0=bt(a), f1=bt(b), s0=round(SRC_PHASE + c * B, 4), fx=fx) for a, b, c, fx in MUSIC]
# ---- SFX cue list (every on-screen pop / cut / move gets a sound). t in v4 seconds.
sfx = []
def S(t, kind, g=1.0, pan=0.0, **kw): sfx.append(dict(t=round(t, 4), kind=kind, g=g, pan=pan, **kw))
# cold open
for sh in shots:
    if sh["t0"] < bt(QB): S(sh["t0"], "shutter", 0.55, -0.15); S(sh["t0"] + 0.02, "gate", 0.35)
for w, t in open_cues["q"]: S(t, "pop", 0.45, 0.1)
S(bt(QB), "riser", 0.5, dur=bt(10 + X) - bt(QB)); S(bt(10 + X), "impact", 1.0); S(bt(10 + X), "boom", 0.7)
for sh in shots:
    if bt(10 + X) < sh["t0"] < bt(20 + X): S(sh["t0"] - 0.06, "whoosh_s", 0.32, (sum(map(ord, sh["src"])) % 7 - 3) / 6.0)
for t in open_cues["flashes"]: S(t, "flash", 0.35)
S(bt(18 + X), "boom", 0.9); S(bt(18 + X), "impact", 0.6)                             # rocket touchdown (v4.1: = "pay ATTENTION")
S(bt(20 + X), "tapestop_hit", 1.0); S(bt(20 + X), "impact", 0.9); S(bt(20 + X), "boom", 0.6)    # ATTENTION BUILT EMPIRES
# LOW POWER (v3 events remapped)
S(G(1.0), "tick", 0.5)
for k in range(1, 12): S(G(1.0) + k * 1.0, "tick", 0.22)
def jsrand(seed):
    s = [seed]
    def r(): s[0] = (s[0] * 1103515245 + 12345) & 0x7fffffff; return s[0] / 0x7fffffff
    return r
r = jsrand(31)
for i in range(12): S(G(1.9 + i * 0.32 + r() * 0.2), "crt_on", 0.32, (i % 4 - 1.5) * 0.25)
S(G(13.9), "whoosh_s", 0.3); S(G(15.82), "crt_off", 0.6)
for k in range(12): S(G(16.2 + k * (3.6 / 12)), "crt_off", 0.42, ((k * 7) % 12 / 12 - 0.5) * 0.8)
# POWER ON
S(G(22.2), "blip", 0.3); S(G(22.95), "click", 0.6); S(G(23.0), "boom", 0.6); S(G(23.0), "impact", 0.8); S(G(23.0), "zaps", 0.45, dur=1.6)
S(G(24.62), "impact", 0.7); S(G(27.3), "whoosh", 0.45)
# EDITING
for c in P3["cuts"]: S(G(c), "snip", 0.42, 0.1)
S(G(P3["colour"]), "swipe", 0.35); S(G(P3["split"]) - 0.2, "whoosh", 0.38); S(G(39.25), "pop", 0.3, 0.4); S(G(39.45), "pop", 0.3, 0.55)
capwords = []
for vid in ("v3_07", "v3_08"):
    st, du, text = vo_v3time[vid]; words = text.replace("…", "").split()
    for i, w in enumerate(words): t = G(st + du * (i / len(words)) * 0.92); capwords.append(t); S(t, "cap_tick", 0.16, 0.0)
# MOTION
for t in (44.25, 44.61, 44.97): S(G(t), "slam", 0.55); S(G(t) - 0.12, "whoosh_s", 0.25)
for t in (46.6, 47.21, 47.82, 48.43, 49.04): S(G(t), "snip", 0.4); S(G(t) - 0.08, "whoosh_s", 0.25)
S(G(49.8) - 0.8, "riser", 0.35, dur=0.8); S(G(49.8), "boom", 0.6); S(G(49.8), "drone", 0.3, dur=G(57.4) - G(49.8))
# GROWTH
for k in range(5): S(G(58.7 + k * 0.18), "pop", 0.3, -0.6 + 0.3 * k)
for k in range(6): S(G(60.4 + k * 0.32), "zap", 0.3, -0.6 + 0.24 * k); S(G(61.0 + k * 0.32), "blip", 0.18)
S(G(66.2), "whoosh", 0.3); S(G(66.8) - 1.6, "riser", 0.25, dur=1.6)
# CALLBACK + FULL POWER
T8 = P3["T8"]
S(G(T8["dot"]), "ping", 0.35); S(G(73.9), "whine", 0.7, dur=G(T8["reignite"]) - G(73.9)); S(G(T8["dot"]) + 0.2, "heartbeat", 0.4, dur=G(73.9) - G(T8["dot"]))
S(G(T8["reignite"]), "impact", 1.0); S(G(T8["reignite"]), "boom", 0.6)
for i in range(12): S(G(T8["reignite"]) + (i % 3) / 24, "crt_on", 0.12, (i % 4 - 1.5) * 0.3)
S(G(T8["reignite"]) + 0.2, "riser", 0.3, dur=G(T8["flood"]) - G(T8["reignite"]) + 0.3)
S(G(T8["flood"]) + 0.4, "boom", 0.75); S(G(T8["flood"]) + 0.4, "impact", 0.6)
S(G(T8["mark"]), "whine", 0.45, dur=G(T8["dotland"]) - G(T8["mark"]))
S(G(T8["dotland"]), "sonic_logo", 0.9)
S(G(T8["l1"]), "pop", 0.3); S(G(T8["l2"]), "pop", 0.3); S(G(T8["endcard"]), "pop", 0.3)
if V41:   # accents on the client's stressed words (POWER / MOVE / FINAL; ATTENTION already = touchdown boom)
    for k, g in (("v4_13", 0.55), ("v4_16", 0.45), ("v4_20", 0.7)):
        t = vo_meta[k]["keyAt"]; S(t, "impact", g); S(t - 0.35, "whoosh_s", 0.3)
    S(vo_meta["v4_20"]["keyAt"], "boom", 0.5)
sfx.sort(key=lambda e: e["t"])
plan = dict(version="v4.1" if V41 else "v4", vo_meta=vo_meta, bpm=BPM, beat=B, dur=DUR, scenes=scenes, vo=vo, vo_v3time=vo_v3time, meter=meter, open=open_cues, music=music, sfx=sfx,
            T8v4={k: G(v) for k, v in T8.items()}, spark=[], knight=[-1, -1], drops=[bt(10 + X), bt(39 + X), bt(92 + X)], stop=bt(20 + X), capwords=capwords, warnings=warn)
OUTP = f"{R}/src/v41" if V41 else f"{R}/src/v4"
os.makedirs(OUTP, exist_ok=True); json.dump(plan, open(f"{OUTP}/plan.json", "w"), indent=1)
print("plan", plan["version"], DUR, "s;", len(sfx), "sfx cues;", len(shots), "open shots; drops", plan["drops"])
for w in warn: print("WARN", w)
