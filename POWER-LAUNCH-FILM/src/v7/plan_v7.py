#!/usr/bin/env python3
"""POWER v7 cue sheet: the single source of truth for picture, captions, SFX and the swappable creator-clip SLOTS.
Reads src/v7/words.json (align_v7.py) and writes src/v7/plan.json. build_v7.py turns it into formats/v7.html, make_mix_v7.py into the mix.

CREATOR SLOTS: set "path" (project-relative, e.g. "assets/v7/slots/mrbeast.mp4") and "in" (source in-point, s) in src/v7/slots.json.
Empty path -> the fallback (name card / stock) renders. Then re-run: python3 src/v7/plan_v7.py && bash render-master.sh preview7."""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = lambda *p: os.path.join(ROOT, *p)
WORDS = json.load(open(P("src/v7/words.json")))
DUR = 78.25            # VO 76.75 s + ~1.5 s end card
F = "assets/footage/"
R = "assets/v7/client/"
def wt(i): return WORDS[i]["t0"]

# ---------------- creator slots (empty path = fallback) ----------------
SLOT_DEFAULTS = {
  "mrbeast_a": {"t0": 21.95, "t1": 23.55, "line": "MrBeast's leaked production guide", "fallback": "name card (silhouette polaroid + 'MrBeast's' serif)"},
  "casey_a":   {"t0": 38.30, "t1": 39.45, "line": "Casey Neistat posted a vlog", "fallback": "name card (silhouette polaroid + 'Casey Neistat' serif)"},
  "casey_b":   {"t0": 42.10, "t1": 44.90, "line": "and he cut every dead moment out of every one", "fallback": "stock jump-cut vlog montage (Mixkit)", "jumpcuts": True},
  "hormozi_a": {"t0": 54.95, "t1": 56.35, "line": "Alex Hormozi films", "fallback": "name card (silhouette polaroid + 'Alex Hormozi' serif)"},
  "hormozi_b": {"t0": 56.35, "t1": 57.30, "line": "one long video", "fallback": "stock podcast shot (Mixkit 44028) + long-recording bar"},
  "casey_c":   {"t0": 44.90, "t1": 46.56, "line": "That pace turned a daily", "fallback": "stock street crowd (Mixkit 4401)", "jumpcuts": True},
  "casey_d":   {"t0": 36.10, "t1": 37.00, "line": "is a second they (cutting-the-silence jump cuts)", "fallback": "stock phone shot (Mixkit 4911)", "jumpcuts": True},
}
sp = P("src/v7/slots.json")
user = json.load(open(sp)) if os.path.exists(sp) else {}
SLOTS = {}
for k, d in SLOT_DEFAULTS.items():
    u = user.get(k, {}); SLOTS[k] = dict(d, path=u.get("path", ""), **{"in": float(u.get("in", 0.0))}, grade=u.get("grade", "bw2warm"), pos=u.get("pos", "50% 40%"), layout=u.get("layout", "full"), picks=u.get("picks", []), source=u.get("source", ""))
json.dump({k: {kk: v[kk] for kk in ("path", "in", "grade", "pos", "layout", "picks", "source")} for k, v in SLOTS.items()}, open(sp, "w"), indent=1)
def slot_on(k): return (bool(SLOTS[k]["path"]) and os.path.exists(P(SLOTS[k]["path"]))) or (bool(SLOTS[k]["picks"]) and all(os.path.exists(P(x["path"])) for x in SLOTS[k]["picks"]))
def picks_shots(k, cuts, grades=("bw", "warm")):
    pk = SLOTS[k]["picks"]
    for j in range(len(cuts) - 1):
        x = pk[j % len(pk)]
        V(cuts[j], cuts[j + 1], x["path"], x.get("in", 0.0), x.get("grade", grades[j % 2]), x.get("move", "none" if SLOTS[k].get("jumpcuts") else "push"), x.get("pos", "50% 40%"), "flash" if j == 0 else "cut", punch=[(cuts[j] + cuts[j + 1]) / 2] if j % 2 else [], tag="slot:" + k, layout=x.get("layout", "full"))

# ---------------- base picture: V = video shot, G = graphic scene ----------------
# V: src, media start, grade (bw|warm|cool|raw|dim|bw2warm|warm2bw), move (push|pull|panl|panr|none), object-position, transition in (cut|whip|flash|smear|vwhip)
shots, scenes, overlays = [], [], []
def fq(t): return round(round(t * 24) / 24 + 0.0001, 4)   # frame-exact boundary (HyperFrames floors clip windows to frames: +0.0001 keeps floor on the frame)
def V(t0, t1, src, ms, grade="warm", move="push", pos="50% 50%", tr="cut", punch=(), layout="full", tag=None, cells=None, rot=0):
    t0, t1 = fq(t0), fq(t1); cells = [(c, fq(ct)) for c, ct in (cells or [])]
    shots.append(dict(t0=t0, t1=t1, src=src, ms=ms, grade=grade, move=move, pos=pos, tr=tr, punch=list(punch), layout=layout, tag=tag, cells=cells or [], rot=rot))
def G(t0, t1, kind, tr="cut", cap="mid", ink=False, **kw):
    t0, t1 = fq(t0), fq(t1)
    scenes.append(dict(t0=t0, t1=t1, kind=kind, tr=tr, cap=cap, ink=ink, **kw))
def O(t0, t1, kind, **kw): overlays.append(dict(t0=fq(t0), t1=fq(t1), kind=kind, **kw))

# 1 HOOK
V(0.00, 0.54, F + "v3/mk-34469-street-vlog.mp4", 1.0, "bw", "push", "50% 40%")
V(0.54, 1.06, F + "v52/mk-8784.mp4", 2.0, "warm", "push", "50% 45%", "flash", punch=[0.78])
V(1.06, 1.52, F + "v3/mk-46352-outdoor-vlog.mp4", 2.0, "warm", "panr", "50% 40%")
V(1.52, 2.20, F + "v3/mk-41290-vlogger-vertical.mp4", 1.0, "bw", "push", "50% 30%", "whip")
V(2.20, 2.76, F + "v3/mk-34477-studio-setup.mp4", 2.5, "warm", "push", "50% 50%", "cut", punch=[2.48])
V(2.76, 4.04, F + "v3/mk-42323-influencer-vertical.mp4", 3.0, "dim", "push", "50% 30%", "flash")
G(4.04, 5.22, "collage", "whip", ink=True, pics=["st01", "st02", "st05", "st03", "st06"], times=[4.04, 4.25, 4.4, 4.78, 5.0])
V(5.22, 6.48, F + "v52/mk-21364.mp4", 4.0, "warm", "push", "50% 45%", "cut", punch=[5.62, 6.06])
V(6.48, 7.58, F + "v52/mk-48305.mp4", 0.6, "raw", "push", "50% 50%", "flash")
O(6.48, 7.58, "counter")
# 2 AUTHORITY + THREE MOVES
V(7.58, 9.10, None, 0, "bw", "push", tr="whip", layout="grid4", tag="ref", cells=[(R + "ref-029.mp4", 7.58), (R + "ref-096.mp4", 7.70), (R + "ref-125.mp4", wt(25)), (R + "ref-128.mp4", 7.95)])
G(9.10, 10.95, "collage", "smear", ink=True, pics=["st07", "st08", "st09", "st04"], times=[9.1, 9.44, 9.68, 9.92], tape=True)
V(10.95, wt(38), R + "ref-103.mp4", 0.0, "raw", "push", "50% 50%", "flash", layout="card", tag="ref", rot=2)
G(wt(38), 13.42, "panel", "cut", cap="low", on=[], appear=wt(38), title=None)
G(13.42, 16.10, "wall", "whip", pics=["st01", "st07", "st02", "st09", "st05", "st11", "st03", "st08", "st06", "st10", "st04", "st14", "st20", "st22", "st23"],
  flips=[wt(i) for i in range(43, 50)])
# 3 MOVE 1: HOOK
G(16.10, 17.80, "chapter", "flash", cap="low", n="1.", title="The Hook", flip=0, at=wt(53), on=[], tn=wt(50))
V(17.80, 19.28, F + "v52/mk-47911.mp4", 3.0, "bw", "push", "50% 50%", "cut")
O(17.80, 19.28, "stopwatch", tick=wt(57) + 0.12)
G(19.28, 21.95, "retention", "whip", cap="low")
if slot_on("mrbeast_a"): V(21.95, 23.55, SLOTS["mrbeast_a"]["path"], SLOTS["mrbeast_a"]["in"], SLOTS["mrbeast_a"]["grade"], "push", SLOTS["mrbeast_a"]["pos"], "flash", tag="slot:mrbeast_a")
else: G(21.95, 23.55, "namecard", "flash", label="MRBEAST", rot=-4, x=0.5)
G(23.55, 27.72, "doc", "smear", cap="low", ink=True, hl=[wt(i) for i in range(76, 88)] + [WORDS[87]["t1"]])
V(27.72, 29.25, F + "v52/mk-48288.mp4", 1.5, "bw", "push", "50% 50%", "flash", punch=[wt(90)])
G(29.25, 30.25, "budget", "cut", cap="low", strike=wt(93))
G(30.25, 31.95, "minute", "flash")
# 4 MOVE 2: CUT
G(31.95, 33.25, "chapter", "whip", cap="low", n="2.", title="The Cut", flip=1, at=wt(99), on=[0], tn=wt(97))
G(33.25, 34.35, "silence", "cut", flat=wt(101))
G(34.35, 36.10, "timeline", "smear", cap="low", cuts=[wt(104), wt(106)])
if slot_on("casey_d"): picks_shots("casey_d", [36.10, wt(110), 37.00], ("warm", "bw"))
else: V(36.10, 37.00, F + "v52/mk-4911.mp4", 3.0, "warm", "push", "50% 50%", "cut")
V(37.00, 38.30, F + "v52/mk-13168.mp4", 5.0, "bw", "panl", "50% 40%", "vwhip", punch=[wt(113)])
if slot_on("casey_a"): V(38.30, 39.45, SLOTS["casey_a"]["path"], SLOTS["casey_a"]["in"], SLOTS["casey_a"]["grade"], "push", SLOTS["casey_a"]["pos"], "flash", tag="slot:casey_a", layout=SLOTS["casey_a"]["layout"], rot=-3)
else: G(38.30, 39.45, "namecard", "flash", label="CASEY NEISTAT", rot=3, x=0.5)
G(39.45, 42.10, "calendar", "whip", cap="mid", t365=wt(127))
if slot_on("casey_b"):
    picks_shots("casey_b", [42.10, wt(130), wt(131), wt(132), wt(133), wt(134), wt(135), wt(136), wt(137), 44.90])
else:
    J = [(42.10, F + "v3/mk-34469-street-vlog.mp4", 3.0, "bw"), (wt(130), F + "v3/mk-46352-outdoor-vlog.mp4", 4.5, "warm"), (wt(131), F + "v3/mk-34469-street-vlog.mp4", 4.3, "bw"),
         (wt(132), F + "v3/mk-41290-vlogger-vertical.mp4", 4.0, "warm"), (wt(133), F + "v3/mk-42323-influencer-vertical.mp4", 4.5, "bw"), (wt(134), F + "v3/mk-46352-outdoor-vlog.mp4", 6.0, "warm"),
         (wt(135), F + "v52/mk-8784.mp4", 6.0, "bw"), (wt(136), F + "v3/mk-34469-street-vlog.mp4", 5.6, "warm"), (wt(137), F + "v3/mk-42323-influencer-vertical.mp4", 6.4, "bw")]
    for k, (a, src, ms, gr) in enumerate(J):
        b = J[k + 1][0] if k + 1 < len(J) else 44.90
        V(a, b, src, ms, gr, "none", "50% 32%" if "vertical" in src else "50% 42%", "cut" if k else "flash", punch=[(a + b) / 2] if k % 2 else [])
if slot_on("casey_c"): picks_shots("casey_c", [44.90, wt(140), 46.56], ("warm", "bw"))
else: V(44.90, 46.56, F + "v52/mk-4401.mp4", 3.0, "warm", "push", "50% 50%", "whip")
G(46.56, 48.55, "genre", "flash")
# 5 MOVE 3: MULTIPLIER
G(48.55, 50.65, "chapter", "whip", cap="low", n="3.", title="The Multiplier", flip=2, at=wt(151), on=[0, 1], tn=wt(148))
V(50.65, 52.62, F + "v3/mk-44048-podcast-talk.mp4", 4.0, "warm", "push", "50% 45%", "cut", layout="framed")
G(52.62, 54.95, "grid50", "flash", burst=wt(157), second=wt(160))
if slot_on("hormozi_a"): V(54.95, 56.35, SLOTS["hormozi_a"]["path"], SLOTS["hormozi_a"]["in"], SLOTS["hormozi_a"]["grade"], "push", SLOTS["hormozi_a"]["pos"], "flash", tag="slot:hormozi_a")
else: G(54.95, 56.35, "namecard", "flash", label="ALEX HORMOZI", rot=-3, x=0.5)
if slot_on("hormozi_b"): V(56.35, 57.30, SLOTS["hormozi_b"]["path"], SLOTS["hormozi_b"]["in"], SLOTS["hormozi_b"]["grade"], "push", SLOTS["hormozi_b"]["pos"], "cut", tag="slot:hormozi_b")
else: V(56.35, 57.30, F + "v3/mk-44028-podcast-2.mp4", 2.0, "warm", "push", "50% 40%", "cut")
O(56.35, 57.30, "longbar")
G(57.30, 60.95, "split", "smear", cap="low", split=wt(173), more=wt(174), plat=wt(179))
V(60.95, wt(183), R + "ref-141.mp4", 0.0, "cool", "push", "50% 50%", "whip", layout="card", tag="ref", rot=-2)
V(wt(183), 63.70, F + "v52/mk-49878.mp4", 3.0, "cool", "push", "50% 50%", "flash")
O(wt(183), 63.70, "floaters", start=wt(183))
# 6 TWIST
V(63.70, 66.55, F + "v3/mk-41282-camera-off.mp4", 0.4, "bw", "push", "50% 50%", "flash")
O(63.70, 66.55, "panelglow", times=[wt(187), wt(188), wt(188) + 0.14])
V(66.55, 67.95, F + "v52/mk-41273.mp4", 3.0, "warm", "push", "60% 50%", "smear", punch=[wt(199)])
V(67.95, wt(204), F + "v52/mk-24063.mp4", 8.0, "cool", "push", "50% 45%", "whip")
V(wt(204), wt(207), R + "ref-054.mp4", 0.0, "warm", "push", "50% 50%", "cut", layout="card", tag="ref", rot=-2)
V(wt(207), wt(210), R + "ref-090.mp4", 0.0, "bw", "push", "50% 50%", "cut", layout="card", tag="ref", rot=2)
V(wt(210), 71.62, F + "v52/mk-48010.mp4", 4.0, "warm2bw", "push", "50% 50%", "cut")
O(67.95, 71.62, "clock")
# 7 PITCH (POWER's own portfolio) + END
V(71.62, 71.96, F + "v31/robert-edit.mp4", 5.0, "raw", "push", "50% 40%", "flash")
V(71.96, 72.20, F + "v31/luke-edit.mp4", 2.0, "raw", "push", "50% 30%", "cut")
V(72.20, 72.44, F + "v31/iman-edit.mp4", 4.0, "raw", "push", "50% 35%", "cut")
V(72.44, 73.26, F + "v31/chess-3d.mp4", 4.0, "dim", "push", "50% 50%", "flash")
V(73.26, 74.14, F + "v31/level-complex.mp4", 4.0, "raw", "push", "50% 40%", "whip")
V(74.14, 75.12, F + "v31/mg-youtube-3d.mp4", 2.0, "raw", "push", "50% 50%", "whip")
V(75.12, 75.80, F + "v31/podcast-neon.mp4", 3.0, "raw", "push", "50% 35%", "whip")
G(75.80, DUR, "endcard", "flash", cap="end", on=wt(223))
O(16.10, 71.62, "hud", flips=[wt(53), wt(99), wt(151)])

# ---------------- v7.1 (PV=v71): second pass, many more lifted reference shots (src/v7/ref_pool71.json, assets/v7/client/r71-*) ----------------
V71 = os.environ.get("PV") in ("v71", "v72")
if V71:
    R1 = "assets/v7/client/r71-"
    def drop(lst, t0): 
        k = [i for i, x in enumerate(lst) if abs(x["t0"] - fq(t0)) < 0.01]; assert k, ("no element at", t0); return lst.pop(k[0])
    def card(t0, t1, i, grade="bw", rot=2, tr="cut", ms=0.0): V(t0, t1, R1 + f"{i:03d}.mp4", ms, grade, "push", "50% 50%", tr, layout="card", tag="ref", rot=rot)
    # A: dim backdrop behind "better" -> Social Network close-up
    o = drop(shots, 2.76); V(2.76, 4.04, R1 + "063.mp4", 0.0, "dim", "push", "50% 50%", "flash", tag="ref")
    cg = [x for x in scenes if abs(x["t0"] - fq(4.04)) < 0.01][0]; cg["tr"] = "flash"; cg["t0"] = fq(4.04 - 1 / 24)   # collage covers the one-frame hold of the very dark backdrop (read as a black frame)
    # B: "almost never decides" -> three founder archival cards, cut on the words
    drop(shots, 5.22); card(5.22, wt(19), 116, "bw", -2); card(wt(19), wt(20), 143, "warm", 3); card(wt(20), 6.48, 92, "bw", -2)
    # C: "figured this out years ago" -> founder archival polaroids (stills lifted from the references)
    c = [x for x in scenes if abs(x["t0"] - fq(9.10)) < 0.01][0]; c["pics"] = ["r71-030", "r71-100", "r71-136", "r71-153"]; c["tag"] = "ref"
    # D: "that actually made it" -> 2x2 grid of film scenes after the channel wall
    w = [x for x in scenes if abs(x["t0"] - fq(13.42)) < 0.01][0]; w["t1"] = fq(wt(46)); w["flips"] = w["flips"][:3]
    V(wt(46), 16.10, None, 0, "bw", "push", tr="smear", layout="grid4", tag="ref", cells=[(R1 + "060.mp4", wt(46)), (R1 + "070.mp4", wt(46) + 0.1), (R1 + "068.mp4", wt(47)), (R1 + "063.mp4", wt(47) + 0.12)])
    # U: "as a creator is" -> Social Network card in the hook montage
    drop(shots, 1.52); card(1.52, 2.20, 60, "bw", -2, "whip")
    # E: "You win or lose the viewer" -> face close-up under the stopwatch
    drop(shots, 17.80); V(17.80, 19.28, R1 + "052.mp4", 0.0, "bw", "push", "50% 40%", "cut", tag="ref")
    # F: "what the video is about" -> screen card after the retention graph
    r = [x for x in scenes if x["kind"] == "retention"][0]; r["t1"] = fq(wt(64)); card(wt(64), 21.95, 84, "cool", -2)
    # G: "Not the stunt" -> fire from the references
    drop(shots, 27.72); V(27.72, 29.25, R1 + "013.mp4", 0.0, "warm2bw", "push", "50% 50%", "flash", punch=[wt(90)], tag="ref")
    # S: "scroll away" -> looking-away card
    sc = [x for x in shots if abs(x["t0"] - fq(37.00)) < 0.01][0]; sc["t1"] = fq(wt(114)); card(wt(114), 38.30, 70, "bw", 3)
    # H: "One video is one shot" -> one framed reference clip
    drop(shots, 50.65); V(50.65, 52.62, R1 + "117.mp4", 0.0, "warm", "push", "50% 45%", "cut", layout="framed", tag="ref")
    # T: "and his team cuts" -> team card before the platform split
    sp = [x for x in scenes if x["kind"] == "split"][0]; sp["t0"] = fq(wt(172)); card(57.30, wt(172), 139, "warm", -2, "smear")
    # I: "everywhere at once" -> 2x2 grid: data screen, warehouse, keyboard, face
    drop(shots, wt(183)); overlays[:] = [x for x in overlays if x["kind"] != "floaters"]
    V(wt(183), 63.70, None, 0, "raw", "push", tr="flash", layout="grid4", tag="ref", cells=[(R1 + "151.mp4", wt(183)), (R1 + "152.mp4", wt(183) + 0.1), (R1 + "090.mp4", wt(184)), (R1 + "113.mp4", wt(184) + 0.12)])
    # J: "have nothing to do with" -> control-panel card inside the camera shot, back to the camera on "the camera"
    cam = [x for x in shots if abs(x["t0"] - fq(63.70)) < 0.01][0]; cam["t1"] = fq(wt(189)); card(wt(189), wt(194), 44, "bw", 2)
    V(wt(194), 66.55, F + "v3/mk-41282-camera-off.mp4", 3.6, "bw", "push", "50% 50%", "cut")
    # K: tired 3 a.m. lines -> late-night film shots
    drop(shots, 67.95); V(67.95, wt(204), R1 + "056.mp4", 0.0, "cool", "push", "50% 50%", "whip", layout="card", tag="ref", rot=-2)
    drop(shots, wt(210)); V(wt(210), 71.62, R1 + "113.mp4", 0.2, "warm2bw", "push", "50% 50%", "cut", layout="card", tag="ref", rot=2)
    shots.sort(key=lambda x: x["t0"]); scenes.sort(key=lambda x: x["t0"])

# ---------------- v7.2 (PV=v72): real MrBeast / Hormozi footage + "exact copy of the references" look ----------------
V72 = os.environ.get("PV") == "v72"
if V72:
    CR = "assets/v7/client/"
    def dropk(lst, kind=None, t0=None):
        for x in list(lst):
            if (kind is None or x.get("kind") == kind) and (t0 is None or abs(x["t0"] - fq(t0)) < 0.01): lst.remove(x); return x
        raise SystemExit(f"v72: nothing to drop {kind} {t0}")
    overlays[:] = [o for o in overlays if o["kind"] not in ("hud", "clock", "longbar", "panelglow")]   # no persistent UI widgets
    for x in shots:
        if x["grade"] == "cool": x["grade"] = "warm"                                                  # no blue/teal tech grade
        if x["src"] and "mk-41273" in x["src"]: x["grade"] = "bw"                                     # neon-blue editor shot -> B&W archival look
    # MrBeast line 21.95-31.95: mostly real MrBeast, cut on the words, intercut with the production-guide page
    dropk(scenes, "namecard", 21.95); dropk(scenes, "doc"); dropk(scenes, "budget"); dropk(scenes, "minute"); dropk(shots, None, 27.72)
    V(21.95, wt(73), CR + "mb1.mp4", 0.3, "bw2warm", "push", "50% 40%", "flash", tag="slot:mrbeast_a")          # MrBeast's leaked production guide
    V(wt(73), wt(76), CR + "mbh.mp4", 0.4, "warm", "push", "50% 45%", "cut", layout="card", rot=-2, tag="slot:mrbeast_a")   # tells his team
    G(wt(76), wt(84), "doc", "smear", cap="mid", ink=True, hl=[wt(i) for i in range(76, 88)] + [WORDS[87]["t1"]])   # the first minute is the most important part
    V(wt(84), wt(88), CR + "mb2.mp4", 0.6, "bw", "push", "50% 40%", "cut", tag="slot:mrbeast_a")              # of the whole video
    V(wt(88), wt(91), "assets/v7/client/r71-013.mp4", 0.0, "warm2bw", "push", "50% 50%", "flash", punch=[wt(90)], tag="ref")   # Not the stunt
    V(wt(91), wt(94), CR + "mb3.mp4", 0.5, "warm", "push", "50% 40%", "whip", tag="slot:mrbeast_a")           # Not the budget
    V(wt(94), 31.95, CR + "mbh.mp4", 3.2, "bw", "push", "50% 45%", "flash", tag="slot:mrbeast_a")             # The first minute (huge words)
    # "silence" over real footage (a mic going quiet) instead of a black waveform panel
    sl = dropk(scenes, "silence"); V(sl["t0"], sl["t1"], "assets/v7/client/r71-092.mp4", 0.0, "bw", "push", "50% 50%", "cut", tag="ref")   # "silence" over a quiet face (reference)
    dropk(shots, None, 2.20); V(2.20, 2.76, "assets/v7/client/r71-084.mp4", 0.0, "warm", "push", "50% 50%", "cut", layout="card", rot=2, tag="ref")   # "try to make" (screen)
    tlx = [x for x in scenes if x["kind"] == "timeline"][0]; tlx["t1"] = fq(wt(106)); tlx["cuts"] = [wt(104)]
    V(wt(106), 36.10, "assets/v7/client/r71-090.mp4", 0.0, "bw", "push", "50% 50%", "cut", layout="card", rot=-2, tag="ref")   # "earn its place" (hands on keys)
    # Hormozi line 54.95-58.38: real Hormozi, cut on the words
    dropk(scenes, "namecard", 54.95); dropk(shots, None, 56.35); dropk(shots, None, 57.30)
    V(54.95, wt(164), CR + "hz1.mp4", 0.5, "warm", "push", "50% 45%", "flash", tag="slot:hormozi_a")         # Alex Hormozi
    V(wt(164), wt(166), CR + "hm1.mp4", 0.3, "bw", "push", "50% 50%", "cut", tag="slot:hormozi_b")           # films one
    V(wt(166), wt(168), CR + "hm1.mp4", 4.0, "bw", "pull", "50% 50%", "cut", tag="slot:hormozi_b")           # long video
    V(wt(168), wt(172), CR + "hz2.mp4", 1.0, "warm", "push", "50% 45%", "whip", tag="slot:hormozi_a")        # and his team cuts
    V(wt(172), wt(174), CR + "hm2.mp4", 0.5, "bw", "push", "50% 50%", "cut", tag="slot:hormozi_b")           # it into
    [x for x in scenes if x["kind"] == "split"][0]["t0"] = fq(wt(174))
    # twist: the switch object full-frame, all three flip on ("Notice all three"), then the camera
    dropk(shots, None, 63.70); G(63.70, wt(189), "panel", "flash", on=[], appear=63.70, flips=[wt(187), wt(188), wt(188) + 0.14])
    # captions centred like the references everywhere (ink on paper surfaces)
    for x in scenes:
        x["cap"] = "end" if x["kind"] == "endcard" else "mid"
        if x["kind"] in ("chapter", "panel", "retention", "timeline", "doc", "collage"): x["ink"] = True
    shots.sort(key=lambda x: x["t0"]); scenes.sort(key=lambda x: x["t0"])

# ---------------- captions ----------------
# chunk = (first, last, {idx: role}); roles: n small sans, s small serif-italic emphasis, B huge sans, S huge serif, N name (large serif)
C = [(0, 1, {1: "S"}), (2, 5, {}), (6, 9, {}), (10, 12, {}), (13, 14, {13: "S"}), (15, 17, {16: "s"}), (18, 20, {}), (21, 23, {22: "B", 23: "B"}),
     (24, 26, {}), (27, 29, {}), (30, 32, {}), (33, 34, {}), (35, 37, {36: "S", 37: "S"}), (38, 40, {40: "s"}), (41, 42, {42: "s"}), (43, 45, {}), (46, 49, {}),
     (50, 53, {53: "s"}), (54, 57, {}), (58, 59, {}), (60, 63, {}), (64, 68, {}),
     (69, 69, {69: "N"}), (70, 72, {}), (73, 75, {}), (76, 78, {77: "s", 78: "s"}), (79, 83, {}), (84, 87, {}),
     (88, 90, {90: "s"}), (91, 93, {93: "s"}), (94, 96, {95: "S", 96: "S"}),
     (97, 99, {}), (100, 101, {101: "S"}), (102, 105, {}), (106, 108, {}), (109, 111, {}), (112, 114, {113: "s", 114: "s"}),
     (115, 116, {115: "N", 116: "N"}), (117, 119, {}), (120, 122, {121: "s"}), (123, 127, {}), (128, 130, {}), (131, 133, {}), (134, 137, {}),
     (138, 140, {}), (141, 143, {}), (144, 147, {147: "S"}),
     (148, 151, {151: "s"}), (152, 153, {}), (154, 156, {}), (157, 158, {157: "S"}), (159, 161, {160: "s"}),
     (162, 163, {162: "N", 163: "N"}), (164, 167, {}), (168, 171, {}), (172, 174, {}), (175, 177, {}), (178, 180, {}), (181, 182, {}), (183, 185, {183: "S"}),
     (186, 188, {}), (189, 191, {}), (192, 195, {195: "s"}), (196, 198, {}), (199, 199, {199: "B"}), (200, 203, {}), (204, 206, {}), (207, 209, {}), (210, 211, {211: "s"}),
     (212, 216, {}), (217, 217, {217: "B"}), (218, 218, {218: "S"}), (219, 219, {219: "S"}), (220, 220, {220: "S"}), (221, 223, {})]
if V72:
    C2 = []
    for a, b, roles in C:
        n = b - a + 1
        if n > 3 and not any(r in "BSN" for r in roles.values()):
            cuts = [a, a + (n + 1) // 2] if n <= 5 else [a, a + 3]
            cuts.append(b + 1)
            for u, v in zip(cuts, cuts[1:]): C2.append((u, v - 1, {k: r for k, r in roles.items() if u <= k < v}))
        else: C2.append((a, b, roles))
    C = C2
idx = [i for a, b, _ in C for i in range(a, b + 1)]
assert idx == list(range(len(WORDS))), "caption chunks must cover every word exactly once, in order"
def disp(w):
    w = w.rstrip(".,")
    return w
def scene_at(t):
    for s in scenes:
        if s["t0"] <= t < s["t1"]: return s
    return None
chunks = []
for k, (a, b, roles) in enumerate(C):
    t0 = wt(a); nxt = wt(C[k + 1][0]) if k + 1 < len(C) else DUR
    t1 = min(nxt, WORDS[b]["t1"] + 0.9) if k + 1 < len(C) else DUR
    sc = scene_at(t0 + 0.01)
    pos = sc["cap"] if sc else "mid"; ink = bool(sc and sc.get("ink"))
    if any(r in "BSN" for r in roles.values()): pos = "mid" if pos != "end" else pos
    chunks.append(dict(t0=t0, t1=round(t1, 3), pos=pos, ink=ink and not any(r in "BS" for r in roles.values()),
                       words=[dict(i=i, w=disp(WORDS[i]["w"]), t0=wt(i), role=roles.get(i, "n")) for i in range(a, b + 1)]))
[c for c in chunks if c["words"][0]["i"] == 13][0]["strike"] = wt(14)    # "better" gets struck through on "content"

# ---------------- SFX cue list (picture-locked) ----------------
sfx = []
def X(t, kind, g=1.0, **kw): sfx.append(dict(t=round(t, 3), kind=kind, g=g, **kw))
for s in shots + scenes:
    tr = s["tr"]
    if tr in ("whip", "smear", "vwhip"): X(s["t0"] - 0.12, "whoosh", 0.7)
    elif tr == "flash": X(s["t0"], "flash", 0.45)
    elif s["t0"] > 0.1: X(s["t0"], "tick", 0.25)
for s in scenes:
    if s["kind"] == "collage":
        for t in s["times"]: X(t, "paper", 0.8)
    if s["kind"] == "namecard": X(s["t0"] + 0.02, "shutter", 0.9); X(s["t0"] + 0.1, "paper", 0.5)
    if s["kind"] == "chapter": X(s["at"], "clack", 1.0); X(s["tn"], "hit_soft", 0.6)
    if s["kind"] == "panel": X(s["appear"], "hum", 0.6)
    if s["kind"] == "doc":
        for k in range(10): X(23.62 + k * 0.085, "key", 0.55)
        X(24.54, "marker", 0.6, d=3.0)
    if s["kind"] == "budget": X(s["strike"], "slash", 0.8)
    if s["kind"] == "silence": X(s["flat"], "drop", 0.8)
    if s["kind"] == "timeline":
        for t in s["cuts"]: X(t, "snip", 0.9)
    if s["kind"] == "calendar":
        for k in range(16): X(39.6 + k * 0.14, "key", 0.3)
    if s["kind"] == "grid50": X(s["burst"], "shatter", 0.8)
    if s["kind"] == "split": X(s["split"], "snap", 0.8); X(s["more"], "whoosh", 0.5)
    if s["kind"] == "endcard": X(s["t0"] + 0.25, "power_on", 1.0); X(s["on"], "sonic", 0.8)
X(wt(22), "boom", 0.9); X(wt(14), "slash", 0.7)
for t in [wt(i) for i in range(54, 58)]: X(t, "clock", 0.35)
X(wt(187), "clack", 0.7); X(wt(188), "clack", 0.8); X(wt(188) + 0.14, "clack", 0.8)
X(wt(196) - 1.55, "riser", 0.8, d=1.55)      # riser into "edit"
X(wt(199), "hit", 1.0); X(wt(217), "hit", 1.0)
for t in [wt(218), wt(219), wt(220)]: X(t, "hit_soft", 0.7)
for t in [wt(i) for i in (1, 13, 36, 95, 147, 157, 183)]: X(t, "sub", 0.6)
sfx.sort(key=lambda x: x["t"])

plan = dict(dur=DUR, fps=24, vo="production/voiceover/elevenlabs-ezra-v7/POWER-VO-v7-ezra-MASTER.mp3", vo_offset=0.0,
            shots=shots, scenes=scenes, overlays=overlays, chunks=chunks, sfx=sfx, slots=SLOTS)
plan["dot"] = ["#9E0E25", "#0B0B0D"] if V72 else ["#3a0b13", "#E31737"]
json.dump(plan, open(P("src/v7/plan72.json" if V72 else "src/v7/plan71.json" if V71 else "src/v7/plan.json"), "w"), indent=1)
print(f"plan: {len(shots)} video shots, {len(scenes)} graphic scenes, {len(overlays)} overlays, {len(chunks)} caption chunks, {len(sfx)} sfx; "
      f"slots on: {[k for k in SLOTS if slot_on(k)] or 'none (fallbacks)'}")
cuts = sorted(set([round(s['t0'], 2) for s in shots + scenes]))
gaps = [round(b - a, 2) for a, b in zip(cuts, cuts[1:] + [DUR])]
print("longest base shot:", max(gaps), "s; mean", round(sum(gaps) / len(gaps), 2), "s over", len(cuts), "cuts")
