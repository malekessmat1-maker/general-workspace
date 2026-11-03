#!/usr/bin/env python3
"""POWER v5: the v4.1 cue sheet (same script, the client's Odom VO, ~91 s timing) + the 3D camera layer cues -> src/v5/plan.json.
Adds: panel layout + camera keys for the cold-open fly-through (whips on the cuts), 3D type slams (on the spoken words), the EMPIRES shatter,
POWER ON (surge / shockwave / extruded POWER on the stressed word), the 3D P-mark, letterbox 2.39:1 -> 16:9 at the POWER ON drop,
camera shakes on every 3D slam, and the extra SFX for those moves (whip pans follow the camera direction).
  python3 src/utilities/plan_v5.py   (needs src/v41/plan.json:  PV=v41 python3 src/utilities/plan_v4.py)"""
import json, os, math
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = json.load(open(os.environ.get("BASE", f"{R}/src/v41/plan.json"))); B = P["beat"]; fr = lambda t: round(round(t * 24) / 24, 4)
SC = {s["id"]: s for s in P["scenes"]}; T8 = P["T8v4"]; VM = P["vo_meta"]; OC = P["open"]
# ---- cold-open panels (image shots) + camera keys
shots = OC["shots"]; panels = []; keys = []; DIST = 2.15; z = 0.0; side = 1; k = 0
for sh in shots:
    if sh["kind"] != "img": continue
    x = 1.25 * side * (0.6 + 0.4 * ((k * 37) % 5) / 4); y = 0.35 * math.sin(k * 1.7); rot = -0.28 * side
    sat = 0.45 if sh["t1"] - sh["t0"] > 1.0 else 0.62
    panels.append(dict(src=sh["src"], pos=[round(x, 3), round(y, 3), round(z, 3)], rot=rot, sat=sat, t0=sh["t0"], t1=sh["t1"]))
    n = [math.sin(rot), 0, math.cos(rot)]   # panel normal
    near = [x + n[0] * DIST, y, z + n[2] * DIST]; far = [x + n[0] * (DIST + 0.9), y + 0.08, z + n[2] * (DIST + 0.9)]
    slow = sh["t1"] - sh["t0"] > 1.0; roll = 0.06 * side if not slow else 0.0
    keys.append(dict(t=round(sh["t0"] + (0.1 if not slow else 0.0), 4), p=far if slow else [near[0] + 0.25 * side, near[1], near[2] + 0.35], l=[x, y, z], whip=True, roll=roll))
    keys.append(dict(t=round(sh["t1"] - 0.1, 4), p=near if slow else [near[0] - 0.1 * side, near[1], near[2] - 0.15], l=[x, y, z], whip=False, roll=0.0))
    z -= 4.6; side *= -1; k += 1
keys[0]["t"] = 0.0
depth = -z + 6
# ---- cues
q = OC["q"]; title = OC["title"]; a3 = SC["v4-a3"]; a12 = SC["v4-a12"]
T = dict(q0=q[0][1], qOut=OC["qout"], title=title, shatter=fr(title + 1.25), gridIn=fr(a12["start"] + 2 * B), typeEnd=fr(a12["start"] + 2 * B + 0.35),
         p0=fr(a3["start"]), surge=P["drops"][1], powerKey=VM["v4_13"]["keyAt"], powerOut=fr(a3["start"] + 5.0 * B), p1=fr(a3["start"] + 5.3 * B),
         l0=fr(T8["mark"] - 0.05), l1=P["dur"], mark=T8["mark"], dotland=T8["dotland"], endcard=T8["endcard"])
shakes = [[w[1], 0.05, 0.25] for w in q] + [[title + i * 0.1, 0.09, 0.35] for i in range(3)] + [[T["shatter"], 0.06, 0.5], [P["drops"][0], 0.1, 0.5], [VM["v4_06"]["keyAt"], 0.12, 0.6],
          [T["surge"], 0.16, 0.8], [T["powerKey"], 0.1, 0.45], [VM["v4_16"]["keyAt"], 0.06, 0.35], [VM["v4_20"]["keyAt"], 0.06, 0.4], [P["drops"][2], 0.12, 0.6], [T8["dotland"], 0.05, 0.4]]
caHits = [title, title + 0.1, title + 0.2, T["shatter"]]
punches = [[sh["t0"], sh["t1"]] for sh in shots if sh["kind"] == "vid"]   # DOM video punches: video is composited under the WebGL canvas -> hide it there
V5 = dict(punches=punches, internalW=1280, font="assets/fonts3d/geist-800.json", panels=panels, camKeys=keys, depth=depth, q=q, T=T, shakes=shakes, caHits=caHits,
          logo=dict(size=1.075, y=0.611, endDy=0.367), logoV=dict(size=0.965, y=0.975, endDy=0.585))
# DOM rig shakes (CSS, whole frame) on the biggest hits only, in px at 1080p
rig = [[P["drops"][0], 10, 0.45], [VM["v4_06"]["keyAt"], 12, 0.5], [title, 8, 0.3], [T["surge"], 16, 0.7], [T["powerKey"], 9, 0.4], [VM["v4_16"]["keyAt"], 6, 0.3],
       [VM["v4_20"]["keyAt"], 6, 0.35], [P["drops"][2], 12, 0.55], [T8["dotland"], 5, 0.35]]
letterbox = dict(open=T["surge"], dur=0.55)
# ---- SFX additions (on top of the v4.1 cue list): 3D type slams get low-end, the shatter, the shockwave, whip pans that follow the camera
sfx = list(P["sfx"])
def S(t, kind, g, pan=0.0, **kw): sfx.append(dict(t=round(t, 4), kind=kind, g=g, pan=pan, **kw))
for w, t in q: S(t, "slam", 0.32, 0.0)
for i in range(3): S(title + i * 0.1, "slam", 0.45, (i - 1) * 0.3)
S(T["shatter"], "shatter", 0.7); S(T["shatter"] + 0.1, "whoosh", 0.35, 0.4)
S(T["surge"], "shockwave", 0.65); S(T["powerKey"], "slam", 0.5)
for a, b in zip(keys[1::2], keys[2::2]):   # each whip: pan from where the camera leaves to where it lands
    if b["t"] - a["t"] < 0.5: pan = max(-0.8, min(0.8, (b["l"][0] - a["l"][0]) * 0.35)); S(a["t"], "whoosh_s", 0.22, pan)
S(T["mark"], "whoosh", 0.3); S(T8["dotland"] + 0.1, "shimmer", 0.25)
sfx.sort(key=lambda e: e["t"])
plan = dict(P); plan.update(version="v5", V5=V5, rig=rig, letterbox=letterbox, sfx=sfx)
OUTF = os.environ.get("OUT", f"{R}/src/v5/plan.json"); os.makedirs(os.path.dirname(OUTF), exist_ok=True); json.dump(plan, open(OUTF, "w"), indent=1)
print("plan v5:", len(panels), "panels,", len(keys), "camera keys,", len(sfx), "sfx; T =", {k: round(v, 2) for k, v in T.items()})
