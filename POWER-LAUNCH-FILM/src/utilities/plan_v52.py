#!/usr/bin/env python3
"""POWER v5.2 — thriller intro + external footage, on top of v5.1. VO (client's Odom read) and its relative timing are FIXED.
A 1.583 s pre-VO HOOK (static / SIGNAL LOST -> heartbeat strobe of legend frames -> an eye snapping open) is prepended: the whole v5.1
film runs 38 frames later (HOOK offset), so every existing sync is kept. The cold open is re-cut with real footage (Mixkit Free, verified per
clip page; NASA PD): laptop-glow eyes for "dorm room", three hard FAIL hits + a successful launch for "failed three times", an ATTENTION montage
(concert phones, arena lights, raised hands, screen-lit eyes, crowds) with a spinning view counter, a night-skyline plate behind the 3D title;
real stock behind the creator moments and an audience card in GROWTH.
  python3 src/utilities/plan_v52.py  -> src/v52/plan.json"""
import json, os, subprocess
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(f"{R}/src/v41/plan.json")); B = P["beat"]; bt = lambda n: round(round(n * B * 24) / 24, 4)
HOOK = 38 / 24
V = "assets/footage/v52/"; IMG = "assets/founders/img/"; NASA = "assets/founders/video/"
# ---- re-cut cold-open shot list (beats; kinds: img = 3D panel, vid = full-frame punch, bgvid = plate under the 3D type)
OPEN = [
 (0, 3, "img", IMG + "apple-garage.jpg", 0, "50% 55%", "LOS ALTOS · 1976"),
 (3, 4, "img", "assets/historical/commons/apple-1-1976-chm-CCBYSA4.jpg", 0, "50% 50%", ""),
 (4, 5, "vid", V + "mk-48010.mp4", 3.0, "50% 45%", ""),                       # laptop glow on tired eyes, night
 (5, 7, "img", IMG + "zuck-2005.jpg", 0, "50% 30%", "CAMBRIDGE · 2004"),
 (7, 9, "img", "assets/historical/commons/falcon1-flight4-2008-CCBYSA3.jpg", 0, "50% 50%", "FALCON 1 · 2006–2008"),
 (9, 9.5, "vid", V + "mk-48288.mp4", 1.0, "50% 50%", "FAIL · 01"),
 (9.5, 10, "vid", V + "mk-48305.mp4", 0.45, "50% 50%", "FAIL · 02"),
 (10, 10.5, "vid", V + "mk-38818.mp4", 1.05, "50% 50%", "FAIL · 03"),
 (10.5, 11, "vid", NASA + "nasa-pace-liftoff.mp4", 4.6, "50% 60%", "LIFTOFF"),
 # 11-14: freeze -> the question in 3D type
 (14, 14.5, "vid", NASA + "nasa-pace-liftoff.mp4", 3.2, "50% 60%", ""),
 (14.5, 15, "img", IMG + "jobs-iphone-2007-b.jpg", 0, "50% 35%", ""),
 (15, 15.5, "img", IMG + "gates-2014.jpg", 0, "50% 25%", ""),
 (15.5, 16, "img", IMG + "zuck-f8-2008-a.jpg", 0, "50% 35%", ""),
 (16, 16.5, "img", IMG + "bezos-2005.jpg", 0, "50% 30%", ""),
 (16.5, 17, "img", IMG + "musk-press.jpg", 0, "50% 35%", ""),
 (17, 17.5, "vid", V + "mk-32590.mp4", 6.0, "50% 50%", ""),                  # phones up at a concert
 (17.5, 18, "vid", V + "mk-22427.mp4", 2.0, "50% 50%", ""),                  # an arena of lights
 (18, 18.5, "img", IMG + "jobs-leopard-2008.jpg", 0, "50% 35%", ""),
 (18.5, 19, "vid", V + "mk-13192.mp4", 6.0, "50% 50%", ""),                  # hands raised in an audience
 (19, 19.5, "img", IMG + "bezos-robotcoop-2005.jpg", 0, "50% 35%", ""),
 (19.5, 20, "vid", V + "mk-14771.mp4", 1.5, "50% 50%", ""),                  # screens reflected in eyes
 (20, 20.5, "vid", V + "mk-47911.mp4", 4.0, "50% 50%", ""),                  # an eye lit by a screen
 (20.5, 21, "vid", V + "mk-4401.mp4", 6.0, "50% 50%", ""),                   # crowds at a crossing
 (21, 21.5, "img", IMG + "jobs-gates-2007.jpg", 0, "50% 40%", ""),
 (21.5, 23.5, "vid", NASA + "landing.mp4", 15.6, "50% 55%", ""),             # touchdown = "pay ATTENTION"
 (23.5, 24, "vid", V + "mk-14084.mp4", 4.0, "50% 50%", ""),                  # a crowd jumping
 (24, 26, "bgvid", V + "mk-40654.mp4", 3.0, "50% 60%", ""),                  # night skyline behind ATTENTION BUILT EMPIRES.
]
VPOS = {"apple-garage": "28% 55%", "jobs-iphone-2007-b": "36% 40%", "zuck-f8-2008-a": "88% 45%", "bezos-robotcoop-2005": "45% 40%", "jobs-leopard-2008": "44% 40%",
        "jobs-gates-2007": "58% 40%", "musk-press": "50% 40%"}
shots = [dict(t0=bt(a), t1=bt(b), kind=k, src=s, ms=ms, pos=pos, vpos=VPOS.get(os.path.basename(s).rsplit(".", 1)[0], pos), stamp=st) for a, b, k, s, ms, pos, st in OPEN]
P["open"]["shots"] = shots
os.makedirs(f"{R}/src/v52", exist_ok=True); json.dump(P, open(f"{R}/src/v52/base.json", "w"), indent=1)
env = dict(os.environ, BASE=f"{R}/src/v52/base.json", OUT=f"{R}/src/v52/v5.json")
subprocess.run(["python3", f"{R}/src/utilities/plan_v5.py"], env=env, check=True)
env = dict(os.environ, BASE=f"{R}/src/v52/v5.json", OUT=f"{R}/src/v52/v51.json")
subprocess.run(["python3", f"{R}/src/utilities/plan_v51.py"], env=env, check=True)
Q = json.load(open(f"{R}/src/v52/v51.json"))
# the 3D layer: bgvid is not a punch (the skyline plays UNDER the 3D type)
Q["V5"]["punches"] = [[s["t0"], s["t1"]] for s in shots if s["kind"] == "vid"]
sfx = list(Q["sfx"])
def S(t, kind, g, pan=0.0, **kw): sfx.append(dict(t=round(t, 4), kind=kind, g=g, pan=pan, **kw))
S(0.0, "riser", 0.32, dur=bt(14) - 0.1)                                            # the long build into the first drop
S(bt(4) - 0.06, "whoosh_s", 0.3); S(bt(4), "shutter", 0.4)
for k, b in enumerate((9, 9.5, 10)): S(bt(b), "impact", 0.75); S(bt(b), "boom", 0.55); S(bt(b) - 0.05, "whoosh_s", 0.3, (k - 1) * 0.5)
S(bt(10.5), "impact", 0.9); S(bt(10.5), "shockwave", 0.5)                                # success
S(bt(11), "tapestop_hit", 0.8); S(bt(11) + 0.05, "heartbeat", 0.55, dur=bt(14) - bt(11) - 0.1)   # the freeze
for b in (17, 17.5, 18.5, 19.5, 20, 20.5, 23.5): S(bt(b), "slam", 0.28)
for k in range(14): S(bt(18) + k * 0.25, "tick", 0.1, 0.5)                            # the view counter spinning
S(bt(24) - 0.3, "whoosh", 0.3)
sfx.sort(key=lambda e: e["t"])
# hook (pre-roll, hook-local seconds)
hook = dict(dur=HOOK, strobe=[[0.52, IMG + "jobs-leopard-2008.jpg"], [0.70, IMG + "zuck-f8-2008-a.jpg"], [0.88, IMG + "musk-press.jpg"]], eye=1.02, eyeSrc=V + "mk-48017.mp4", eyeMs=9.3,
            sfx=[dict(t=0.0, kind="static", g=0.5, dur=0.5), dict(t=0.0, kind="impact", g=0.6), dict(t=0.5, kind="heartbeat", g=0.8, dur=0.5), dict(t=0.52, kind="shutter", g=0.4),
                 dict(t=0.70, kind="shutter", g=0.4), dict(t=0.88, kind="shutter", g=0.4), dict(t=1.02, kind="impact", g=0.9), dict(t=1.02, kind="boom", g=0.7), dict(t=0.9, kind="whoosh_s", g=0.35)])
counter = dict(t0=bt(18), t1=bt(22), at=bt(22))
creatorBg = [dict(src=V + "mk-24063.mp4", t0=0, i0=0, i1=2, ms=0.5), dict(src=V + "mk-51614.mp4", i0=2, i1=4, ms=0.5), dict(src=V + "mk-41273.mp4", i0=4, i1=6, ms=2.0), dict(src=V + "mk-8784.mp4", i0=6, i1=7, ms=3.0)]
audience = [dict(src=V + "mk-21364.mp4", b0=80, b1=82.5, ms=3.0), dict(src=V + "mk-13168.mp4", b0=82.5, b1=85, ms=4.0), dict(src=V + "mk-4911.mp4", b0=85, b1=87, ms=2.0)]
Q.update(version="v5.2", sfx=sfx, hook=hook, hookOffset=HOOK, counter=counter, creatorBg=creatorBg, audience=[dict(a, t0=bt(a["b0"]), t1=bt(a["b1"])) for a in audience])
json.dump(Q, open(f"{R}/src/v52/plan.json", "w"), indent=1)
print("plan v5.2: hook", HOOK, "s; film", round(Q["dur"] + HOOK, 3), "s;", len(sfx), "sfx; punches", len(Q["V5"]["punches"]))
