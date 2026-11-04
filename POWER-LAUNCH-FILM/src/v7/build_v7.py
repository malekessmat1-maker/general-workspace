#!/usr/bin/env python3
"""POWER v7 builder: src/v7/plan.json -> formats/v7.html (+ index.html, which HyperFrames renders).
One root composition: timed <video class="clip"> shots inside untimed wrappers (camera moves / whips), timed graphic-scene
clips (collage, switch panel, document recreation, NLE timeline, calendar, grids, end card), overlays, and a word-synced
caption layer (every word appears on the frame nearest its VO start). Usage: python3 src/v7/build_v7.py [--no-index]"""
import os, sys, json, html, random
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = lambda *p: os.path.join(ROOT, *p)
PVV = os.environ.get("PV", "v7"); V71 = PVV == "v71"; V72 = PVV == "v72"; V84 = PVV in ("v84", "v84logo"); V83 = PVV in ("v83", "v84", "v84logo"); V82 = PVV in ("v82", "v83", "v84", "v84logo"); V8 = PVV in ("v8", "v82", "v83", "v84", "v84logo")
PL = json.load(open(P({"v84logo": "src/v8/plan84logo.json", "v84": "src/v8/plan84.json", "v83": "src/v8/plan83.json", "v82": "src/v8/plan82.json", "v8": "src/v8/plan.json", "v72": "src/v7/plan72.json", "v71": "src/v7/plan71.json"}.get(PVV, "src/v7/plan.json"))))
DUR = PL["dur"]; ST = "assets/v7/stills/"
esc = html.escape
R = random.Random(7)

GRADE = {"bw": "grayscale(1) contrast(1.18) brightness(0.98)", "warm": "sepia(0.22) saturate(1.18) contrast(1.06) brightness(1.02)",
         "cool": "saturate(0.85) hue-rotate(-8deg) contrast(1.1) brightness(0.92)", "raw": "contrast(1.04) saturate(1.05)",
         "dim": "grayscale(0.6) brightness(0.42) contrast(1.1) blur(3px)",
         "silver": "grayscale(1) sepia(0.32) contrast(1.22) brightness(0.96)", "leader": "sepia(0.25) contrast(1.05)",
         "faded": "saturate(0.72) sepia(0.28) contrast(1.06) brightness(0.98)", "modern": "contrast(1.04) saturate(1.05)",
         "plate": "blur(9px) brightness(0.5) saturate(1.15) contrast(1.05)",   # v8.1: plate under the word cards (no foreign text readable)
         "bw2warm": "grayscale(1) contrast(1.18)", "warm2bw": "sepia(0.22) saturate(1.18) contrast(1.06)"}

def panel(pid, labels=("HOOK", "CUT", "MULTIPLIER"), on=()):
    u = []
    for k, lab in enumerate(labels):
        st = " on" if k in on else ""
        u.append(f'<div class="sw{st}" id="{pid}-s{k}"><div class="led" id="{pid}-l{k}"></div><div class="hous"><div class="lev" id="{pid}-v{k}"></div></div>'
                 f'<div class="lab"><b>0{k + 1}</b>{lab}</div></div>')
    return f'<div class="panel" id="{pid}"><div class="screws"></div>{"".join(u)}<div class="brand">POWER · MASTER</div></div>'

SIL = ('<svg viewBox="0 0 300 360" class="sil"><defs><radialGradient id="SGID" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#3a3a40"/><stop offset="1" stop-color="#121214"/></radialGradient></defs>'
       '<rect width="300" height="360" fill="url(#SGID)"/><circle cx="150" cy="140" r="62" fill="#050506"/><path d="M30 360 C40 260 90 228 150 228 C210 228 260 260 270 360 Z" fill="#050506"/></svg>')

body, js = [], []
# ---------------- video shots ----------------
def vid(vid_id, src, t0, t1, ms, grade, pos, track):
    if V8 and t0 > 0.05:   # v8: the clip starts one frame early (in-point pulled back a frame) so its first visible frame is never blank; the wrapper decides visibility
        e = 1 / 24; t0 = round(t0 - e, 4); ms = round(max(0.0, ms - e), 4)
    return (f'<video id="{vid_id}" class="clip" src="{src}" muted playsinline style="object-position:{pos};filter:{GRADE[grade]}" '
            f'data-start="{round(t0, 4)}" data-duration="{round(t1 - t0, 4)}" data-media-start="{ms}" data-track-index="{track}"></video>')
for n, s in enumerate(PL["shots"]):
    L = s["layout"]
    if L == "academy":
        body.append(f'<div class="shot academy" id="sh{n}"><div class="cam" id="cam{n}">' + vid(f"v{n}", s["src"], s["t0"], s["t1"], s["ms"], s["grade"], s["pos"], 1 + n % 2) + '</div></div>')
        continue
    if L == "grid3":
        cells = "".join(f'<div class="cell3 c{j}" id="sh{n}c{j}">' + vid(f"v{n}_{j}", src, st, s["t1"], cm, s["grade"], "50% 50%", 1) + '</div>' for j, (src, st, cm) in enumerate(s["cells"]))
        body.append(f'<div class="shot grid3" id="sh{n}"><div class="cam" id="cam{n}">{cells}</div></div>')
        continue
    WALL = lambda: '<div class="wall8">' + "".join(f'<div class="wrow" id="sh{n}w{r}">' + "".join(f'<img src="assets/v8/stills/wall-{((r * 5 + k) % 16) + 1:02d}.jpg" alt=""/>' for k in range(12)) + '</div>' for r in range(4)) + '</div>'
    if L == "player":
        body.append(f'<div class="shot player" id="sh{n}">' + (WALL() if V83 else "") + f'<div class="cam" id="cam{n}"><div class="pbox" id="sh{n}pb">' + vid(f"v{n}", s["src"], s["t0"], s["t1"], s["ms"], s["grade"], s["pos"], 1) + '</div></div></div>')
        continue
    if L == "mosaic":
        cells = ""
        for j, c in enumerate(s["cells"]):
            x, y, w, h = c.get("r", [0, 0, 100, 100]); fl = {"x": "scaleX(-1)", "y": "scaleY(-1)", "xy": "scale(-1,-1)"}.get(c.get("flip", ""), "")
            lab = f'<span class="mlab">{s["labels"][j]}</span>' if s.get("labels") else ""
            cells += (f'<div class="mcell" id="sh{n}c{j}" style="left:{x}%;top:{y}%;width:{w}%;height:{h}%"><div class="mflip" style="transform:{fl or "none"}">'
                      + vid(f"v{n}_{j}", c["src"], c["t"], s["t1"], c["ms"], c.get("grade", s["grade"]), "50% 50%", 1) + f'</div>{lab}</div>')
        body.append(f'<div class="shot mosaic{" acad" if s["t0"] < PL["aspect"][1][0] else ""}" id="sh{n}"><div class="cam" id="cam{n}">{cells}</div></div>')
        continue
    if L == "feed":
        cards = "".join(f'<div class="fcard" id="sh{n}k{j}">' + vid(f"v{n}_{j}", c["src"], s["t0"], s["t1"], c["ms"], s["grade"] if "zoo" not in c["src"] else "raw", "50% 50%", 1) + '</div>' for j, c in enumerate(s["cells"]))
        body.append(f'<div class="shot feed" id="sh{n}">{WALL()}<div class="cam" id="cam{n}"><div class="fcol" id="sh{n}col">{cards}</div></div></div>')
        continue
    if L == "phone":
        body.append(f'<div class="shot phone" id="sh{n}">{WALL()}<div class="cam" id="cam{n}"><div class="phbox" id="sh{n}ph">' + vid(f"v{n}", s["src"], s["t0"], s["t1"], s["ms"], s["grade"], s["pos"], 1) + '</div></div></div>')
        continue
    if L == "wipe":
        body.append(f'<div class="shot wipe" id="sh{n}"><div class="cam" id="cam{n}">' + vid(f"v{n}", s["src"], s["t0"], s["t1"], s["ms"], "raw", s["pos"], 1)
                    + f'<div class="wedit" id="sh{n}e">' + vid(f"v{n}_e", s["edit"], s["t0"], s["t1"], s["edit_ms"], "modern", "50% 50%", 2) + '</div>'
                    + f'<span class="wl l" id="sh{n}l1">RAW FOOTAGE</span><span class="wl r" id="sh{n}l2">POWER EDIT</span><i class="wbar" id="sh{n}bar"></i></div></div>')
        continue
    if L == "grid4":
        cells = "".join(f'<div class="cell4 q{j}" id="sh{n}c{j}">' + vid(f"v{n}_{j}", src, st, s["t1"], 0.0, s["grade"], "50% 50%", 1) + '</div>' for j, (src, st) in enumerate(s["cells"]))
        body.append(f'<div class="shot grid4" id="sh{n}"><div class="cam" id="cam{n}">{cells}</div></div>')
    elif L == "card":
        body.append(f'<div class="shot card" id="sh{n}"><div class="tex"></div><div class="tilt"><div class="cam" id="cam{n}">'
                    + vid(f"v{n}", s["src"], s["t0"], s["t1"], s["ms"], s["grade"], s["pos"], 1 + n % 2) + '</div></div></div>')
    else:
        cls = "shot framed" if L == "framed" else "shot"
        body.append(f'<div class="{cls}" id="sh{n}"><div class="cam" id="cam{n}">' + vid(f"v{n}", s["src"], s["t0"], s["t1"], s["ms"], s["grade"], s["pos"], 1 + n % 2) + '</div>'
                    + ('<div class="flab">1 VIDEO = 1 SHOT</div>' if L == "framed" else "") + '</div>')
# ---------------- graphic scenes ----------------
def scene_open(k, s, extra=""):
    d = round(s["t1"] - s["t0"], 4)
    return f'<div class="clip scene {s["kind"]} {extra}" id="g{k}" data-start="{s["t0"]}" data-duration="{d}" data-track-index="{3 + k % 2}"><div class="in" id="g{k}i">'
for k, s in enumerate(PL["scenes"]):
    K = s["kind"]; h = scene_open(k, s)
    if K == "collage":
        n = len(s["pics"]); slots = [(0.16, 0.22, -7), (0.62, 0.18, 5), (0.36, 0.52, -3), (0.78, 0.58, 8), (0.12, 0.64, 4)] if n == 5 else [(0.10, 0.16, -6), (0.55, 0.12, 4), (0.20, 0.55, 5), (0.62, 0.56, -5)]
        for j, p in enumerate(s["pics"]):
            x, y, r = slots[j]; w = 520 if n == 5 else 640; hh = round(w * 0.5625)
            tape = '<i class="tape"></i>' if (s.get("tape") or j % 2 == 0) else ""
            h += f'<div class="pol" id="g{k}p{j}" style="left:{x * 1920:.0f}px;top:{y * 1080:.0f}px;width:{w}px"><div class="ph" style="height:{hh}px"><img src="{ST}{p}.jpg" alt=""/></div>{tape}</div>'
        h += '<div class="torn"></div>'
    elif K == "panel":
        h += f'<div class="glow"></div><div class="pwrap" id="g{k}w">{panel(f"g{k}pn", on=s["on"])}</div>'
    elif K == "wall":
        for j, p in enumerate(s["pics"]):
            h += f'<div class="tile" id="g{k}t{j}"><img src="{ST}{p}.jpg" alt=""/></div>'
    elif K == "chapter":
        h += (f'<div class="glow"></div><div class="ctitle"><span class="cn" id="g{k}n">{esc(s["n"])}</span> <span class="ct" id="g{k}t">{esc(s["title"])}</span></div>'
              f'<div class="pwrap low" id="g{k}w">{panel(f"g{k}pn", on=s["on"])}</div>')
    elif K == "retention":
        h += ('<div class="card rc"><div class="rch"><span class="mono">AUDIENCE RETENTION</span><span class="tagr">ILLUSTRATIVE GRAPH</span></div>'
              '<svg viewBox="0 0 1200 520" class="rg"><g class="grid">' + "".join(f'<line x1="0" x2="1200" y1="{y}" y2="{y}"/>' for y in (40, 160, 280, 400)) +
              '</g><rect id="RZ" x="0" y="20" width="200" height="460" class="zone"/>'
              '<path id="RL" class="rl" d="M0 40 C 60 60, 110 230, 200 270 S 420 320, 600 340 S 900 360, 1200 372"/>'
              '<circle id="RD" cx="200" cy="270" r="9" class="rd"/></svg>'
              '<div class="rx"><span>0:00</span><span>1:00</span><span>3:00</span><span>6:00</span><span>10:00</span></div>'
              '<div class="rnote" id="RN">the first minute</div></div>').replace('id="R', f'id="g{k}R')
    elif K == "namecard":
        h += (f'<div class="nbg"></div><div class="pol big" id="g{k}p" style="left:50%;top:50%"><div class="ph">{SIL.replace("SGID", f"sg{k}")}</div>'
              f'<div class="pcap">{esc(s["label"])}</div></div><div class="stand">NO FOOTAGE · NAME CARD</div>')
    elif K == "doc":
        bars = "".join(f'<div class="bar" style="width:{R.randint(55, 96)}%"></div>' for _ in range(5))
        bars2 = "".join(f'<div class="bar" style="width:{R.randint(50, 95)}%"></div>' for _ in range(6))
        words = "the first minute is the most important part of the whole video".split()
        line = " ".join(f'<span class="dw" id="g{k}w{j}"><i class="hl" id="g{k}h{j}"></i><span class="tx">{w}</span></span>' for j, w in enumerate(words))
        h += (f'<div class="desk"></div><div class="page" id="g{k}pg"><div class="dh"><span class="dt" id="g{k}dt">Production Guide</span><span class="mono dn">SECTION 01 · RETENTION</span></div>'
              f'<div class="rule"></div>{bars}<div class="key">{line}</div>{bars2}<div class="foot mono">PAGE 7</div></div>'
              f'<div class="rec mono">STYLISED RECREATION · NOT A REAL DOCUMENT</div>')
    elif K == "budget":
        cols = "".join(f'<div class="dc"><div class="ds" id="g{k}d{j}">' + "".join(f"<b>{(x + j * 3) % 10}</b>" for x in range(30)) + '</div></div>' for j in range(7))
        h += f'<div class="glow"></div><div class="money"><span class="cur">$</span>{cols}<div class="strike" id="g{k}x"></div></div><div class="mlab mono">PRODUCTION BUDGET</div>'
    elif K == "minute":
        h += f'<div class="glow"></div><svg class="ring" viewBox="0 0 600 600"><circle cx="300" cy="300" r="270" class="rbg"/><circle id="g{k}r" cx="300" cy="300" r="270" class="rfg"/></svg><div class="mtime mono" id="g{k}m">0:00</div>'
    elif K == "silence":
        pts = []
        for j in range(241):
            x = j * 8; a = (R.random() * 2 - 1) * (120 if j % 3 else 60) * (1 - abs(j - 120) / 160)
            pts.append(f"{x},{540 + a:.0f}")
        h += f'<svg class="wave" viewBox="0 0 1920 1080"><polyline id="g{k}wv" points="{" ".join(pts)}"/><line id="g{k}fl" x1="0" x2="1920" y1="540" y2="540"/></svg>'
    elif K == "timeline":
        segs = [("k", 14, "cz03"), ("d", 7, None), ("k", 18, "cz05"), ("d", 8, None), ("k", 16, "cz09"), ("k", 20, "cz06")] if os.path.exists(P(ST + "cz03.jpg")) else [("k", 14, "st04"), ("d", 7, None), ("k", 18, "st09"), ("d", 8, None), ("k", 16, "st01"), ("k", 20, "st03")]
        v1 = a1 = ""
        for j, (t, w, img) in enumerate(segs):
            if t == "k":
                v1 += f'<div class="sg k" id="g{k}v{j}" style="width:{w}%"><img src="{ST}{img}.jpg" alt=""/><span class="mono">CLIP_{j + 1:02d}</span></div>'
                bars = "".join(f'<i style="height:{R.randint(25, 95)}%"></i>' for _ in range(w * 3))
            else:
                v1 += f'<div class="sg d" id="g{k}v{j}" style="width:{w}%"><span class="mono">DEAD AIR</span></div>'
                bars = "".join(f'<i style="height:{R.randint(2, 6)}%"></i>' for _ in range(w * 3))
            a1 += f'<div class="sg {t}" id="g{k}a{j}" style="width:{w}%"><div class="wf">{bars}</div></div>'
        h += (f'<div class="nle"><div class="nlh mono"><span>SEQUENCE 01 · DAILY_VLOG</span><span id="g{k}tc">00:00:14:06</span></div>'
              f'<div class="ruler"></div><div class="trk"><span class="tl mono">V1</span><div class="row" id="g{k}rv">{v1}</div></div>'
              f'<div class="trk"><span class="tl mono">A1</span><div class="row" id="g{k}ra">{a1}</div></div><div class="ph2" id="g{k}ph"></div></div>')
    elif K == "calendar":
        cz = [f"cz{x:02d}" for x in range(1, 13)] if os.path.exists(P(ST + "cz01.jpg")) else [f"st{x:02d}" for x in range(1, 25)]
        pics = (["cz13"] if os.path.exists(P(ST + "cz13.jpg")) else []) + [cz[(j * 5) % len(cz)] for j in range(40)]
        cells = "".join(f'<div class="cell" id="g{k}c{j}"><img src="{ST}{pics[j]}.jpg" alt=""/><span class="mono">{j + 1}</span></div>' for j in range(40))
        h += f'<div class="cal"><div class="calh"><span class="serif2">Daily vlog</span><span class="mono" id="g{k}day">DAY 001</span></div><div class="cgrid">{cells}</div></div>'
    elif K == "genre":
        pics = [(f"cz{(j % 12) + 1:02d}" if (j % 3 == 0 and os.path.exists(P(ST + "cz01.jpg"))) else f"st{(j % 24) + 1:02d}") for j in range(35)]
        h += '<div class="gwall" id="g%dgw">' % k + "".join(f'<div class="gt"><img src="{ST}{p}.jpg" alt=""/></div>' for p in pics) + '</div><div class="vig2"></div>'
    elif K == "grid50":
        pics = [f"st{x:02d}" for x in range(1, 25)] + [f"pf{x:02d}" for x in range(1, 13)]
        tiles = "".join(f'<div class="gt5" id="g{k}t{j}"><img src="{ST}{pics[(j * 5) % len(pics)]}.jpg" alt=""/></div>' for j in range(50))
        h += f'<div class="g5" id="g{k}g">{tiles}</div><div class="one" id="g{k}one"><img src="{ST}st09.jpg" alt=""/></div><div class="cnt mono" id="g{k}cnt">50 CLIPS</div>'
    elif K == "split":
        fr = [("v", "st10", "50% 50%"), ("v", "st09", "50% 50%"), ("v", "st05", "50% 30%"), ("s", "st07", "50% 50%"), ("v", "st06", "50% 30%"),
              ("p", "st02", "50% 40%"), ("v", "st23", "50% 30%"), ("s", "st11", "50% 50%"), ("v", "st24", "50% 30%")]
        h += f'<div class="wide" id="g{k}wd"><img src="{ST}st10.jpg" alt=""/></div><div class="frow" id="g{k}fr">'
        for j, (t, p, op) in enumerate(fr):
            h += (f'<div class="pf {t}" id="g{k}f{j}"><img src="{ST}{p}.jpg" alt="" style="object-position:{op}"/><div class="ui"><i class="pb"><b style="width:{R.randint(20, 80)}%"></b></i>'
                  f'<i class="dot"></i><i class="dot"></i><i class="dot"></i></div></div>')
        h += '</div><div class="plat mono" id="g%dpl">SHORT · REEL · VERTICAL · SQUARE · FEED</div>' % k
    elif K == "glass":
        import base64
        b64 = lambda f: "data:image/jpeg;base64," + base64.b64encode(open(P(f), "rb").read()).decode()
        swap = "assets/v8/logo/liquid-glass.png"
        if os.path.exists(P(swap)):
            h += f'<div class="glbg"></div><img class="glswap" id="g{k}sw" src="{swap}" alt=""/>'
        else:
            h += (f'<canvas class="glc" id="g{k}c" width="1920" height="1080"></canvas><img class="glsrc" id="g{k}a" src="{b64("assets/v8/stills/glass-bg-a.jpg")}" alt=""/>'
                  f'<img class="glsrc" id="g{k}b" src="{b64("assets/v8/stills/glass-bg-b.jpg")}" alt=""/>')
        h += f'<div class="glwm" id="g{k}wm">POWER</div>'
    elif K == "still":
        h += f'<div class="stillf" id="g{k}s"><img src="{s["img"]}" alt=""/></div>'
    elif K == "endcard":
        h += ('<div class="eglow" id="g%deg"></div><div class="pm" id="g%dpm"><svg viewBox="0 0 100 100"><path fill="#F7F7F7" fill-rule="evenodd" d="M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z"/>'
              '<circle id="g%ddot" cx="82" cy="82" r="9" fill="#E31737"/></svg></div><div class="wm" id="g%dwm">POWER</div><div class="svc mono" id="g%dsv">EDITING · MOTION · GROWTH</div>') % (k, k, k, k, k)
    h += '</div></div>'
    body.append(h)
# ---------------- overlays ----------------
for k, o in enumerate(PL["overlays"]):
    K = o["kind"]; d = round(o["t1"] - o["t0"], 4)
    h = f'<div class="clip ov {K}" id="o{k}" data-start="{o["t0"]}" data-duration="{d}" data-track-index="{6 + k}">'
    if K == "counter":
        cols = "".join(f'<div class="dc"><div class="ds" id="o{k}d{j}">' + "".join(f"<b>{(x * 7 + j) % 10}</b>" for x in range(40)) + '</div></div>' + ('<span class="cm">,</span>' if j in (0, 3) else "") for j in range(7))
        h += f'<div class="views"><div class="vrow">{cols}</div><div class="vl mono">VIEWS</div></div>'
        for j, p in enumerate(["st14", "st11", "st15", "st13", "st22"]):
            x, y, r = [(0.08, 0.12, -8), (0.76, 0.1, 7), (0.06, 0.6, 6), (0.8, 0.58, -6), (0.42, 0.7, 3)][j]
            h += f'<div class="phn" id="o{k}p{j}" style="left:{x * 1920:.0f}px;top:{y * 1080:.0f}px"><img src="{ST}{p}.jpg" alt=""/></div>'
    elif K == "stopwatch":
        h += f'<div class="sw2"><svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="180" class="rbg"/><circle id="o{k}r" cx="200" cy="200" r="180" class="rfg"/></svg><div class="swt mono" id="o{k}t">0:00</div></div>'
    elif K == "longbar":
        h += f'<div class="lb"><div class="lbt mono"><span>REC ●</span><span>ONE LONG VIDEO</span></div><div class="lbb"><i id="o{k}b"></i></div></div>'
    elif K == "floaters":
        for j in range(18):
            p = f"st{(j * 5) % 24 + 1:02d}"
            h += f'<div class="fl9" id="o{k}f{j}" style="left:{R.uniform(0.03, 0.9) * 1920:.0f}px;top:{R.uniform(0.1, 0.75) * 1080:.0f}px"><img src="{ST}{p}.jpg" alt=""/></div>'
    elif K == "panelglow":
        h += f'<div class="pwrap glowp" id="o{k}w">{panel(f"o{k}pn", on=())}</div>'
    elif K == "clock":
        h += f'<div class="clk mono"><i id="o{k}dot"></i><span>03:07 AM</span><em>· still editing</em></div>'
    elif K == "racer":
        h += f'<div class="rc8"><svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="180" class="rbg"/><circle id="o{k}r" cx="200" cy="200" r="180" class="rfg"/></svg><div class="rnum" id="o{k}t">0</div><div class="rsec">SEC</div></div>'
    elif K == "years":
        h += f'<div class="yr8" id="o{k}y">1896</div>'
    elif K == "strip":
        fr = "".join(f'<div class="sfr"><img src="assets/v8/stills/wall-{(j % 16) + 1:02d}.jpg" alt=""/></div>' for j in range(48))
        h += f'<div class="strip8"><div class="srow" id="o{k}s">{fr}</div></div>'
    elif K == "chapter":
        h += f'<div class="ch8"><span class="cn" id="o{k}n">{esc(o["n"])}</span> <span class="ct" id="o{k}t">{esc(o["title"])}</span></div>'
    elif K == "player":
        h += (f'<div class="pchrome"><div class="ptitle">Me at the zoo</div><div class="pctl"><i class="pplay"></i><div class="pbar"><b id="o{k}b"></b></div>'
              f'<span class="ptime" id="o{k}tm">0:00 / 0:19</span></div></div>')
    elif K == "hud":
        h += f'<div class="hud" id="o{k}hud">' + "".join(f'<div class="hs" id="o{k}h{j}"><i><b></b></i><span class="mono">{lab}</span></div>' for j, lab in enumerate(["HOOK", "CUT", "MULTIPLIER"])) + '</div>'
    h += '</div>'
    body.append(h)
# ---------------- captions ----------------
caps = []
for c, ch in enumerate(PL["chunks"]):
    rows = {"pre": [], "big": [], "post": []}; seen_big = False
    for w in ch["words"]:
        r = w["role"]
        if r in "BS": rows["big"].append(w); seen_big = True
        else: rows["post" if seen_big else "pre"].append(w)
    def span(w):
        cl = {"n": "w", "s": "w em", "B": "w bigs", "S": "w bigf", "N": "w nm"}[w["role"]]
        return f'<span class="{cl}" id="w{w["i"]}">{esc(w["w"])}</span>'
    inner = ""
    if rows["big"]:
        if rows["pre"]: inner += '<div class="row">' + "".join(span(w) for w in rows["pre"]) + '</div>'
        strike = f'<i class="strk" id="x{c}"></i>' if ch.get("strike") else ""
        inner += f'<div class="row bigrow" id="br{c}">' + "".join(span(w) for w in rows["big"]) + strike + '</div>'
        if rows["post"]: inner += '<div class="row">' + "".join(span(w) for w in rows["post"]) + '</div>'
    else:
        inner = '<div class="row">' + "".join(span(w) for w in rows["pre"]) + '</div>'
    caps.append(f'<div class="ch {ch["pos"]}{" ink" if ch["ink"] else ""}" id="c{c}">{inner}</div>')

CSS = open(P("src/v7/v7.css")).read() + (open(P("src/v7/v72.css")).read() if (V72 or V8) else "") + (open(P("src/v8/v8.css")).read() if V8 else "") + (open(P("src/v8/v82.css")).read() if V82 else "") + (open(P("src/v8/v83.css")).read() if V83 else "") + (open(P("src/v8/v84.css")).read() if V84 else "")
JS = (open(P("src/v8/glass.js")).read() + "\n" if V84 else "") + open(P("src/v7/v7.js")).read()
V8FX = ('      <div id="v8fx"><div id="flick"></div><div id="leak"></div><div id="burn"></div><div id="matte"><div class="mb l" id="mbl"><i></i></div><div class="mb r" id="mbr"><i></i></div></div></div>\n') if V8 else ""
plan_js = json.dumps({k: PL[k] for k in ("dur", "shots", "scenes", "overlays", "chunks", "dot", "v8", "v83", "v84", "aspect", "weave", "leaks", "burns", "silence", "capCeil") if k in PL})
doc = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <!-- GENERATED by src/v7/build_v7.py from src/v7/plan.json: edit src/v7/, not this file. -->
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
{CSS}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="1920" data-height="1080" data-fps="24">
      <div id="shots">
{chr(10).join(body[:len(PL["shots"])])}
      </div>
      <div id="gfx">
{chr(10).join(body[len(PL["shots"]):])}
      </div>
{V8FX}      <div id="caps">
{chr(10).join(caps)}
      </div>
      <div id="flash"></div>
    </div>
    <script>
      const PLAN = {plan_js};
{JS}
    </script>
  </body>
</html>
"""
FMT = {"v84logo": "formats/v84logo.html", "v84": "formats/v84.html", "v83": "formats/v83.html", "v82": "formats/v82.html", "v8": "formats/v8.html", "v72": "formats/v72.html", "v71": "formats/v71.html"}.get(PVV, "formats/v7.html")
open(P(FMT), "w").write(doc)
if "--no-index" not in sys.argv: open(P("index.html"), "w").write(doc)
print("wrote", FMT, f"({len(doc) // 1024} KB)", "" if "--no-index" in sys.argv else "+ index.html")
