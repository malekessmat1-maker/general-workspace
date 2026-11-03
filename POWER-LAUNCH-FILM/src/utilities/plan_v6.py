#!/usr/bin/env python3
"""POWER v6 — the "$1M trailer" pass on top of v5.2 (Odom VO timing, structure and hook kept; no personal photos).
Adds to the v5.2 cue sheet: the speed-ramped 3D corridor fly-through that crashes into the question type, P-mark particle convergence +
dot shockwave, letterbox opening exactly on "POWER" (This. Is. POWER.), anamorphic flares + light leaks, kinetic key-word type synced to the
spoken words (Whisper word times mapped through each line's clip), whip-blur transitions on the punches, handheld drift in the intro,
trailer SFX (reversed hits, risers into every section, a BRAAAM on POWER ON, glitch ticks, heartbeat through the intro).
  python3 src/utilities/plan_v6.py  -> src/v6/plan.json"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(f"{R}/src/v52/plan.json")); B = P["beat"]; bt = lambda n: round(round(n * B * 24) / 24, 4); fr = lambda t: round(round(t * 24) / 24, 4)
OD = json.load(open(f"{R}/production/voiceover/elevenlabs-odom/odom-lines.json")); WW = json.load(open(f"{R}/production/voiceover/elevenlabs-odom/whisper-words.json"))
VO, VM, T = P["vo"], P["vo_meta"], P["V5"]["T"]
def word_time(lid, src_t): return fr(VO[lid][0] + (src_t - OD[lid]["src_clip"][0]))
def ww(text, lo, hi):
    for w in WW:
        if w["text"].strip().lower().strip(".,?") == text and lo <= w["timestamp"][0] <= hi: return w["timestamp"][0]
    return None
# ---- 3D corridor fly-through (under the first question words) + crash into the type
T["fly0"], T["fly1"] = bt(11), bt(12.5)
P["V5"]["T"] = T
P["V5"]["logoParticles"] = dict(t0=fr(T["mark"] - 1.25), t1=fr(T["mark"] + 0.25), n=6000); T["l0"] = fr(T["mark"] - 1.3)
# ---- letterbox opens exactly on POWER
P["letterbox"] = dict(open=fr(VM["v4_13"]["keyAt"] - 0.02), dur=0.35)
# ---- kinetic key words (film body time)
kw = []
def K(text, t, style="word", dur=1.0): kw.append(dict(text=text, t=fr(t), dur=dur, style=style))
t = ww("products", 12.5, 13.6); K("PRODUCTS.", word_time("v4_05", t) if t else VO["v4_05"][0] + 1.2, "word", 0.9)
K("ATTENTION", VM["v4_06"]["keyAt"], "glitch", 1.25)
t = ww("content", 21.5, 22.4); K("CONTENT.", word_time("v4_08", t) if t else VO["v4_08"][0] + 1.8, "word", 0.85)
t = ww("hits", 23.0, 24.2); K("● RECORD", word_time("v4_09", (t or 23.54) + 0.45), "rec", 0.85)
K("NEVER GETS WATCHED.", VO["v4_10"][0] + VM["v4_10"]["onset"] + 0.85, "word", 1.15)
t = ww("no", 29.6, 30.3); K("no power.", word_time("v4_12", t) if t else VO["v4_12"][0] + 1.0, "whisper", 1.2)
# ---- flares (anamorphic streaks) + light leaks
flares = sorted({fr(x) for x in [P["drops"][0], VM["v4_06"]["keyAt"], P["open"]["title"], T["surge"], VM["v4_13"]["keyAt"], P["drops"][2], T["dotland"], bt(10.5), T["fly1"]]})
leaks = [fr(x) for x in [0.05, bt(14), P["scenes"][1]["start"] + 0.5, T["surge"] + 0.1, P["scenes"][4]["start"], P["scenes"][5]["start"], T["mark"] - 0.4]]
# ---- trailer SFX
sfx = list(P["sfx"])
def S(t, kind, g, pan=0.0, **kw2): sfx.append(dict(t=round(t, 4), kind=kind, g=g, pan=pan, **kw2))
S(0.0, "heartbeat", 0.32, dur=bt(11) - 0.1)                                               # heartbeat carried through the intro
for d in (P["drops"][0], VM["v4_06"]["keyAt"], T["surge"], VM["v4_13"]["keyAt"], P["drops"][2]): S(d - 0.9, "revhit", 0.55)
S(T["surge"], "braaam", 0.85)
for s in P["scenes"][3:6]: S(s["start"] - 1.6, "riser", 0.22, dur=1.6); S(s["start"] - 0.1, "whoosh", 0.3)
S(T["fly0"] - 0.05, "whoosh", 0.45); S(T["fly0"], "riser", 0.35, dur=T["fly1"] - T["fly0"]); S(T["fly1"], "shatter", 0.6); S(T["fly1"], "impact", 0.7)
for k in kw: S(k["t"], "glitch", 0.3 if k["style"] != "whisper" else 0.12); S(k["t"], "pop", 0.18)
S(P["V5"]["logoParticles"]["t0"], "riser", 0.35, dur=P["V5"]["logoParticles"]["t1"] - P["V5"]["logoParticles"]["t0"]); S(T["dotland"], "shockwave", 0.5)
sfx.sort(key=lambda e: e["t"])
P["open"]["whips"] = [[sh["t0"], (1 if k % 2 else -1)] for k, sh in enumerate(P["open"]["shots"]) if sh["kind"] == "vid" and sh["t0"] > 0.1]
P["hook"]["eyeMs"] = 14.0   # an open eye (9.3 s lands in a blink)
P.update(version="v6", sfx=sfx, kinetic=kw, flares=flares, leaks=leaks)
os.makedirs(f"{R}/src/v6", exist_ok=True); json.dump(P, open(f"{R}/src/v6/plan.json", "w"), indent=1)
print("plan v6:", len(sfx), "sfx;", [(k["text"], k["t"]) for k in kw], "letterbox", P["letterbox"])
