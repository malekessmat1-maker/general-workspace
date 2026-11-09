#!/usr/bin/env python3
"""POWER launch "SAME FOOTAGE. DIFFERENT POWER." -> index.html (HyperFrames composition).
usage: python3 src/build.py [16x9|9x16]
All beat times are video time = VO time (production/words.json, faster-whisper small.en) + OFF.
"""
import json, math, os, random, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FMT = sys.argv[1] if len(sys.argv) > 1 else "16x9"
VERT = FMT == "9x16"
W, H = (1080, 1920) if VERT else (1920, 1080)
OFF = 0.40
D = 33.40  # 30.43 s VO + 0.4 lead + ~2.6 s logo hold

# ---------------- cue sheet (video seconds) ----------------
C = dict(
    every=0.40, uploaded=2.48, most=3.46, this_=4.40, zoomEnd=4.30,
    camera=5.42, person=6.34, idea=7.44,
    now=8.62, rewind=9.12, edited=9.98,
    cutStart=10.94, air=11.72, resume=11.95,
    wmake=12.38, wevery=12.54, wword=13.02, whit=13.28, capOut=13.80,
    look=13.86, give=14.04, lookEnd=14.64,
    move=14.92, moveW=15.38, editCut=15.70,
    seen=16.14, seenW=17.40,
    same=18.34, footage=18.60, different=19.40, power1=19.70,
    mont=20.34, thisis=20.52, powerW=21.24, content=22.16, creators=23.08, streamers=23.80, brands=24.44,
    editing=25.33, motion=25.95, growth=26.70,
    black=27.00, form0=27.34, form1=28.25, set1=28.55, sw0=28.70, sw1=29.50,
    live=28.42, domain=29.32, domainEnd=29.95, email=30.05,
)

# raw-clip media mapping (iman-raw / iman-edit share the same timecode: verified frame by frame)
M_TILE0 = 2.40                     # tile & full-frame raw A: m = 2.40 + t
SEG = [  # (t0, t1, m0) of raw B in the editor (after the rewind at 9.12)
    (C["rewind"], C["cutStart"], 2.45),
    (C["resume"], 12.41, 4.27),
    (12.41, 12.91, 5.38),          # jump cut 1 (0.80 s of dead air removed)
    (12.91, C["editCut"], 6.65),   # jump cut 2 (0.77 s removed)
]
GAPS = [(2.28, 3.08), (3.58, 4.35)]  # dead air, clip time (m - 2.30)
CLIPLEN = 9.70

FLAT = "saturate(.70) contrast(.82) brightness(1.06)"
GRADE = "saturate(1.10) contrast(1.24) brightness(.84) sepia(.07)"
OBJ = "62% 45%" if VERT else "50% 50%"   # iman framing: subject sits right of centre

def vid(id_, src, t0, t1, m0, style="", cls="", fit="cover", pos=None):
    pos = pos or "50% 50%"
    return (f'<video id="{id_}" class="clip v {cls}" data-start="{t0:.3f}" data-duration="{t1 - t0:.3f}" '
            f'data-media-start="{m0:.3f}" src="assets/media/{src}.mp4" muted playsinline '
            f'style="object-fit:{fit};object-position:{pos};{style}"></video>')

H_ = []  # html chunks
add = H_.append

# =========================================================== S1  wall of uploads
if VERT:
    cols, rows, tw, th, gap = 3, 4, 360, 640, 12
    target = (1, 1)
else:
    cols, rows, tw, th, gap = 5, 5, 420, 236, 12
    target = (2, 2)
GW, GH = cols * tw + (cols - 1) * gap, rows * th + (rows - 1) * gap
gx, gy = (W - GW) / 2, (H - GH) / 2
srcs = [("iman-raw", 12.0), ("luke-raw", 12.0), ("robert-raw", 12.0)]
rnd = random.Random(7)
tiles = []
for r in range(rows):
    for c in range(cols):
        i = r * cols + c
        x, y = c * (tw + gap), r * (th + gap)
        if (c, r) == target:
            v = vid("tile_t", "iman-raw", 0, C["zoomEnd"] + 0.05, M_TILE0, f"filter:{FLAT}", pos=OBJ)
            name = "RAW_0001.MP4"
        else:
            s = srcs[(i + r) % 3][0]
            m0 = round(rnd.uniform(0.0, 7.4), 2)
            if s == "iman-raw" and m0 < 2.3: m0 += 2.4
            mir = "transform:scaleX(-1);" if (i % 2) else ""
            v = vid(f"tile{i}", s, 0, C["zoomEnd"] + 0.05, m0, f"filter:saturate(.25) contrast(.8) brightness(.92);{mir}",
                    pos=(f"{rnd.randint(40, 60)}% 18%" if s == "luke-raw" else f"{rnd.randint(35, 65)}% 40%"))
            name = f"IMG_{4800 + rnd.randint(10, 990)}.MOV"
        dur = f"0:{rnd.randint(8, 59):02d}"
        tiles.append(f'<div class="tile" style="left:{x}px;top:{y}px;width:{tw}px;height:{th}px">{v}'
                     f'<div class="tlab"><span>{name}</span><span>{dur}</span></div></div>')
tx, ty = target[0] * (tw + gap), target[1] * (th + gap)
add(f'<div id="grid" style="left:{gx}px;top:{gy}px;width:{GW}px;height:{GH}px">{"".join(tiles)}</div>')

# =========================================================== VIEWER (program picture; raw -> edit)
# full-size W x H box; scaled into the editor's program monitor during the edit
if VERT:
    VR = dict(x=240, y=96, w=600)          # editor program monitor rect (9:16)
else:
    VR = dict(x=336, y=40, w=1248)
VR["s"] = VR["w"] / W
vparts = []
vparts.append(vid("rawA", "iman-raw", C["zoomEnd"], C["rewind"], M_TILE0 + C["zoomEnd"], f"filter:{FLAT}", pos=OBJ))
for k, (t0, t1, m0) in enumerate(SEG):
    vparts.append(vid(f"rawB{k}", "iman-raw", t0, min(t1, 14.92) if k == 3 else t1, m0, f"filter:{FLAT}", pos=OBJ))
vparts.append(f'<img id="freeze" class="clip v" data-start="{C["cutStart"]:.3f}" data-duration="{C["resume"] - C["cutStart"]:.3f}" '
              f'src="assets/media/freeze427.jpg" style="object-fit:cover;object-position:{OBJ};filter:{FLAT}">')
g0 = 13.86
vparts.append(f'<div id="gradeL" class="fill">{vid("rawG", "iman-raw", g0, C["editCut"], 6.65 + (g0 - 12.91), f"filter:{GRADE}", pos=OBJ)}'
              f'<div class="vign"></div></div>')
vparts.append('<div id="leak" class="fill"><div class="lk1"></div><div class="lk2"></div></div>')
vcontent = "".join(vparts)
edit_cut = vid("editA", "iman-edit", C["editCut"], C["seen"] + 0.04, 10.0, "", pos=OBJ)

# captions demo (POWER style) + motion graphics (viewer space)
cap_y = 1180 if VERT else 800
cap_fs = 104 if VERT else 96
vg = f'''
<div id="caps" style="top:{cap_y}px;font-size:{cap_fs}px"><span id="cw0" class="cw">WITHOUT</span><span id="cw1" class="cw">A</span><span id="cw2" class="cw hl">WATCH</span></div>
<div id="splitLine" class="fill"><div class="sl"></div></div>
<div id="lblB" class="vlab" style="left:{60 if not VERT else 70}px">BEFORE</div><div id="lblA" class="vlab" style="right:{60 if not VERT else 70}px">AFTER &middot; POWER GRADE</div>
<div id="lt" style="left:{90 if not VERT else 80}px;top:{760 if not VERT else 1240}px"><div class="ltbar"></div><div class="ltname">IMAN</div><div class="ltsub">IAG MEDIA</div></div>
<div id="callout" style="left:{640 if not VERT else 470}px;top:{870 if not VERT else 1000}px"><div class="cdot"></div><div class="cline"></div><div class="cbox"><span class="ck">FIRST WATCH</span><span class="cv">AGE 8</span></div></div>
'''
add(f'<div id="vframe"></div><div id="viewer"><div id="vcontent">{vcontent}</div>{edit_cut}<div id="vgfx">{vg}</div></div>')

# =========================================================== REC overlay (phone camera look)
add(f'''<div id="rec" class="fill">
<div class="corner tl"></div><div class="corner tr"></div><div class="corner bl"></div><div class="corner br"></div>
<div id="recL" class="mono"><span class="rdot"></span>REC <span id="recTC">00:00:00:00</span></div>
<div id="recR" class="mono">1080p &middot; 30 <span class="batt"><i></i></span></div>
</div>
<div id="rawLab" class="mono">RAW_0001.MP4 &middot; UNEDITED</div>
<div id="same3" class="mono"><div id="sm0">SAME CAMERA.</div><div id="sm1">SAME PERSON.</div><div id="sm2">SAME IDEA.</div></div>''')

# =========================================================== EDITOR chrome + timeline
if VERT:
    P = dict(x=24, y=1196, w=1032, h=330, lx=20, tx=118, pps=90.0)
else:
    P = dict(x=40, y=768, w=1840, h=292, lx=22, tx=150, pps=165.0)
pps = P["pps"]
# speech-like waveform with flat dead-air gaps
wr = random.Random(11)
bars = []
step = 3
n = int(CLIPLEN * pps / step)
env = 0.5
for i in range(n):
    c = i * step / pps
    if any(a <= c < b for a, b in GAPS):
        amp = 0.03 + 0.02 * wr.random()
    else:
        env += (wr.random() - 0.5) * 0.35
        env = min(1.0, max(0.25, env))
        syl = 0.55 + 0.45 * abs(math.sin(c * 7.3 + wr.random() * 0.6))
        amp = env * syl * (0.6 + 0.4 * wr.random())
    bars.append((i * step, amp))
WH = 50 if VERT else 58
wpath = "".join(f"M{x+1},{WH/2 - a*WH*0.46:.1f}V{WH/2 + a*WH*0.46:.1f}" for x, a in bars)
wave_svg = f'<svg width="{CLIPLEN*pps:.0f}" height="{WH}" viewBox="0 0 {CLIPLEN*pps:.0f} {WH}"><path d="{wpath}" stroke="#7fd6b5" stroke-width="1.6" fill="none" opacity=".9"/></svg>'
thumb_w = 0.8 * pps
thumbs = "".join(f'<img src="assets/media/fs{i}.jpg" style="left:{i*thumb_w:.1f}px;width:{thumb_w+1:.1f}px">' for i in range(12))
bounds = [0.0, GAPS[0][0], GAPS[0][1], GAPS[1][0], GAPS[1][1], CLIPLEN]
def segs(kind):
    out = []
    for j in range(5):
        a, b = bounds[j], bounds[j + 1]
        gap = j in (1, 3)
        inner = (f'<div class="fs" style="left:{-a*pps:.1f}px">{thumbs}</div>' if kind == "v" else
                 f'<div class="wv" style="left:{-a*pps:.1f}px">{wave_svg}</div>')
        label = '<span class="cname">RAW_0001.MP4</span>' if (j == 0 and kind == "v") else ""
        out.append(f'<div class="seg {kind} {"gap g%d" % (j // 2) if gap else ""}" data-w="{(b-a)*pps:.1f}" style="width:{(b-a)*pps:.1f}px">'
                   f'<div class="segi">{inner}</div>{label}<div class="sel"></div></div>')
    return "".join(out)
TRK = 56 if VERT else 62
ticks = []
for k in range(0, 21):
    s = k * 0.5
    x = s * pps
    big = k % 2 == 0
    ticks.append(f'<div class="tk{" big" if big else ""}" style="left:{x:.1f}px"></div>')
    if big and (not VERT or k % 4 == 0):
        ticks.append(f'<div class="tkl" style="left:{x+4:.1f}px">00:{int(s):02d}</div>')
cutpts = [GAPS[0][0], GAPS[0][1], GAPS[1][0], GAPS[1][1]]
add(f'''<div id="editor" class="fill">
<div id="edTop" class="mono" style="left:{VR["x"]}px;top:{VR["y"] - 30 if not VERT else VR["y"] - 34}px">PROGRAM &middot; POWER_EDIT_v1</div>
<div id="edTC" class="mono" style="left:{VR["x"]}px;top:{VR["y"] + VR["w"]*H/W + 10:.0f}px">00:00:00:00</div>
<div id="edFit" class="mono" style="left:{VR["x"] + VR["w"] - 200}px;top:{VR["y"] + VR["w"]*H/W + 10:.0f}px">FIT &middot; FULL</div>
</div>
<div id="tlp" style="left:{P["x"]}px;top:{P["y"]}px;width:{P["w"]}px;height:{P["h"]}px">
 <div class="tlhead"><span class="mono seq">POWER_EDIT_v1</span><span class="mono tlc" id="tlTC">00:00:00:00</span><span class="mono tool" id="toolLab">SELECTION</span></div>
 <div class="tracks" style="left:{P["tx"]}px">
  <div class="ruler">{"".join(ticks)}</div>
  <div id="trT" class="trk t" style="height:{TRK-22}px"><div class="tcap" id="tc0"></div><div class="tcap" id="tc1"></div><div class="tcap" id="tc2"></div></div>
  <div class="trk" style="height:{TRK}px"><div class="row" id="rowV">{segs("v")}</div><div id="fxChip" class="mono">fx GRADE</div></div>
  <div class="trk" style="height:{TRK}px"><div class="row" id="rowA">{segs("a")}</div></div>
  <div id="ph"><div class="phh"></div><div class="phl"></div></div>
  <div id="blade"><svg width="26" height="26" viewBox="0 0 26 26"><path d="M4 22 L13 4 L16 5.5 L8 23 Z" fill="#f2f2f2" stroke="#111" stroke-width="1"/><path d="M15 3 l4 2 -1.5 3 -4-2z" fill="#bbb"/></svg></div>
  <div id="rippleTip" class="mono">RIPPLE DELETE</div>
 </div>
 <div class="labels" style="width:{P["tx"]}px">
  <div class="lab" style="top:{40+22}px;height:{TRK-22}px" id="labT">T1</div>
  <div class="lab" style="top:{40+22+TRK-22+6}px;height:{TRK}px">V1</div>
  <div class="lab" style="top:{40+22+TRK-22+6+TRK+6}px;height:{TRK}px">A1</div>
 </div>
</div>''')

# =========================================================== S8  gets seen: formats + wall
def card(id_, x, y, w, h, inner, kind="feed"):
    return f'<div id="{id_}" class="card {kind}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"><div class="cin">{inner}</div></div>'
t8, t8e = C["seen"], C["same"] + 0.04
wall = []
if VERT:
    wallspec = [  # (kind, src, m0, x, y, w, h)
        ("phone", "luke-edit", 1.0, -60, 40, 230, 409), ("feed", "iman-luxury", 6.0, 200, 70, 520, 292),
        ("phone", "podcast-neon", 2.0, 750, 30, 230, 409), ("feed", "robert-doc", 2.0, 960, 120, 480, 270),
        ("phone", "eric-edmonds", 4.0, -90, 1480, 230, 409), ("feed", "level-medium", 5.0, 170, 1560, 520, 292),
        ("phone", "luke-type3", 3.0, 720, 1500, 230, 409), ("phone", "luke-podcast", 6.0, 970, 1450, 230, 409),
        ("feed", "level-complex", 2.0, -300, 760, 330, 186),
    ]
    F = dict(h169=(160, 420, 760, 428), v916=(80, 900, 300, 533), sq=(420, 940, 420, 420))
    cnt_xy = (540, 1400)
else:
    wallspec = [
        ("phone", "luke-edit", 1.0, 60, -150, 200, 356), ("feed", "iman-luxury", 6.0, 300, -40, 420, 236),
        ("phone", "podcast-neon", 2.0, 760, -180, 200, 356), ("feed", "robert-doc", 2.0, 1000, -60, 420, 236),
        ("phone", "eric-edmonds", 4.0, 1460, -140, 200, 356), ("feed", "level-medium", 5.0, 1700, -20, 420, 236),
        ("feed", "level-complex", 2.0, -160, 860, 420, 236), ("phone", "luke-type3", 3.0, 300, 880, 200, 356),
        ("feed", "robert-doc", 9.0, 540, 900, 420, 236), ("phone", "luke-podcast", 6.0, 1000, 870, 200, 356),
        ("feed", "iman-luxury", 10.0, 1240, 910, 420, 236), ("phone", "luke-edit", 7.0, 1700, 860, 200, 356),
    ]
    F = dict(v916=(255, 305, 264, 470), h169=(569, 322, 780, 439), sq=(1399, 335, 410, 410))
    cnt_xy = (60, 54) if False else (64, 250)
for k, (kind, s, m0, x, y, w, h) in enumerate(wallspec):
    inner = vid(f"w{k}", s, C["seen"] + 0.55, t8e, m0)
    if kind == "feed":
        inner += '<div class="fbar"><i></i></div>'
    wall.append(card(f"wc{k}", x, y, w, h, inner, kind))
fx = []
for key, (x, y, w, h) in F.items():
    inner = vid(f"f_{key}", "iman-edit", t8, t8e, 6.30, pos={"v916": "55% 50%", "sq": "42% 50%", "h169": "50% 50%"}[key])
    lab = {"v916": "9:16 &middot; REELS / SHORTS / TIKTOK", "h169": "16:9 &middot; YOUTUBE", "sq": "1:1 &middot; FEED"}[key]
    fx.append(f'<div id="F_{key}" class="fmt" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"><div class="cin">{inner}</div>'
              f'<div class="flab mono">{lab}</div></div>')
add(f'''<div id="s8" class="fill"><div id="s8bg" class="fill"></div><div id="wall" class="fill">{"".join(wall)}</div>
<div id="fmts" class="fill">{"".join(fx)}</div>
<div id="cnt" class="mono" style="left:{cnt_xy[0]}px;top:{cnt_xy[1]}px"><div class="ck">EXPORTS</div><div class="cn" id="cntN">01</div><div class="ck2">9:16 &middot; 1:1 &middot; 16:9</div></div></div>''')

# =========================================================== S9  hard split RAW | POWER
t9, t9e, m9 = C["same"], C["mont"] + 0.18, 3.40
if VERT:
    hw, hh = W, H / 2
    vw = hh * 16 / 9; vx = -(0.60 * vw - W / 2); vy = 0
    halves = [("hA", 0, 0, "RAW", FLAT, "iman-raw"), ("hB", 0, hh, "POWER", GRADE.replace("sepia(.07)", "sepia(0)") if False else "", "iman-edit")]
else:
    hw, hh = W / 2, H
    vw = W; vx = -(0.60 * W - hw / 2); vy = 0
    halves = [("hA", 0, 0, "RAW", FLAT, "iman-raw"), ("hB", hw, 0, "POWER", "", "iman-edit")]
hs = []
for id_, x, y, lab, filt, src in halves:
    v = vid(f"{id_}v", src, t9, t9e, m9, f"filter:{filt}" if filt else "")
    hs.append(f'<div id="{id_}" class="half" style="left:{x}px;top:{y}px;width:{hw}px;height:{hh}px">'
              f'<div class="hin" style="left:{vx:.0f}px;top:{vy}px;width:{vw:.0f}px;height:{vw*9/16:.0f}px">{v}</div>'
              f'<div class="hlab mono {"red" if lab == "POWER" else ""}">{lab}</div></div>')
if VERT:
    s9t = f'<div id="s9t" class="s9t" style="top:{H/2 - 150}px"><div id="s9a">SAME FOOTAGE.</div><div id="s9b">DIFFERENT <span class="red">POWER.</span></div></div>'
else:
    s9t = f'<div id="s9t" class="s9t" style="top:{H - 250}px"><div id="s9a">SAME FOOTAGE.</div><div id="s9b">DIFFERENT <span class="red">POWER.</span></div></div>'
add(f'<div id="s9" class="fill">{"".join(hs)}<div id="s9div" class="{"hdiv" if VERT else "vdiv"}"></div><div class="s9scrim fill"></div>{s9t}</div>')

# =========================================================== S10 montage
mont = [  # (t0, t1, [(src, m0)...])  triptych = 3 vertical clips side by side (16:9) / middle clip (9:16)
    (20.20, 20.84, [("luke-type3", 1.0), ("podcast-neon", 4.0), ("eric-edmonds", 0.6)]),
    (20.84, 21.34, [("robert-doc", 2.0)]),
    (21.34, 22.34, [("chess-3d", 9.0)]),
    (22.34, 22.84, [("mg-thumbnail-design", 7.6)]),
    (22.84, 23.34, [("level-medium", 5.2)]),
    (23.34, 23.84, [("podcast-neon", 0.2)] if VERT else [("luke-edit", 10.45)]),
    (23.84, 24.34, [("iman-luxury", 5.0)]),
    (24.34, 24.84, [("level-complex", 6.3)]),
    (24.84, 25.34, [("robert-doc", 3.0)]),
    (25.34, 25.84, [("level-medium", 8.6)]),
    (25.84, 26.67, [("chess-3d", 12.3)]),
    (26.67, 27.02, [("mg-thumbnail-design", 8.4)]),
]
mh = []
for k, (a, b, cl) in enumerate(mont):
    if len(cl) == 1:
        mp = "2% 50%" if (VERT and cl[0][0] == "robert-doc") else "50% 50%"
        mh.append(f'<div class="mc" id="mc{k}">{vid(f"m{k}", cl[0][0], a, b, cl[0][1], pos=mp)}</div>')
    elif VERT:
        mh.append(f'<div class="mc" id="mc{k}">{vid(f"m{k}", cl[1][0], a, b, cl[1][1])}</div>')
    else:
        tw3 = 608
        parts = "".join(f'<div class="tri" style="left:{16 + j*(tw3+16)}px;width:{tw3}px">{vid(f"m{k}_{j}", s, a, b, m0)}</div>' for j, (s, m0) in enumerate(cl))
        mh.append(f'<div class="mc trip" id="mc{k}">{parts}</div>')
wx = "left:60px;right:140px" if VERT else "left:0;right:0"
add(f'''<div id="s10" class="fill">{"".join(mh)}<div id="mdark" class="fill"></div><div id="kscrim" class="fill"></div>
<div id="pw" class="center" style="{wx}"><div class="pwk mono">THIS IS</div><div class="pww">POWER<span class="reddot"></span></div></div>
<div id="kick" class="mono" style="{"left:70px;top:1330px" if VERT else "left:80px;top:900px"}"><div id="k0">A CONTENT STUDIO FOR</div><div class="krow"><span id="k1">CREATORS</span><span id="k2">STREAMERS</span><span id="k3">BRANDS</span></div></div>
<div id="slam" class="center" style="{wx}"><div id="sl0" class="slw">EDITING</div><div id="sl1" class="slw">MOTION</div><div id="sl2" class="slw">GROWTH</div></div>
</div>''')

# =========================================================== S11 launch
if VERT:
    box = (540 - 40, 640, 380); ty0 = 900
else:
    box = (960, 330, 290); ty0 = 530
add(f'''<div id="s11" class="fill"><canvas id="glass" width="{W}" height="{H}"></canvas>
<div id="end" class="center" style="{wx};top:{ty0}px">
 <div id="ewm">POWER</div>
 <div id="live" class="mono"><span id="ldot"></span>NOW LIVE</div>
 <div id="dom"><span id="domT"></span><span id="caret"></span></div>
 <div id="mail" class="mono">contact@powerstudios.online</div>
</div></div>
<div id="grain" class="fill"></div>''')

# =========================================================== CSS
css = f'''
@font-face {{ font-family: "Montserrat"; src: url("assets/fonts/Montserrat-VF.ttf") format("truetype"); font-weight: 100 900; }}
@font-face {{ font-family: "JetBrains Mono"; src: url("assets/fonts/JetBrainsMono-VF.ttf") format("truetype"); font-weight: 100 800; }}
html,body{{margin:0;background:#000;}}
#root{{position:relative;width:100%;height:100%;overflow:hidden;background:#000;font-family:"Montserrat",sans-serif;color:#fff;}}
.fill{{position:absolute;left:0;top:0;width:{W}px;height:{H}px;}}
.v{{position:absolute;left:0;top:0;width:100%;height:100%;}}
.mono{{font-family:"JetBrains Mono",monospace;letter-spacing:.04em;}}
.center{{position:absolute;text-align:center;}}
.red{{color:#E31737;}}
#grid{{position:absolute;transform-origin:0 0;}}
.tile{{position:absolute;overflow:hidden;background:#111;border-radius:6px;}}
.tlab{{position:absolute;left:10px;right:10px;bottom:7px;display:flex;justify-content:space-between;font:500 {16 if VERT else 11}px "JetBrains Mono";color:rgba(255,255,255,.75);text-shadow:0 1px 2px #000;}}
#viewer{{position:absolute;left:0;top:0;width:{W}px;height:{H}px;transform-origin:0 0;overflow:hidden;background:#000;}}
#vcontent{{position:absolute;inset:0;transform-origin:{"62% 32%" if VERT else "60% 30%"};}}
#vframe{{position:absolute;left:{VR["x"]-1}px;top:{VR["y"]-1}px;width:{VR["w"]+2}px;height:{VR["w"]*H/W+2:.0f}px;border:1px solid #2b2b33;background:#000;opacity:0;}}
#gradeL{{clip-path:inset(0 0 0 100%);}}
.vign{{position:absolute;inset:0;background:radial-gradient(ellipse at 58% 42%,rgba(0,0,0,0) 45%,rgba(0,0,0,.55) 100%);}}
#leak{{opacity:0;mix-blend-mode:screen;}}
.lk1,.lk2{{position:absolute;border-radius:50%;filter:blur(60px);}}
.lk1{{width:{W*0.7:.0f}px;height:{H*0.9:.0f}px;left:-{W*0.2:.0f}px;top:-{H*0.2:.0f}px;background:radial-gradient(circle,rgba(255,140,40,.85),rgba(255,60,20,0) 70%);}}
.lk2{{width:{W*0.5:.0f}px;height:{H*0.6:.0f}px;left:{W*0.7:.0f}px;top:{H*0.4:.0f}px;background:radial-gradient(circle,rgba(255,210,120,.6),rgba(255,80,40,0) 70%);}}
#vgfx{{position:absolute;inset:0;}}
#caps{{position:absolute;left:0;right:0;text-align:center;font-weight:800;letter-spacing:-.01em;}}
.cw{{display:inline-block;margin:0 .14em;color:#fff;opacity:0;text-shadow:0 4px 18px rgba(0,0,0,.55),0 2px 3px rgba(0,0,0,.6);}}
.cw.hl{{color:#FFD400;}}
#splitLine{{opacity:0;}}
.sl{{position:absolute;top:0;bottom:0;left:0;width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 18px rgba(255,255,255,.6);}}
.vlab{{position:absolute;top:{50 if not VERT else 150}px;font:600 {22 if not VERT else 30}px "JetBrains Mono";letter-spacing:.12em;color:#fff;opacity:0;text-shadow:0 1px 3px #000;}}
#lt{{position:absolute;opacity:0;}}
.ltbar{{width:6px;height:{88 if not VERT else 100}px;background:#E31737;position:absolute;left:0;top:4px;}}
.ltname{{margin-left:22px;font-weight:800;font-size:{58 if not VERT else 66}px;line-height:1;letter-spacing:.02em;}}
.ltsub{{margin-left:22px;margin-top:8px;font:600 {22 if not VERT else 26}px "JetBrains Mono";letter-spacing:.2em;color:rgba(255,255,255,.8);}}
#callout{{position:absolute;opacity:0;{"display:none;" if VERT else ""}}}
.cdot{{width:14px;height:14px;border-radius:50%;background:#FFD400;position:absolute;left:-7px;top:-7px;box-shadow:0 0 0 6px rgba(255,212,0,.25);}}
.cline{{position:absolute;left:0;top:0;width:{140 if not VERT else 120}px;height:2px;background:#fff;transform-origin:0 0;transform:rotate(-152deg);}}
.cbox{{position:absolute;right:{120 if not VERT else 104}px;top:-{98 if not VERT else 90}px;padding:12px 18px;background:rgba(10,10,12,.72);border:1px solid rgba(255,255,255,.25);border-radius:6px;white-space:nowrap;}}
.cbox .ck{{display:block;font:600 {18 if not VERT else 22}px "JetBrains Mono";letter-spacing:.16em;color:rgba(255,255,255,.75);}}
.cbox .cv{{display:block;font-weight:800;font-size:{44 if not VERT else 50}px;color:#FFD400;line-height:1.1;}}
#rec{{opacity:1;}}
.corner{{position:absolute;width:56px;height:56px;border-color:rgba(255,255,255,.8);border-style:solid;border-width:0;}}
.corner.tl{{left:44px;top:44px;border-left-width:3px;border-top-width:3px;}}
.corner.tr{{right:{44 if not VERT else 140}px;top:44px;border-right-width:3px;border-top-width:3px;}}
.corner.bl{{left:44px;bottom:{44 if not VERT else 400}px;border-left-width:3px;border-bottom-width:3px;}}
.corner.br{{right:{44 if not VERT else 140}px;bottom:{44 if not VERT else 400}px;border-right-width:3px;border-bottom-width:3px;}}
#recL{{position:absolute;left:84px;top:{70 if not VERT else 90}px;font-size:{24 if not VERT else 30}px;font-weight:600;color:#fff;text-shadow:0 1px 3px #000;}}
.rdot{{display:inline-block;width:.6em;height:.6em;border-radius:50%;background:#ff2b2b;margin-right:.45em;vertical-align:.02em;}}
#recR{{position:absolute;right:{84 if not VERT else 180}px;top:{70 if not VERT else 90}px;font-size:{22 if not VERT else 28}px;font-weight:600;color:#fff;text-shadow:0 1px 3px #000;}}
.batt{{display:inline-block;width:1.6em;height:.75em;border:2px solid #fff;border-radius:3px;margin-left:.5em;vertical-align:-.05em;position:relative;}}
.batt i{{position:absolute;left:2px;top:2px;bottom:2px;width:55%;background:#fff;}}
#rawLab{{position:absolute;left:84px;{"top:1440px" if VERT else "bottom:76px"};font-size:{20 if not VERT else 26}px;color:rgba(255,255,255,.85);opacity:0;text-shadow:0 1px 3px #000;letter-spacing:.12em;}}
#same3{{position:absolute;left:84px;{"top:1250px" if VERT else "bottom:130px"};font-size:{34 if not VERT else 40}px;font-weight:600;line-height:1.45;letter-spacing:.1em;text-shadow:0 1px 6px rgba(0,0,0,.7);}}
#same3 div{{opacity:0;}}
#editor{{background:#0b0b0e;opacity:0;}}
#edTop,#edTC,#edFit{{position:absolute;font-size:{15 if not VERT else 20}px;color:#8c8c99;letter-spacing:.1em;}}
#edTC{{color:#d9d9e0;}}
#tlp{{position:absolute;background:#121216;border:1px solid #24242b;border-radius:8px;overflow:hidden;}}
.tlhead{{position:absolute;left:0;right:0;top:0;height:40px;display:flex;align-items:center;gap:28px;padding:0 {P["lx"]}px;border-bottom:1px solid #22222a;font-size:{14 if not VERT else 18}px;color:#9a9aa6;}}
.tlc{{color:#e8e8ee;font-weight:600;}}
.tool{{margin-left:auto;color:#6d6d78;}}
.tracks{{position:absolute;top:40px;right:0;bottom:0;}}
.ruler{{position:relative;height:22px;border-bottom:1px solid #22222a;}}
.tk{{position:absolute;bottom:0;width:1px;height:6px;background:#3a3a44;}} .tk.big{{height:11px;background:#55555f;}}
.tkl{{position:absolute;top:2px;font:500 {11 if not VERT else 14}px "JetBrains Mono";color:#6f6f7a;}}
.trk{{position:relative;margin-top:6px;}}
.trk.t{{opacity:0;}}
.row{{position:absolute;left:0;top:0;bottom:0;display:flex;}}
.seg{{position:relative;height:100%;overflow:hidden;flex:none;}}
.segi{{position:absolute;inset:0;overflow:hidden;border-top:1px solid rgba(255,255,255,.18);border-bottom:1px solid rgba(0,0,0,.6);}}
.seg.v .segi{{background:#2d4a7a;}}
.seg.a .segi{{background:#163a30;}}
.fs{{position:absolute;top:0;bottom:0;}}
.fs img{{position:absolute;top:0;height:100%;object-fit:cover;opacity:.88;}}
.wv{{position:absolute;top:{(TRK-WH)/2}px;}}
.cname{{position:absolute;left:8px;top:4px;font:600 {12 if not VERT else 14}px "JetBrains Mono";color:#fff;text-shadow:0 1px 2px #000;}}
.sel{{position:absolute;inset:0;background:rgba(227,23,55,.0);border:0 solid #ff4a62;}}
.tcap{{position:absolute;top:2px;bottom:2px;border-radius:3px;background:#8a5cf0;opacity:0;}}
#fxChip{{position:absolute;left:150px;top:-1px;padding:2px 8px;background:#e8b400;color:#111;font-size:{12 if not VERT else 14}px;font-weight:700;border-radius:3px;opacity:0;}}
#ph{{position:absolute;top:0;bottom:0;left:0;width:0;}}
.phh{{position:absolute;left:-7px;top:6px;width:14px;height:14px;background:#ff3b4e;clip-path:polygon(0 0,100% 0,100% 60%,50% 100%,0 60%);}}
.phl{{position:absolute;left:-1px;top:18px;bottom:0;width:2px;background:#ff3b4e;}}
#blade{{position:absolute;left:0;top:0;opacity:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.7));}}
#rippleTip{{position:absolute;padding:3px 8px;background:#f2f2f2;color:#111;font-size:{12 if not VERT else 15}px;font-weight:600;border-radius:3px;opacity:0;white-space:nowrap;}}
.labels{{position:absolute;left:0;top:0;bottom:0;border-right:1px solid #22222a;}}
.lab{{position:absolute;left:{P["lx"]}px;display:flex;align-items:center;font:600 {14 if not VERT else 18}px "JetBrains Mono";color:#9a9aa6;}}
#labT{{opacity:0;}}
#s8bg{{background:radial-gradient(ellipse at 50% 45%,#17171c 0%,#08080a 75%);}}
.card{{position:absolute;overflow:hidden;background:#000;}}
.card.phone{{border-radius:26px;border:7px solid #1c1c21;box-shadow:0 0 0 1px #34343c, 0 20px 40px rgba(0,0,0,.5);}}
.card.phone::after{{content:"";position:absolute;left:50%;top:8px;width:56px;height:14px;margin-left:-28px;border-radius:8px;background:#000;}}
.card.feed{{border-radius:12px;border:1px solid #2a2a31;box-shadow:0 20px 40px rgba(0,0,0,.5);}}
.cin{{position:absolute;inset:0;overflow:hidden;}}
.fbar{{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.25);}} .fbar i{{position:absolute;left:0;top:0;bottom:0;width:38%;background:#E31737;}}
#wall{{filter:brightness(.62) saturate(.9);}}
.fmt{{position:absolute;}}
.fmt .cin{{border-radius:10px;box-shadow:0 0 0 1px rgba(255,255,255,.22),0 30px 60px rgba(0,0,0,.6);}}
.flab{{position:absolute;left:0;top:100%;margin-top:14px;font-size:{15 if not VERT else 19}px;color:rgba(255,255,255,.8);white-space:nowrap;letter-spacing:.12em;}}
#cnt{{position:absolute;opacity:0;}}
#cnt .ck{{font-size:{16 if not VERT else 20}px;color:rgba(255,255,255,.6);letter-spacing:.2em;}}
#cnt .cn{{font:800 {64 if not VERT else 76}px "Montserrat";line-height:1.05;}}
#cnt .ck2{{font-size:{15 if not VERT else 19}px;color:#E31737;letter-spacing:.14em;}}
.half{{position:absolute;overflow:hidden;}}
.hin{{position:absolute;}}
.hlab{{position:absolute;left:{48 if not VERT else 70}px;top:{44 if not VERT else 60}px;font-size:{24 if not VERT else 30}px;font-weight:700;letter-spacing:.24em;text-shadow:0 1px 4px #000;}}
.vdiv{{position:absolute;left:{W/2-1}px;top:0;width:2px;height:{H}px;background:#fff;}}
.hdiv{{position:absolute;left:0;top:{H/2-1}px;width:{W}px;height:2px;background:#fff;}}
.s9scrim{{background:{"linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.55) 46%,rgba(0,0,0,.55) 56%,rgba(0,0,0,0) 70%)" if VERT else "linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.75) 100%)"};opacity:0;}}
.s9t{{position:absolute;{"left:60px;right:140px" if VERT else "left:0;right:0"};text-align:center;font-weight:800;font-size:{82 if not VERT else 70}px;line-height:1.08;letter-spacing:-.01em;}}
.s9t div{{opacity:0;}}
.mc{{position:absolute;inset:0;overflow:hidden;background:#000;}}
.mc.trip{{background:#050506;}}
.tri{{position:absolute;top:0;bottom:0;overflow:hidden;}}
#mdark{{background:#000;opacity:0;}}
#kscrim{{background:linear-gradient(0deg,rgba(0,0,0,.78) 0%,rgba(0,0,0,0) 38%);opacity:0;}}
#pw{{top:{H/2 - (130 if not VERT else 120)}px;opacity:0;}}
.pwk{{font-size:{24 if not VERT else 30}px;letter-spacing:.4em;color:rgba(255,255,255,.8);margin-bottom:8px;}}
.pww{{font-weight:800;font-size:{170 if not VERT else 150}px;letter-spacing:.02em;line-height:1;}}
.reddot{{display:inline-block;width:.16em;height:.16em;border-radius:50%;background:#E31737;margin-left:.06em;}}
#kick{{position:absolute;font-size:{26 if not VERT else 30}px;letter-spacing:.18em;font-weight:600;text-shadow:0 1px 8px rgba(0,0,0,.8);}}
#kick #k0{{color:rgba(255,255,255,.7);margin-bottom:10px;opacity:0;}}
.krow{{display:flex;{"flex-direction:column;gap:6px" if VERT else "gap:30px"};}}
.krow span{{opacity:0;}}
#slam{{top:{H/2 - (110 if not VERT else 90)}px;}}
.slw{{position:absolute;left:0;right:0;font-weight:800;font-size:{210 if not VERT else 132}px;line-height:1;letter-spacing:-.01em;opacity:0;text-shadow:0 10px 40px rgba(0,0,0,.6);}}
#s11{{background:#000;}}
#glass{{position:absolute;left:0;top:0;width:{W}px;height:{H}px;}}
#end{{position:absolute;}}
#ewm{{font-weight:800;font-size:{92 if not VERT else 110}px;letter-spacing:.14em;margin-left:.14em;line-height:1;opacity:0;}}
#live{{display:inline-flex;align-items:center;gap:12px;margin-top:{30 if not VERT else 40}px;padding:8px 18px;border:1px solid rgba(255,255,255,.28);border-radius:40px;font-size:{26 if not VERT else 30}px;font-weight:700;letter-spacing:.3em;opacity:0;}}
#ldot{{width:14px;height:14px;border-radius:50%;background:#E31737;box-shadow:0 0 0 0 rgba(227,23,55,.6);}}
#dom{{margin-top:{26 if not VERT else 40}px;font-weight:800;font-size:{80 if not VERT else 66}px;letter-spacing:-.005em;line-height:1.1;min-height:1.1em;}}
#caret{{display:inline-block;width:.06em;height:.9em;background:#E31737;margin-left:.04em;vertical-align:-.08em;opacity:0;}}
#mail{{margin-top:{16 if not VERT else 26}px;font-size:{30 if not VERT else 32}px;color:rgba(255,255,255,.82);letter-spacing:.06em;opacity:0;}}
#grain{{background:url("assets/media/grain.png");opacity:.05;mix-blend-mode:overlay;pointer-events:none;}}
'''

# =========================================================== JS
js_cfg = dict(W=W, H=H, VERT=VERT, D=D, C=C, VR=VR, P=dict(pps=pps, tx=P["tx"]), GAPS=GAPS, cutpts=cutpts,
              grid=dict(gx=gx, gy=gy, GW=GW, GH=GH, tx=tx, ty=ty, tw=tw, th=th),
              SEG=SEG, TRK=TRK, mont=[(a, b) for a, b, _ in mont], box=box, F=F)
js = open(os.path.join(R, "src", "timeline.js")).read()
html = f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width={W}, height={H}">
<title>POWER - Same footage. Different power. ({FMT})</title>
<script src="vendor/gsap.min.js"></script>
<style>{css}</style></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-width="{W}" data-height="{H}" data-duration="{D}">
{chr(10).join(H_)}
<audio id="mix" data-start="0" data-duration="{D}" src="assets/audio/mix.wav" data-volume="1"></audio>
</div>
<script src="src/glass.js"></script>
<script>window.CFG = {json.dumps(js_cfg)};</script>
<script>{js}</script>
</body></html>'''
open(os.path.join(os.environ.get("OUT_DIR", R), "index.html"), "w").write(html)
json.dump(dict(fmt=FMT, cues=C, D=D, OFF=OFF), open(os.path.join(R, "production", "cues.json"), "w"), indent=1)
print("wrote index.html", FMT, W, H, len(html) // 1024, "KB")
