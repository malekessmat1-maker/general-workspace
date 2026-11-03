#!/usr/bin/env python3
"""POWER v5.1 "creator empathy + juicy" pass: v5 cue sheet + creator-POV UI moments (LOW POWER), juicy before/after snaps + Three levels
(end of EDITING), streamer-pack alert pops (MOTION), "they get it" creator lines (GROWTH), warm groove under the creator moments.
VO is fixed (the client's Odom read); all new storytelling is on-screen text, visuals and SFX on the same beat grid.
  python3 src/utilities/plan_v51.py   (needs src/v5/plan.json)"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(os.environ.get("BASE", f"{R}/src/v5/plan.json"))); B = P["beat"]; bt = lambda n: round(round(n * B * 24) / 24, 4)
SRC_PHASE = 0.668
# ---- creator POV (beats 28..35.5): 7 windows, 1 beat each
cs, ce = bt(27.75), bt(35.5)
ct = [bt(28 + i) for i in range(7)]
creator = dict(start=cs, dur=round(ce - cs, 4), t=[round(t - cs, 4) for t in ct], end=round(ce - cs, 4), dur_=0,
               chat=[round(ct[4] - cs + k * 0.15, 4) for k in range(4)], toast=[round(ct[1] - cs + 0.25, 4), round(ct[5] - cs + 0.3, 4)])
creator["dur"] = round(ce - cs, 4)
# ---- juice (beats 59..64)
js, je = bt(59), bt(64)
JB = [59, 59.5, 60, 60.5, 61, 62, 63, 64]
juice = dict(start=js, dur=round(je - js, 4), s=[round(bt(b) - js, 4) for b in JB])
jframes = [("j0", "robert-edit", 0, 2, 1.2, "", True), ("j1", "robert-raw", 2, 3, 1.2, "grey", False), ("j2", "robert-edit", 3, 4, 1.6, "", False),
           ("j3", "iman-edit", 4, 5, 3.0, "", False), ("j4", "level-medium", 5, 6, 3.8, "", False), ("j5", "level-complex", 6, 7, 4.6, "", False)]
juice["frames"] = [dict(id=i, src=f"assets/footage/v31/{s}.mp4", t0=juice["s"][a], t1=juice["s"][b], ms=ms, cls=c, crop=cr) for i, s, a, b, ms, c, cr in jframes]
# ---- overlay: alerts (beats 70..70.9) + payoff lines (beats 80..87)
os_, oe = bt(69.5), bt(88)
alerts = [bt(70), bt(70.25), bt(70.5)]; aEnd = bt(70.9)
LINES = [(80, 81, "You film it."), (81, 83, "We make it <i>hit.</i>"), (83, 84.5, "Long streams → <i>short clips.</i>"), (84.5, 86, "Raw footage → <i>retention edits.</i>"),
         (86, 87, "Built for <i>creators. streamers. brands.</i>")]
overlay = dict(start=os_, dur=round(oe - os_, 4), alerts=[round(t - os_, 4) for t in alerts], alertsEnd=round(aEnd - os_, 4),
               lines=[[round(bt(a) - os_, 4), round(bt(b) - os_, 4)] for a, b, _ in LINES], html=[h for _, _, h in LINES])
# ---- music: a warm, filtered groove under the creator moments
mus = []
for m in P["music"]:
    if m["fx"] == "lowpass" and abs(m["f0"] - bt(26)) < 0.05:
        mus += [dict(f0=bt(26), f1=bt(28), s0=m["s0"], fx="lowpass"), dict(f0=bt(28), f1=bt(35.5), s0=round(SRC_PHASE + 52 * B, 4), fx="groove"),
                dict(f0=bt(35.5), f1=m["f1"], s0=round(m["s0"] + 9.5 * B, 4), fx="lowpass")]
    else: mus.append(m)
# ---- SFX on the same sheet
sfx = list(P["sfx"])
def S(t, kind, g, pan=0.0, **kw): sfx.append(dict(t=round(t, 4), kind=kind, g=g, pan=pan, **kw))
for i, t in enumerate(ct): S(t, "ping", 0.26, (i % 2 - 0.5) * 0.6); S(t, "click", 0.4); S(t - 0.08, "whoosh_s", 0.14)
for k in range(10): S(ct[1] + 0.05 + k * 0.07, "tick", 0.12, -0.3 + 0.06 * k)          # scrubbing 400 clips
S(ct[2] + 0.3, "blip", 0.2); S(ct[3] + 0.35, "pop", 0.3, 0.5)
for t in creator["chat"]: S(cs + t, "pop", 0.25, 0.3)
for t in creator["toast"]: S(cs + t, "ping", 0.3, 0.6)
S(ct[5] + 0.2, "blip", 0.18, -0.2)
for k in range(3): S(ct[6] + 0.15 + k * 0.13, "tick", 0.14)
for b in JB[1:7]: t = bt(b); S(t - 0.12, "whoosh_s", 0.3); S(t, "pop", 0.4); S(t, "slam", 0.42)
S(bt(63) + 0.08, "riser", 0.25, dur=0.42); S(bt(63) + 0.5, "impact", 0.5)
for i, t in enumerate(alerts): S(t, "ping", 0.38, (i - 1) * 0.4); S(t, "pop", 0.35)
for a, b, _ in LINES: S(bt(a), "slam", 0.33); S(bt(a), "pop", 0.3)
sfx.sort(key=lambda e: e["t"])
plan = dict(P); plan.update(version="v5.1", music=mus, sfx=sfx, creator=creator, juice=juice, overlay=overlay)
OUTF = os.environ.get("OUT", f"{R}/src/v51/plan.json"); os.makedirs(os.path.dirname(OUTF), exist_ok=True); json.dump(plan, open(OUTF, "w"), indent=1)
print("plan v5.1:", len(sfx), "sfx; creator", creator["t"], "juice", juice["s"])
