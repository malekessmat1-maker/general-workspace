#!/usr/bin/env python3
"""POWER v8 "Same face. Different cut." cue sheet -> src/v8/plan.json (rendered by src/v7/build_v7.py with PV=v8).
REAL footage only: archive.org archival (assets/v8/archival), client clips (Casey / MrBeast / Hormozi), POWER portfolio (POWER section).
Every cut is placed on a VO word (src/v8/words.json). Era devices: silver/sepia grade -> faded colour -> modern colour,
1.33 academy frame with sprocket edges widening to 16:9 for the feed era, gate weave + projector flicker on the archival,
light leaks / film burns at era changes, a frozen frame on "Same face", a splice flash on "Different cut"."""
import os, json, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = lambda *p: os.path.join(ROOT, *p)
WORDS = json.load(open(P("src/v8/words.json")))
DUR = 73.0                                   # VO 71.55 s + end card
def wt(i): return WORDS[i]["t0"]
def ot(i): return WORDS[i].get("onset", WORDS[i]["t0"]) if os.environ.get("PV") in ("v82", "v83", "v84") else WORDS[i]["t0"]
def W(word, n=1):                            # n-th occurrence of a word (script spelling, punctuation ignored)
    k = 0
    for w in WORDS:
        if w["w"].strip(".,").lower() == word.strip(".,").lower():
            k += 1
            if k == n: return w["t0"]
    raise SystemExit("no word " + word)
def fq(t): return round(round(t * 24) / 24 + 0.0001, 4)
A = "assets/v8/archival/"; CL = "assets/v7/client/"; PF = "assets/footage/v31/"
_len = {}
V84 = os.environ.get("PV") == "v84"; V83 = os.environ.get("PV") in ("v83", "v84"); V82 = os.environ.get("PV") in ("v82", "v83", "v84")
GORE = {"odessa-glasses-woman-wound": ("odessa-scream-hands", 0.2), "odessa-glasses-woman": ("odessa-scream-man-1", 0.1), "odessa-pram-rolling": ("odessa-pram-2", 0.2),
        "gtr-express-car-explosion": ("gtr-locomotive-close", 1.4), "gtr-shootout": ("gtr-horses-escape", 1.0), "gtr-tender-fight": ("gtr-locomotive-close", 0.2)}
def clen(src):
    if src not in _len:
        _len[src] = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", P(src)], capture_output=True, text=True).stdout)
    return _len[src]
shots, scenes, overlays, sfx = [], [], [], []
def V(t0, t1, src, ms=0.0, grade="silver", move="push", fit="academy", tr="cut", punch=(), pos="50% 50%", tag=None, cells=None, **extra):
    t0, t1 = fq(t0), fq(t1)
    if V82 and src in GORE: src, ms = GORE[src]                                   # v8.2: no blood, wounds or bodies
    if V82 and src == "odessa-boots": ms = max(ms, 1.8)                            # its first 1.5 s show a body on the steps
    if V82 and src == "odessa-soldiers-line": ms = min(ms, 1.5)                    # its tail shows a body
    if V82 and cells and not isinstance(cells[0], dict): cells = [(GORE[c][0] if c in GORE else c, ct, GORE[c][1] if c in GORE else cm) for c, ct, cm in cells]
    if cells and isinstance(cells[0], dict):
        cl = []
        for c in cells:
            c = dict(c); c["src"] = c["src"] if c["src"].startswith("assets/") else A + c["src"] + ".mp4"; c["t"] = fq(c.get("t", t0)); c.setdefault("ms", 0.0)
            if V82 and "odessa-boots" in c["src"]: c["ms"] = max(c["ms"], 1.8)          # no body on the steps (first 1.5 s of the clip)
            if V82 and "odessa-soldiers-line" in c["src"]: c["ms"] = min(c["ms"], 1.5)
            c["ms"] = round(min(c["ms"], max(0.0, clen(c["src"]) - (t1 - c["t"]) - 0.05)), 3); cl.append(c)
        shots.append(dict(t0=t0, t1=t1, src=None, ms=0, grade=grade, move=move, pos=pos, tr=tr, punch=list(punch), layout=fit, tag=tag, cells=cl, rot=0, **extra)); return
    src_ = src if src.startswith("assets/") else A + src + ".mp4"
    need = t1 - t0
    if not cells and ms + need > clen(src_) - 0.05:                 # never run past the clip: pull the in-point back
        ms = max(0.0, clen(src_) - need - 0.05)
    shots.append(dict(t0=t0, t1=t1, src=src_ if not cells else None, ms=round(ms, 3), grade=grade, move=move, pos=pos, tr=tr, punch=list(punch),
                      layout={"academy": "academy", "wide": "full", "player": "player", "grid3": "grid3", "phone": "phone", "wipe": "wipe"}[fit], tag=tag, **extra,
                      cells=[(c if c.startswith("assets/") else A + c + ".mp4", fq(ct), cm) for c, ct, cm in (cells or [])], rot=0))
def G(t0, t1, kind, tr="cut", cap="mid", ink=False, **kw): scenes.append(dict(t0=fq(t0), t1=fq(t1), kind=kind, tr=tr, cap=cap, ink=ink, **kw))
def O(t0, t1, kind, **kw): overlays.append(dict(t0=fq(t0), t1=fq(t1), kind=kind, **kw))
def X(t, kind, g=1.0, **kw): sfx.append(dict(t=round(t, 3), kind=kind, g=g, **kw))

# ---------- 1. COLD OPEN: leader -> the Lumière train rushes the lens -> the Moviola's hands ----------
V(0.00, 0.60, "countdown-leader", 1.45, "leader", "none", tr="cut")                   # PART 1 leader frames
V(0.60, 0.92, "countdown-leader", 2.70, "leader", "none")                            # START leader (the real leader is black after START)
V(0.92, W("feel"), "lumiere-train-approach", 2.6, "silver", "push", tr="flash")   # A hundred years ago... the train rushes the lens
V(W("feel"), W("without"), "lumiere-train-arrives", 0.6, "silver", "push", punch=[W("anything")])
V(W("without"), W("single"), "moviola-hands-threading", 0.4, "silver", "push")          # without changing
V(W("single"), W("Lev"), "moviola-film-gate", 2.2, "silver", "push")                   # a single frame
# ---------- 2. KULESHOV: same face, different cut ----------
V(W("Lev"), W("one"), "projector-film-gate", 1.0, "silver", "push", tr="flash")      # Lev Kuleshov
V(W("one"), W("blank"), "moviola-film-head", 2.4, "silver", "push")                  # took one shot of an actor's
V(W("blank"), W("cut"), "kul-face-1", 0.2, "silver", "push")                         # blank face. He
V(W("cut"), W("bowl"), "moviola-film-gate", 1.0, "silver", "none", tr="splice")      # cut it next to a
V(W("bowl"), W("hunger"), "kul-soup", 0.4, "silver", "push")                         # bowl of soup, and the audience saw
V(W("hunger"), W("to", 2), "kul-face-1", 1.4, "silver", "none", tr="splice")            # HUNGER
V(W("to", 2), W("grief"), "kul-coffin", 0.5, "silver", "push")                          # to a coffin
V(W("grief"), W("to", 3), "kul-face-2", 0.4, "silver", "none", tr="splice")          # GRIEF. Next
V(W("to", 3), W("desire"), "kul-woman", 0.6, "silver", "push")                       # to a woman
V(W("desire"), W("same"), "kul-face-3", 0.0, "silver", "none", tr="splice")          # DESIRE
G(W("same"), W("different"), "still", img="assets/v8/stills/kul-face-freeze.jpg")    # SAME FACE. (intentional freeze)
V(W("different"), W("different") + 0.25, "kul-soup", 1.6, "silver", "none", tr="splice")   # DIFFERENT CUT: the three cuts strobe
V(W("different") + 0.25, W("cut", 2), "kul-coffin", 1.4, "silver", "none", tr="splice")
V(W("cut", 2), W("every"), "kul-woman", 1.6, "silver", "none", tr="splice")
# ---------- 3. EVERY ICON SINCE -> three moments ----------
V(W("every"), W("since"), "lumiere-passengers", 1.0, "silver", "push", tr="flash")
V(W("since"), W("that"), "odessa-steps-wide-2", 1.2, "silver", "push")
V(W("that"), W("secret") + 0.4, "apollo-liftoff-tower", 0.4, "faded", "push", fit="academy")
V(W("secret") + 0.4, W("three"), "gtr-train-arrives", 3.0, "silver", "push")
V(W("three"), W("changed"), None or "x", cells=[("gtr-bandit-fires-at-camera", W("three"), 0.2), ("odessa-glasses-woman", W("three") + 0.12, 0.1), ("zoo-full", W("moments"), 1.0)], fit="grid3", grade="silver", tr="cut")
V(W("changed"), W("first"), "hm1969-tv-launch", 0.6, "faded", "push")                 # what the world watches (a family TV, 1969)
# ---------- 4. 1. THE CUT / 1903 ----------
V(W("first"), W("1903."), "gtr-telegraph-office", 0.3, "silver", "push", tr="burn")
O(W("first"), W("1903."), "chapter", n="1.", title="The Cut", tn=W("first"), at=W("cut", 3))
V(W("1903."), W("great"), "gtr-express-car-explosion", 2.9, "silver", "push")         # 1903 (huge) over the explosion
V(W("great"), W("jumps"), "gtr-passengers-robbed", 1.5, "silver", "push")
V(W("jumps"), W("between"), "gtr-tender-fight", 1.0, "silver", "none", tr="splice")
V(W("between"), W("places"), "gtr-locomotive-escape", 2.0, "silver", "none", tr="splice")
V(W("places"), W("and", 3), "gtr-horse-chase", 3.0, "silver", "none", tr="splice")
V(W("and", 3), W("suddenly"), "gtr-shootout", 5.4, "silver", "none")
V(W("suddenly"), W("second"), "gtr-bandit-fires-at-camera", 2.08 - (W("move") - W("suddenly")), "silver", "push")   # the gun fires on "suddenly" and on "move"
# ---------- 5. 2. THE MONTAGE / 1925 ----------
V(W("second"), W("montage"), "odessa-crowd-steps-wide", 0.3, "silver", "push", tr="burn")
O(W("second"), W("1925."), "chapter", n="2.", title="The Montage", tn=W("second"), at=W("montage"))
V(W("montage"), W("1925."), "odessa-soldiers-descend", 0.5, "silver", "push")
V(W("1925."), W("Eisenstein's"), "odessa-boots", 0.6, "silver", "push")
V(W("Eisenstein's"), W("Odessa"), "odessa-soldiers-line", 1.5, "silver", "push")
V(W("Odessa"), W("storm") - 0.62, "odessa-steps-wide-2", 3.0, "silver", "push")
storm = [(W("storm") - 0.62, "odessa-crowd-diagonal"), (W("storm"), "odessa-scream-man-1"), (W("of", 3), "odessa-boots"), (W("shots"), "odessa-mother-scream-1"),
         (W("in", 2), "odessa-pram-rolling"), (W("few"), "odessa-soldiers-fire"), (W("minutes") - 0.1, "odessa-eyes"), (W("minutes") + 0.06, "odessa-pram-baby"), (W("minutes") + 0.2, "odessa-bayonets")]
for k, (t, c) in enumerate(storm):
    V(t, storm[k + 1][0] if k + 1 < len(storm) else W("and", 4), c, 0.2, "silver", "none", tr="cut" if k else "splice")
V(W("and", 4), W("are"), "odessa-glasses-woman-wound", 0.3, "silver", "none", tr="flash")   # the broken-glasses scream on the hit
V(W("are"), W("century"), "pot-lions-seq", 0.0, "silver", "none")                       # the stone lions rise
V(W("century"), W("last"), "odessa-mother-scream-2", 1.5, "silver", "push")
# ---------- 6. 3. THE FEED / 2005 ----------
V(W("last"), W("feed"), "hm1969b-tv-moon", 2.0, "faded", "push", tr="burn")
O(W("last"), W("2005."), "chapter", n="3.", title="The Feed", tn=W("last"), at=W("feed"))
V(W("feed"), W("2005."), "hm1969-tv-moonwalk", 1.0, "faded", "push")
V(W("2005."), W("today."), "zoo-full", 0.0, "raw", "none", fit="player", tr="flash")    # Me at the zoo, in a 2005 player frame, real-time counter
O(W("2005."), W("today."), "player", clip_t0=W("2005."))
V(W("today."), W("tells"), CL + "mb1.mp4", 0.3, "modern", "push", fit="wide", tr="burn")  # Today, MrBeast
V(W("tells"), W("first", 3), CL + "mbh.mp4", 0.4, "modern", "push", fit="wide")         # tells his team
V(W("first", 3), W("every", 2), CL + "mb2.mp4", 0.6, "modern", "push", fit="wide", punch=[W("matters")])   # the first minute matters most
# ---------- 7. EVERY ERA, THE CUT GETS FASTER (each shot shorter than the last; the frame widens) ----------
acc = ["lumiere-train-approach", "kul-face-1", "gtr-bandit-fires-at-camera", "gtr-horse-chase", "odessa-boots", "odessa-pram-rolling", "pot-lion-3",
       "apollo-liftoff-2", "apollo-one-small-step", "hm1969-tv-launch", "zoo-full", CL + "cz01.mp4", CL + "cz03.mp4", CL + "cz06.mp4", CL + "mb3.mp4",
       CL + "hz1.mp4", CL + "hm1.mp4", CL + "cz09.mp4", CL + "hz2.mp4", CL + "mb1.mp4", CL + "cz05.mp4", CL + "mbh.mp4"]
a0, a1 = W("every", 2), W("powerful")
d = [0.62 * 0.9 ** k for k in range(len(acc))]; s = (a1 - a0) / sum(d); d = [x * s for x in d]
t = a0; grades = ["silver"] * 7 + ["faded"] * 4 + ["modern"] * 11
for k, c in enumerate(acc):
    fit = "academy" if k < 10 else ("player" if c == "zoo-full" else "wide")
    if fit == "player": fit = "academy"
    V(t, t + d[k], c, 0.8 if k % 2 else 1.6, grades[k], "none", fit=fit, tr="cut" if k else "flash"); t += d[k]
V(W("powerful"), W("notice"), "apollo-ignition", 1.0, "faded", "push", fit="wide", tr="flash")    # more POWERFUL: the ignition blast
# ---------- 8. NOTICE NONE OF THEM WON WITH A BETTER CAMERA / THEY WON WITH THE EDIT ----------
V(W("notice"), W("better"), "moviola-editor-at-machine", 0.5, "silver", "push", fit="academy", tr="burn")
V(W("better"), W("they") - 0.30, "projector-reels-2", 1.0, "silver", "none", fit="academy")      # the projector runs out
V(W("they") - 0.30, W("they"), "countdown-leader", 0.05, "leader", "none", fit="academy")          # film runout (white leader), the hard silence
V(W("they"), W("edit", 2), "moviola-film-head", 2.3, "silver", "push", fit="academy", tr="cut")
V(W("edit", 2), W("that's"), "moviola-hands-threading", 4.4, "silver", "push", fit="academy", tr="splice")   # EDIT (huge) + splice flash
# ---------- 9. POWER (the studio's own work, colour, 16:9) + END ----------
V(W("that's"), W("what", 2), PF + "robert-raw.mp4", 4.2, "modern", "push", fit="wide", tr="flash")
V(W("what", 2), W("do"), PF + "luke-edit.mp4", 2.0, "modern", "push", fit="wide")
V(W("do"), W("POWER."), PF + "iman-edit.mp4", 4.0, "modern", "push", fit="wide")
V(W("POWER."), W("editing."), PF + "chess-3d.mp4", 4.0, "dim", "push", fit="wide", tr="flash")
V(W("editing."), W("motion."), PF + "level-complex.mp4", 4.0, "plate", "push", fit="wide", tr="whip")
V(W("motion."), W("growth."), PF + "mg-youtube-3d.mp4", 2.0, "plate", "push", fit="wide", tr="whip")
V(W("growth."), W("link"), PF + "level-medium.mp4", 4.0, "plate", "push", fit="wide", tr="whip")
G(W("link"), DUR, "endcard", "flash", cap="end", on=W("bio."))


# ---------- v8.3: the SECOND HALF rebuilt (from "Second is the montage" to the end) ----------
if V83:
    B0 = fq(W("second")) - 0.01
    shots[:] = [x for x in shots if x["t0"] < B0]; scenes[:] = [x for x in scenes if x["t0"] < B0]
    overlays[:] = [o for o in overlays if o["t0"] < B0]
    for x in shots:
        if x["t1"] > B0 + 0.02: x["t1"] = fq(W("second"))
    Q = lambda x, y, w, h: [x, y, w, h]                                      # cell rect in % of the frame
    H2 = [Q(0, 0, 50, 100), Q(50, 0, 50, 100)]; G4 = [Q(0, 0, 50, 50), Q(50, 0, 50, 50), Q(0, 50, 50, 50), Q(50, 50, 50, 50)]
    G9 = [Q(c * 33.333, r * 33.333, 33.333, 33.333) for r in range(3) for c in range(3)]; T3 = [Q(0, 0, 33.333, 100), Q(33.333, 0, 33.333, 100), Q(66.666, 0, 33.333, 100)]
    def M(t0, t1, cells, grade="silver", tr="cut", fit="mosaic", **kw): V(t0, t1, "x", grade=grade, move="push", fit=fit, tr=tr, cells=cells, **kw)
    # 2. THE MONTAGE: the frame multiplies 1 -> 2 -> 4 under the slamming title
    w_ = lambda *a: W(*a)
    M(W("second"), W("is", 2), [dict(src="odessa-crowd-steps-wide", r=Q(0, 0, 100, 100), ms=0.3)], tr="vwhip")
    M(W("is", 2), W("the", 5), [dict(src="odessa-crowd-steps-wide", r=H2[0], ms=1.0), dict(src="odessa-soldiers-descend", r=H2[1], ms=0.4, t=W("is", 2))])
    M(W("the", 5), W("montage"), [dict(src="odessa-crowd-steps-wide", r=G4[0], ms=1.5), dict(src="odessa-soldiers-descend", r=G4[1], ms=0.9), dict(src="odessa-boots", r=G4[2], ms=2.0, flip="x"), dict(src="odessa-crowd-diagonal", r=G4[3], ms=0.5)])
    O(W("second"), W("1925."), "chapter", n="2.", title="The Montage", tn=W("second"), at=W("montage"))
    nine = ["odessa-soldiers-descend", "odessa-boots", "odessa-crowd-diagonal", "odessa-steps-wide-2", "odessa-mother-face", "odessa-pram-top", "odessa-scream-man-1", "pot-lion-2", "odessa-bayonets"]
    ta, tb = W("montage"), W("1925.")
    M(ta, tb, [dict(src=c, r=G9[k], ms=0.3 + 0.1 * k, t=ta + k * (tb - ta - 0.2) / 9) for k, c in enumerate(nine)])                 # 9 frames multiply on the beat
    M(W("1925."), W("Eisenstein's"), [dict(src="odessa-boots", r=G4[k], ms=2.2 + 0.001 * k, flip=["", "x", "y", "xy"][k], t=W("1925.") + 0.07 * k) for k in range(4)])   # boots kaleidoscope
    M(W("Eisenstein's"), W("Odessa"), [dict(src=c, r=T3[k], ms=m, t=W("Eisenstein's") + 0.18 * k) for k, (c, m) in enumerate([("odessa-soldiers-line", 0.4), ("odessa-crowd-running", 1.0), ("odessa-soldiers-descend", 2.0)])])
    V(W("Odessa"), W("storm") - 0.62, "odessa-steps-wide-2", 3.0, "silver", "push", tr="cut")
    strobe = [(W("storm") - 0.62, "odessa-crowd-diagonal"), (W("storm"), "odessa-scream-man-1"), (W("of", 3), "split:odessa-boots|odessa-soldiers-fire"), (W("shots"), "odessa-mother-scream-1"),
              (W("in", 2), "odessa-pram-2"), (W("few"), "split:odessa-eyes|odessa-scream-hands"), (W("minutes") - 0.1, "odessa-eyes"), (W("minutes") + 0.06, "odessa-pram-baby"), (W("minutes") + 0.2, "odessa-bayonets")]
    for k, (t, c) in enumerate(strobe):
        t1_ = strobe[k + 1][0] if k + 1 < len(strobe) else W("and", 4)
        if c.startswith("split:"):
            a_, b_ = c[6:].split("|"); M(t, t1_, [dict(src=a_, r=H2[0], ms=1.9), dict(src=b_, r=H2[1], ms=0.4, t=t + 0.08)])
        else: V(t, t1_, c, 0.2, "silver", "none", tr="cut" if k else "splice")
    V(W("and", 4), W("are"), "odessa-scream-hands", 0.3, "silver", "none", tr="flash", punch=[W("and", 4) + 0.3])
    M(W("are"), W("it", 3), [dict(src=f"pot-lion-{k + 1}", r=T3[k], ms=0.0, t=[W("are"), W("still"), W("copying")][k]) for k in range(3)])   # the lions rise, one panel at a time
    V(W("it", 3), W("century"), "pot-lion-3", 0.3, "silver", "zoomin")
    V(W("century"), W("last"), "odessa-mother-scream-2", 1.5, "silver", "push", punch=[W("later")])
    # 3. THE FEED: the archival scrolls like a phone feed, landing on Me at the zoo
    feed = ["lumiere-train-approach", "gtr-bandit-fires-at-camera", "odessa-crowd-diagonal", "kul-face-1", "apollo-liftoff-2", "hm1969-tv-moonwalk", "odessa-boots", "zoo-full"]
    M(W("last"), W("2005."), [dict(src=c, ms=[2.0, 3.5, 0.4, 0.8, 1.0, 2.0, 2.2, 0.0][k]) for k, c in enumerate(feed)], grade="silver", tr="vwhip", fit="feed")
    O(W("last"), W("2005."), "chapter", n="3.", title="The Feed", tn=W("last"), at=W("feed"))
    V(W("2005."), W("today."), "zoo-full", 0.0, "raw", "push", fit="player", tr="flash")                  # pops in tiny over the moving film wall
    O(W("2005."), W("today."), "player", clip_t0=W("2005."))
    # TODAY / MRBEAST: phone morph, then vs now, phrase cuts + a racing 60-second stopwatch
    V(W("today."), W("MrBeast"), CL + "mb1.mp4", 0.3, "modern", "push", fit="phone", tr="cut")
    M(W("MrBeast"), W("tells"), [dict(src="gtr-bandit-fires-at-camera", r=H2[0], ms=2.0, grade="silver"), dict(src=CL + "mb1.mp4", r=H2[1], ms=1.3, grade="modern", t=W("MrBeast") + 0.12)], grade="modern", labels=["1903", "TODAY"])
    V(W("tells"), W("team"), CL + "mbh.mp4", 0.4, "modern", "push", fit="wide", punch=[W("his")])
    V(W("team"), W("the", 9) if False else W("first", 3), CL + "mbh.mp4", 2.4, "modern", "zoomin", fit="wide")
    V(W("first", 3), W("matters"), CL + "mb2.mp4", 0.6, "modern", "push", fit="wide", punch=[W("minute")])
    V(W("matters"), W("most"), CL + "mb3.mp4", 1.2, "modern", "zoomin", fit="wide")
    V(W("most"), W("every", 2), CL + "mb1.mp4", 3.4, "modern", "push", fit="wide", punch=[W("most") + 0.25])
    O(W("first", 3), W("every", 2), "racer")
    # ACCELERATION (rebuilt with the same accelerating list) + year ticker + racing film strip
    acc = ["lumiere-train-approach", "kul-face-1", "gtr-bandit-fires-at-camera", "gtr-horse-chase", "odessa-boots", "odessa-pram-2", "pot-lion-3",
           "apollo-liftoff-2", "apollo-one-small-step", "hm1969-tv-launch", "zoo-full", CL + "cz01.mp4", CL + "cz03.mp4", CL + "cz06.mp4", CL + "mb3.mp4",
           CL + "hz1.mp4", CL + "hm1.mp4", CL + "cz09.mp4", CL + "hz2.mp4", CL + "mb1.mp4", CL + "cz05.mp4", CL + "mbh.mp4"]
    year = {0: "1896", 1: "1918", 2: "1903", 4: "1925", 7: "1969", 10: "2005", 11: "TODAY"}
    a0, a1 = W("every", 2), W("powerful"); d = [0.62 * 0.9 ** k for k in range(len(acc))]; sc_ = (a1 - a0) / sum(d); d = [x * sc_ for x in d]
    t = a0; ticks = []
    for k, c in enumerate(acc):
        V(t, t + d[k], c, 0.8 if k % 2 else 1.6, "silver" if k < 7 else ("faded" if k < 11 else "modern"), "zoomin" if k % 3 == 0 else "push", fit="wide", tr="cut" if k else "flash")
        if k in year: ticks.append((round(t, 3), year[k]))
        t += d[k]
    O(a0, a1, "years", ticks=[[fq(x) - 0.0001 + 0.0001, y] for x, y in ticks]); O(a0, a1, "strip")
    V(W("powerful"), W("notice"), "apollo-ignition", 1.0, "faded", "zoomin", fit="wide", tr="flash")
    # CALLBACK: the machines stop, the runout, then Kuleshov's face intercut at hyper speed with every era
    V(W("notice"), W("of", 4), "moviola-editor-at-machine", 0.5, "silver", "push", fit="wide", tr="burn")
    V(W("of", 4), W("better"), "projector-reels-2", 1.0, "silver", "push", fit="wide")
    V(W("better"), W("they") - 0.30, "projector-film-gate", 2.0, "silver", "none", fit="wide")
    V(W("they") - 0.30, W("they"), "countdown-leader", 0.05, "leader", "none", fit="wide")
    hyp = ["kul-face-1", "lumiere-train-arrives", "kul-face-2", "gtr-bandit-fires-at-camera", "kul-face-3", "odessa-boots", "kul-face-1", "apollo-liftoff-2", "kul-face-2", "zoo-full", "kul-face-3", CL + "mb1.mp4"]
    h0, h1 = W("they"), W("edit", 2); dh = (h1 - h0) / len(hyp)
    for k, c in enumerate(hyp): V(h0 + k * dh, h0 + (k + 1) * dh, c, [0.4, 1.0, 0.6, 2.0, 0.3, 2.3, 1.6, 1.0, 1.2, 4.0, 0.8, 1.0][k], "silver" if "kul" in c else ("modern" if "client" in c else "silver"), "none", fit="wide", tr="splice" if k == 0 else "cut")
    V(W("edit", 2), W("that's"), "kul-face-1", 1.8, "silver", "zoomin", fit="wide", tr="splice")
    # POWER: SAME FOOTAGE / DIFFERENT CUT (raw vs POWER's edit), then rapid proof cuts, one word per cut
    V(W("that's"), W("POWER."), PF + "iman-raw.mp4", 3.5, "modern", "push", fit="wipe", tr="flash", edit=PF + "level-complex.mp4", edit_ms=6.45, wipe=[W("what", 2), W("do")])
    pw = [(W("POWER."), PF + "chess-3d.mp4", 9.0), (W("editing."), PF + "level-medium.mp4", 8.8), (W("editing.") + 0.4, PF + "iman-edit.mp4", 6.0),
          (W("motion."), PF + "chess-3d.mp4", 1.0), (W("motion.") + 0.4, PF + "level-medium.mp4", 10.0), (W("growth."), PF + "mg-thumbnail-design.mp4", 8.6), (W("growth.") + 0.4, PF + "level-complex.mp4", 6.5)]
    for k, (t, c, m) in enumerate(pw): V(t, pw[k + 1][0] if k + 1 < len(pw) else W("link"), c, m, "modern", "zoomin" if k % 2 else "push", fit="wide", tr="whip" if k else "flash")
    if V84:   # v8.4: liquid-glass P-mark end card (swap-in: assets/v8/logo/liquid-glass.png if the client sends their own)
        G(W("link"), DUR, "glass", "cut", cap="end", form0=0.05, form1=1.0, set1=1.5, sw0=1.45, sw1=2.1, bgFade0=0.45, bgFade1=1.5, wm=1.15)
    else: G(W("link"), DUR, "endcard", "flash", cap="end", on=W("bio."))
    shots.sort(key=lambda x: x["t0"])

# ---------- era devices ----------
aspect = [(0, 1.3333), (W("today.") - 0.01, 1.3333), (W("today.") + 0.45, 1.7778)]                     # academy 1.33 frame widens to 16:9 when the feed era arrives ("Today")
for x in shots:
    if x["layout"] == "academy" and x["t0"] >= W("today.") - 0.01: x["layout"] = "full"
weave = [(0.0, W("today.")), (W("every", 2), W("every", 2) + 3.2), (W("notice"), W("that's"))]     # gate weave + flicker on the film eras
leaks = [W("Russian"), W("every"), W("first"), W("second"), W("last"), W("today."), W("powerful"), W("that's")]
burns = [W("different"), W("edit", 2)]
silence = (W("they") - 0.30, W("they"))                                                            # hard silence before "They won with the edit"

# ---------- captions (reference rules: 1-3 words, centred; a few huge words; italic-serif emphasis) ----------
def idx(word, n=1):
    k = 0
    for w in WORDS:
        if w["w"].strip(".,").lower() == word.strip(".,").lower():
            k += 1
            if k == n: return w["i"]
HUGE_S = {idx("hunger"), idx("grief"), idx("desire"), idx("same"), idx("face", 2), idx("1903."), idx("1925."), idx("2005."), idx("19"), idx("three"), idx("moments"),
          idx("editing."), idx("motion."), idx("growth.")}
HUGE_B = {idx("different"), idx("cut", 2), idx("edit", 2), idx("POWER."), idx("powerful")}
NAME = {idx("Kuleshov"), idx("MrBeast")}
EM = ({idx("link"), idx("in", 3), idx("bio.")} if os.environ.get("PV") == "v84" else set()) | {idx("first", 3), idx("frame"), idx("secret"), idx("move"), idx("century"), idx("faster"), idx("shorter"), idx("camera."), idx("minute"), idx("anything"), idx("Eisenstein's")}
SOLO = HUGE_S | HUGE_B | NAME
PAIRS = {(idx("same"), idx("face", 2)), (idx("different"), idx("cut", 2)), (idx("three"), idx("moments"))}
breaks = {idx("great") - 1, idx("storm") - 1, idx("first", 2) - 1, idx("minute") - 2, idx("most"), idx("filmmakers")}
groups, cur = [], []
for w in WORDS:
    i = w["i"]; new = False
    if cur:
        prev = cur[-1]
        if (prev, i) in PAIRS: new = False
        elif i in SOLO or prev in SOLO: new = True
        elif WORDS[prev]["w"][-1] in ".,": new = True
        elif len(cur) >= 3 or i in breaks: new = True
    if new: groups.append(cur); cur = []
    cur.append(i)
groups.append(cur)
def disp(w): return w.rstrip(".,")
def scene_at(t):
    for x in scenes:
        if x["t0"] <= t < x["t1"]: return x
chunks = []
for k, g in enumerate(groups):
    t0 = ot(g[0]); nxt = ot(groups[k + 1][0]) if k + 1 < len(groups) else DUR
    t1 = min(nxt, WORDS[g[-1]]["t1"] + 0.9) if k + 1 < len(groups) else DUR
    sc = scene_at(t0 + 0.01)
    pos = "end" if (sc and sc["kind"] in ("endcard", "glass")) else "mid"
    roles = {i: ("S" if i in HUGE_S else "B" if i in HUGE_B else "N" if i in NAME else "s" if i in EM else "n") for i in g}
    chunks.append(dict(t0=t0, t1=round(t1, 3), pos=pos, ink=False, words=[dict(i=i, w=disp(WORDS[i]["w"]), t0=ot(i), role=roles[i]) for i in g]))
assert [w["i"] for c in chunks for w in c["words"]] == list(range(len(WORDS)))
if V82:   # a word whose onset falls in the same frame as the next chunk's first word joins that next chunk (otherwise it would never be visible)
    import math
    cf = lambda t: math.ceil(t * 24 - 1e-6)
    k = 0
    while k < len(chunks) - 1:
        c, n = chunks[k], chunks[k + 1]
        if c["words"] and cf(c["words"][-1]["t0"]) >= cf(n["t0"]):
            w_ = c["words"].pop(); n["words"].insert(0, w_); n["t0"] = w_["t0"]
            if not c["words"]: chunks.pop(k); continue
            c["t1"] = n["t0"]
        else: k += 1
for c in chunks:
    if c["t0"] < 0.92: c["ink"] = True          # dark captions over the light film leader

# ---------- SFX (picture-locked) ----------
for s_ in shots + scenes:
    if s_["tr"] in ("splice",): X(s_["t0"], "splice", 0.9)
    elif s_["tr"] == "flash": X(s_["t0"], "flash", 0.35)
    elif s_["tr"] == "burn": X(s_["t0"] - 0.1, "burn", 0.6)
    elif s_["tr"] == "whip": X(s_["t0"] - 0.1, "whoosh", 0.6)
X(0.0, "projector_start", 1.0); X(0.8, "train_rush", 1.0, d=W("without") - 0.8 + 0.6)
X(W("suddenly") + (0.96 - 2.08 + (W("move") - W("suddenly"))), "gunshot", 0.8); X(W("move"), "gunshot", 1.0)
X(W("same"), "freeze", 0.7); X(W("different"), "hit", 0.9); X(W("1903."), "sub", 0.6); X(W("1925."), "sub", 0.6); X(W("2005."), "sub", 0.6)
X(W("and", 4), "hit", 0.8); X(W("powerful"), "boom", 1.0); X(silence[0], "runout", 0.8, d=silence[1] - silence[0])
X(W("edit", 2), "hit", 1.0); X(W("POWER."), "hit", 1.0); X(W("link") + 0.25, "power_on", 0.9); X(W("bio."), "sonic", 0.8)
X(W("every", 2) - 1.4, "riser", 0.6, d=1.4); X(W("powerful") - 1.6, "riser", 0.8, d=1.6)
for t_ in [x["t0"] for x in shots if W("every", 2) <= x["t0"] < W("powerful")]: X(t_, "tick", 0.5)
sfx.sort(key=lambda x: x["t"])
events = []
if V82:
    sfx = []                                                                         # no synthesised SFX at all in v8.2
    FR = lambda t: round(t * 24) / 24                                                # the frame the renderer shows it on
    CF = lambda t: -(-round(t * 24 * 1000) // 1000) / 24                             # caption frame = ceil(onset)
    def E(t, typ, ev, **kw): events.append(dict(event_id=f"e{len(events) + 1:03d}", time_ms=int(round(t * 1000)), type=typ, source="editor", visual_evidence=ev, **kw))
    for o in overlays:
        if o["kind"] == "chapter": E(FR(o["tn"]), "popup", f"chapter numeral {o['n']} pops in", motion_graphic_type="type_1"); E(FR(o["at"]), "popup", f"chapter title '{o['title']}' pops in", motion_graphic_type="type_1")
        if o["kind"] == "player": E(FR(o["t0"]), "popup", "2005 player frame pops in", motion_graphic_type="type_3"); E(FR(o["t0"]) + 0.30, "digital_typing", "player time counter starts counting")
        if o["kind"] == "racer": E(FR(o["t0"]), "digital_typing", "60-second stopwatch starts racing")
        if o["kind"] == "years": E(FR(o["t0"]), "popup", "year ticker pops in")
    for x in shots:
        if x["layout"] == "grid3":
            for j, c in enumerate(x["cells"]): E(FR(c[1]), "popup", f"three-moments panel {j + 1} enters", sequence_id="three_moments", motion_graphic_type="type_2")
        for p_ in x["punch"]: E(FR(p_), "zoom", "punch-in zoom on the shot", motion_graphic_type="type_1")
        if x["tr"] == "burn": E(FR(x["t0"]) - 2 / 24, "fire_transition", "film-burn transition (burn flare blooms 2 frames before the cut)")
        if x["tr"] in ("whip", "vwhip"): E(FR(x["t0"]), "camera_transition", "whip camera transition")
        if x["layout"] == "mosaic" and len(x["cells"]) > 1:
            late = [c for c in x["cells"] if c["t"] > x["t0"] + 0.01]
            if len(late) >= 2: [E(FR(c["t"]), "popup", "mosaic panel pops in", sequence_id=f"mosaic{int(x['t0'] * 100)}", motion_graphic_type="type_2") for c in late]
            elif late: E(FR(late[0]["t"]), "popup", "split-screen panel pops in", motion_graphic_type="type_2")
            else: E(FR(x["t0"]), "zoom", "frame splits into a multi-panel layout (type switch)", motion_graphic_type="type_2")
        if x["layout"] == "phone": E(FR(x["t0"]) + 0.25, "zoom", "phone frame expands to full frame", motion_graphic_type="type_3")
        if x["layout"] == "wipe": E(FR(x["wipe"][0]), "zoom", "raw -> POWER edit wipe opens", motion_graphic_type="type_3")
        if x["move"] == "zoomin" and x["t1"] - x["t0"] > 0.3: E(FR(x["t0"]) + 0.05, "zoom", "deliberate zoom-in", motion_graphic_type="type_1")
    for t_ in burns: E(FR(t_) - 3 / 24, "fire_transition", "film burn on the strobe/splice moment")
    E(FR(aspect[1][0]), "zoom", "frame widens 1.33 -> 16:9 (type switch)", motion_graphic_type="type_3")
    for sc in scenes:
        if sc["kind"] == "endcard": E(FR(sc["t0"]) + 0.22, "popup", "P-mark powers on")
        if sc["kind"] == "glass": E(FR(sc["t0"] + sc["form0"]), "popup", "liquid-glass droplets start forming the P-mark"); E(FR(sc["t0"] + sc["wm"]), "popup", "POWER wordmark pops in under the glass logo")
    for c in chunks:
        for w_ in c["words"]:
            if w_["role"] != "n": E(CF(w_["t0"]), "caption", f"highlighted yellow caption '{w_['w']}' appears", color="vu_blue")
    events.sort(key=lambda e: e["time_ms"])
plan = dict(dur=DUR, fps=24, v8=True, v82=V82, v83=V83, v84=V84, capCeil=V82, yellow=V82, events=events, vo="production/voiceover/elevenlabs-ezra-v8/POWER-VO-v8-ezra-MASTER.mp3", vo_offset=0.0,
            shots=shots, scenes=scenes, overlays=overlays, chunks=chunks, sfx=sfx, aspect=aspect, weave=weave, leaks=leaks, burns=burns, silence=silence,
            dot=["#9E0E25", "#0B0B0D"], eras=dict(accel=[a0, a1]))
json.dump(plan, open(P("src/v8/plan84.json" if V84 else "src/v8/plan83.json" if V83 else "src/v8/plan82.json" if V82 else "src/v8/plan.json"), "w"), indent=1)
if V82: json.dump(dict(duration_ms=int(DUR * 1000), fps=24, events=events), open(P("src/v8/sfx_events_v84.json" if V84 else "src/v8/sfx_events_v83.json" if V83 else "src/v8/sfx_events_v82.json"), "w"), indent=1); print("sfx events:", len(events))
cuts = sorted(set(round(x["t0"], 3) for x in shots + scenes)); gaps = [b - a for a, b in zip(cuts, cuts[1:] + [DUR])]
print(f"plan v8: {len(shots)} shots, {len(scenes)} scenes, {len(overlays)} overlays, {len(chunks)} caption chunks, {len(sfx)} sfx; cuts {len(cuts)}, mean {sum(gaps) / len(gaps):.2f} s, longest {max(gaps):.2f} s")
bad = [(x["t0"], x["t1"]) for x in shots + scenes if x["t1"] - x["t0"] < 0.08]
print("too-short shots:", bad)

# ---------- v8.4 teaser: the liquid-glass end card alone, 6 s (PV=v84 -> also writes src/v8/plan84logo.json) ----------
if V84:
    LOGO = dict(dur=6.0, fps=24, v8=True, v82=True, v83=True, v84=True, capCeil=True, yellow=True, shots=[], overlays=[], dot=plan["dot"],
                scenes=[dict(t0=0.0, t1=6.0, kind="glass", tr="cut", cap="end", ink=False, form0=0.5, form1=1.9, set1=2.6, sw0=2.5, sw1=3.4, bgFade0=0.9, bgFade1=2.4, wm=2.2)],
                chunks=[dict(t0=2.7, t1=6.0, pos="end", ink=False, words=[dict(i=180 + k, w=w_, t0=round(2.7 + 0.22 * k, 3), role="s") for k, w_ in enumerate(["Link", "in", "bio"])])],
                aspect=[(0, 1.7778)], weave=[], leaks=[], burns=[], silence=[0, 0])
    json.dump(LOGO, open(P("src/v8/plan84logo.json"), "w"), indent=1)
    json.dump(dict(duration_ms=6000, fps=24, events=[dict(event_id="t1", time_ms=500, type="popup", source="editor", visual_evidence="liquid-glass droplets start forming the P-mark"),
        dict(event_id="t2", time_ms=2208, type="popup", source="editor", visual_evidence="POWER wordmark pops in"),
        dict(event_id="t3", time_ms=2708, type="caption", source="editor", color="vu_blue", visual_evidence="yellow 'Link in bio' appears")]), open(P("src/v8/sfx_events_v84logo.json"), "w"), indent=1)
