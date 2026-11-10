#!/usr/bin/env python3
"""POWER "THIS VIDEO DOESN'T EXIST YET" -> index.html (HyperFrames composition).
usage: python3 src/build.py [16x9|9x16]
All timing comes from production/cues.json (src/cues.py: the VO take placed on the film timeline)."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FMT = sys.argv[1] if len(sys.argv) > 1 else '16x9'
V = FMT == '9x16'
W, H = (1080, 1920) if V else (1920, 1080)
C = json.load(open(os.path.join(R, 'production/cues.json')))
D = C['D']
# motion-blur pass: MBSEG="a,b" builds only that stretch of the film, slowed 8x, so a normal 30 fps render yields 240 sub-frames per second
MBS = os.environ.get('MBSEG'); MBK = 8
if MBS: MBA, MBB = [float(x) for x in MBS.split(',')]; DUR = round((MBB - MBA) * MBK, 4)
else: MBA, MBB, DUR = 0.0, D, D
wave_p = os.path.join(R, 'production/wave.json')
WAVE = json.load(open(wave_p)) if os.path.exists(wave_p) else {'hz': 60, 'env': []}

# ---------------- world layout (desk units = px at camera zoom 1) ----------------
if not V:
    PW, PH = 500, 281.25
    BOARD = dict(w=1700, h=960, cx=560, cy=420, rot=1.1); SLOT = [(60 + (i % 3) * 540, 118 + (i // 3) * 372) for i in range(6)]
    CAM = dict(a0=[-128, -505, 2.6, 0], a1=[-60, -385, 1.5, -2.0], a2=[560, 420, 1.04, 0.5], wide=[300, 70, 0.72, 0.3])
    DESK_A = (-1350, -1000, 3500, 2190)
else:
    PW, PH = 440, 247.5
    BOARD = dict(w=1000, h=1330, cx=40, cy=330, rot=0.9); SLOT = [(45 + (i % 2) * 470, 128 + (i // 2) * 348) for i in range(6)]
    CAM = dict(a0=[-168, -440, 2.2, 0], a1=[-120, -300, 1.1, -1.6], a2=[40, 250, 1.015, 0.4], wide=[90, 70, 0.9, 0.3])
    DESK_A = (-1350, -1500, 2500, 4000)
CLIPNAME = ['iman_interview_A-cam.mov', 'eric_masterclass_v4.mov', 'luke_podcast_9x16.mp4', 'thumbnail_build_v2.mov', 'shibuya_broll_04.mov', 'kiyosaki_doc_ep2.mov']
if not V:
    GAPX = 16; SW = 130 + 6 * (PW + GAPX) + 50; LY = 128; SH = LY + PH + 250
    TSLOT = [(130 + i * (PW + GAPX), LY) for i in range(6)]; A1Y = LY + PH + 22; A2Y = A1Y + 96; LANE = (SW - 160, 80)
else:
    PIT = PH + 36; SW = 148 + PW + 14 + 92 + 10 + 92 + 36; SH = 132 + 6 * PIT + 40
    TSLOT = [(148, 132 + 28 + i * PIT) for i in range(6)]; A1X = 148 + PW + 14; A2X = A1X + 102; LANE = (84, 6 * PIT - 20); A1Y = 0
STRIP = dict(w=SW, h=SH, cx=7000, cy=0, rot=0)
DESK_B = (7000 - 3000, -3200, 6000, 5200)
EW = W if not V else round(H * 16 / 9); EH = H; P3 = 1600
RES = [3.0 if not V else 3.4, 1.5, 1.5, 1.5, 1.5, 1.5]          # canvas px per desk unit; the hero panel is pushed into
LABEL = ['01 — THE CREATOR', '02 — CAMERA', '03 — PHONE', '04 — PRESS PLAY', '05 — THE CROWD', '06 — THE MARK']
PHONE = [157, 38, 98, 240]
k = PW / 560.0

# panel clips: (file, object-position)
CLIP = [('p0', '50% 50%'), ('p1', '50% 50%'), ('p2', '50% 30%'), ('p3', '50% 50%'), ('p4', '50% 50%'), ('p5', '50% 50%')]
b_ = C['beats']['beat']
vstart = [C['brush'] - 0.1 + 0.3 * (5 - i) for i in range(6)]
vend = [C['sound'] + b_] + [C['sound'] + 0.12] * 5
BEAT = b_
MONT = (['v0', 'v1', 'v2', 'v3'] if V else ['m0', 'm1', 'm2', 'm3'])
MPOS = ['50% 50%'] * 4

def video(id_, src, t0, t1, ms, cls, style='', track=3):
    rate = ''
    if MBS:
        if t1 <= MBA or t0 >= MBB: return ''
        s_ = max(t0, MBA); ms = ms + (s_ - t0); t0, t1 = (s_ - MBA) * MBK, (min(t1, MBB) - MBA) * MBK; rate = f' data-playback-rate="{1 / MBK}"'
    return (f'<video id="{id_}" class="clip {cls}" data-start="{t0:.4f}" data-duration="{t1 - t0:.4f}" data-media-start="{ms:.3f}" '
            f'data-track-index="{track}"{rate} src="assets/media/{src}.mp4" muted playsinline preload="auto" style="{style}"></video>')

cards = ''; dio = ''; dio0 = ''
for i in range(6):
    cards += (f'<div class="card" id="cd{i}"><div class="csh" id="cs{i}"></div><div class="csh soft" id="ct{i}"></div><div class="cin"><canvas id="ca{i}" width="{round(PW * 1.6)}" height="{round(PH * 1.6)}"></canvas></div></div>')
    if i == 2:
        x, y, w, h = [v * k for v in PHONE]; vst = f'left:{x:.1f}px;top:{y:.1f}px;width:{w:.1f}px;height:{h:.1f}px;object-position:{CLIP[i][1]}'
    else:
        vst = f'left:0;top:0;width:{PW}px;height:{PH}px;object-position:{CLIP[i][1]}'
    dio_i = (f'<div class="dg" id="dg{i}"><div class="gsh" id="g0{i}"></div><div class="gsh" id="g1{i}"></div><div class="gsh" id="g2{i}"></div>'
            f'<div class="pl" id="pb{i}"><div class="cin">' + video(f'pv{i}', CLIP[i][0], vstart[i], vend[i], 0.15, 'pv', vst, 3 + i)
            + f'<canvas id="cc{i}" width="{round(PW * RES[i])}" height="{round(PH * RES[i])}"></canvas></div></div>'
            f'<canvas class="pl cut" id="ps{i}" width="{round(PW * 1.3)}" height="{round(PH * 1.3)}"></canvas><canvas class="pl cut" id="pf{i}" width="{round(PW * 1.3)}" height="{round(PH * 1.3)}"></canvas></div>')
    if i == 0: dio0 = dio_i
    else: dio += dio_i
mont = ''.join(video(f'mv{j}', MONT[j], C['sound'] + BEAT * (j + 1), C['sound'] + BEAT * (j + 2) + (0.02 if j < 3 else 0), 0.05, 'mv', f'object-position:{MPOS[j]}', 10 + j) for j in range(4))
chess = video('chessv', 'feel', C['shot'], C['white'] + 0.1, 0.0, 'mv', f"object-position:{'54% 50%' if V else '50% 50%'}", 15)
loop = video('loopv', 'loop', C['twist'] + 1.0, D, 0.0, 'mv', 'object-position:50% 50%', 16)

frames = ''.join(f'<div class="fr" style="left:{x}px;top:{y}px;width:{PW}px;height:{PH}px"></div>'
                 f'<div class="fl" style="left:{x}px;top:{y + PH + 12}px;width:{PW}px"><span>{LABEL[i]}</span><i></i><i></i></div>' for i, (x, y) in enumerate(SLOT))
tslots = ''.join(f'<div class="ts" style="left:{x}px;top:{y}px;width:{PW}px;height:{PH}px"></div><div class="tab" id="tab{i}" style="left:{x}px;top:{y - 25}px">{CLIPNAME[i]}</div>' for i, (x, y) in enumerate(TSLOT))
if not V:
    tx0 = TSLOT[0][0]
    lanes = (f'<div class="lane v2" id="lv2" style="top:{LY - 68}px;height:36px"><b>V2</b><u style="left:{tx0 + 40}px;width:210px">TITLE_01</u><u style="left:{tx0 + 1100}px;width:260px">LOWER-THIRD_iman</u><u style="left:{tx0 + 2520}px;width:200px">LOGO_STING</u></div>'
             f'<div class="lane" style="top:{LY - 28}px;height:{PH + 34}px"><b>V1</b></div>'
             f'<div class="lane a1" style="top:{A1Y}px;height:90px"><b>A1</b><canvas id="a1" width="{LANE[0]}" height="80" style="left:{tx0}px;top:5px;width:{LANE[0]}px;height:80px"></canvas></div>'
             f'<div class="lane a1" style="top:{A2Y}px;height:90px"><b>A2</b><canvas id="a2" width="{LANE[0]}" height="80" style="left:{tx0}px;top:5px;width:{LANE[0]}px;height:80px"></canvas></div>')
    ticks = ''.join(f'<i style="left:{tx0 + j * 32}px;height:{16 if j % 4 == 0 else 8}px"></i>' for j in range(int((SW - tx0 - 20) / 32)))
    ruler = f'<div class="ruler" style="left:0;right:0;top:50px;height:26px;border-bottom:1.5px solid rgba(42,42,44,.55)">{ticks}<em style="left:{tx0 + 520}px"></em><em class="y" style="left:{tx0 + 1560}px"></em><em style="left:{tx0 + 2590}px"></em></div><div id="rbar" style="left:{tx0}px;top:80px;width:{SW - tx0 - 30}px;height:5px"></div>'
else:
    tx0 = TSLOT[0][1]
    lanes = (f'<div class="lane vv" style="left:{TSLOT[0][0] - 8}px;width:{PW + 16}px"><b>V1</b></div><div class="lane vv v2" id="lv2" style="left:76px;width:58px"><b>V2</b><u style="top:300px;height:190px"></u><u style="top:1050px;height:240px"></u></div>'
             f'<div class="lane vv a1" style="left:{A1X}px;width:92px"><b>A1</b><canvas id="a1" width="{LANE[0]}" height="{round(LANE[1])}" style="left:4px;top:{tx0 - 96}px;width:{LANE[0]}px;height:{LANE[1]}px"></canvas></div>'
             f'<div class="lane vv a1" style="left:{A2X}px;width:92px"><b>A2</b><canvas id="a2" width="{LANE[0]}" height="{round(LANE[1])}" style="left:4px;top:{tx0 - 96}px;width:{LANE[0]}px;height:{LANE[1]}px"></canvas></div>')
    ticks = ''.join(f'<i style="top:{tx0 + j * 32}px;width:{16 if j % 4 == 0 else 8}px"></i>' for j in range(int((SH - tx0 - 20) / 32)))
    ruler = f'<div class="ruler vr" style="left:26px;top:0;bottom:0;width:26px;border-right:1.5px solid rgba(42,42,44,.55)">{ticks}<em style="top:{tx0 + 300}px"></em><em class="y" style="top:{tx0 + 980}px"></em></div><div id="rbar" style="left:58px;top:{tx0}px;width:5px;height:{SH - tx0 - 30}px"></div>'

def img(name, x, y, w, rot=0, extra=''):
    return f'<img class="pr" src="assets/media/{name}" style="left:{x}px;top:{y}px;width:{w}px;transform:rotate({rot}deg);{extra}">'

def hw(text, x, y, size, rot, at, dur=None, red=False, extra=''):
    dur = dur or max(0.35, len(text) * 0.035)
    return f'<div class="hw{" red" if red else ""}" data-at="{at:.3f}" data-d="{dur:.3f}" style="left:{x}px;top:{y}px;font-size:{size}px;transform:rotate({rot}deg);{extra}">{text}</div>'
def mk(d, x, y, at, dur=0.3, red=False, w=200, h=80):
    return f'<svg class="mk{" red" if red else ""}" data-at="{at:.3f}" data-d="{dur:.3f}" style="left:{x}px;top:{y}px" width="{w}" height="{h}"><path pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="{d}"/></svg>'
PAW = [1.25, 0.9, 0.85, 0.85, 0.95, 0.8]; pa = []; acc = 0
for w_ in PAW: acc += w_; pa.append(C['draw0'] + acc / sum(PAW) * (C['draw1'] - C['draw0']) + 0.12)
SHOTS = ['creator', 'camera', 'phone', 'play', 'crowd', 'mark']
script_notes = (hw('open on the logo?', 392, 112, 30, -3, 0.35, 0.45) + mk('M2 22 C60 16 150 26 206 14', 388, 106, 0.95, 0.22, w=240, h=40)
    + hw('hook in first 2s !', 318, 268, 36, -3, C['t'][0] + 0.9, 0.5, True) + mk('M44 40 C36 28 28 16 18 4 M18 4 l-1 14 M18 4 l12 7', 262, 232, C['t'][0] + 1.45, 0.25, True, 60, 46)
    + hw('page 1 of 1', 800, 1340, 26, -2, 1.2, 0.3))
bx_note = (1140, 96) if not V else (520, 86)
board_notes = (hw('b-roll here', SLOT[4][0] + PW * 0.5, SLOT[4][1] + PH + 22, 32, -3, pa[4] - 0.2, 0.3, True) + mk('M4 30 C20 18 34 10 52 4 M52 4 l-13 2 M52 4 l-5 12', SLOT[4][0] + PW * 0.5 - 60, SLOT[4][1] + PH - 4, pa[4] + 0.05, 0.2, True, 60, 36)
    + hw('cut the pause', SLOT[1][0] + PW * 0.42, SLOT[1][1] + PH + 20, 32, -2, C['lift'] - 0.45, 0.3) + mk('M4 14 C40 8 90 18 150 8', SLOT[1][0] + PW * 0.42, SLOT[1][1] + PH + 44, C['lift'] - 0.15, 0.15, w=160, h=24)
    + hw('00:07', bx_note[0], bx_note[1] - 62, 30, -4, pa[0], 0.25) + mk('M70 8 C30 2 2 16 6 34 C12 54 80 52 92 30 C98 14 80 4 52 6', bx_note[0] - 14, bx_note[1] - 72, pa[0] + 0.25, 0.3, True, 100, 60)
    + hw('made by POWER', BOARD['w'] - (400 if not V else 400), (30 if not V else BOARD['h'] - 84), 46, -4, C['twist'] + 1.3, 0.45) + mk('M4 22 l14 16 l30 -34', BOARD['w'] - (130 if not V else 130), (24 if not V else BOARD['h'] - 90), C['twist'] + 1.8, 0.2, True, 60, 44))
sx, sy = (BOARD['cx'] + BOARD['w'] / 2 + 30, BOARD['cy'] - 430) if not V else (BOARD['cx'] + BOARD['w'] / 2 - 150, BOARD['cy'] + BOARD['h'] / 2 + 30)
shots = f'<div class="sticky" style="left:{sx}px;top:{sy}px;transform:rotate(5deg)">' + hw('SHOTS', 22, 14, 34, -2, C['swap'] + 0.5, 0.25) + ''.join(
    hw(f'{n}', 30, 50 + i * 28, 27, -1, C['swap'] + 0.6 + i * 0.07, 0.15) + mk('M2 12 l8 9 l16 -18', 160, 46 + i * 28, pa[i] - 0.02, 0.14, True, 30, 26) for i, n in enumerate(SHOTS)) + '</div>'
sx2, sy2 = (BOARD['cx'] - BOARD['w'] / 2 - 250, BOARD['cy'] + 130) if not V else (BOARD['cx'] - BOARD['w'] / 2 - 60, BOARD['cy'] + BOARD['h'] / 2 + 60)
exp_note = f'<div class="sticky" style="left:{sx2}px;top:{sy2}px;transform:rotate(-6deg)">' + hw('export 9:16', 24, 60, 44, -3, C['twist'] + 0.9, 0.4) + hw('+ 16:9', 60, 118, 44, -3, C['twist'] + 1.25, 0.25) + mk('M4 22 l14 16 l30 -34', 150, 160, C['twist'] + 1.6, 0.2, True, 60, 44) + '</div>'
strip_notes = ((hw('music up', TSLOT[0][0] + 300, A2Y + 92, 40, -2, C['brush'] + 1.2, 0.35, True) + mk('M4 40 C10 24 22 12 40 4 M40 4 l-14 1 M40 4 l-3 14', TSLOT[0][0] + 250, A2Y + 60, C['brush'] + 1.5, 0.2, True, 50, 46)
    + hw('v3 \u2192 client', SW - 420, 12, 34, -3, C['cut'] + 0.5, 0.35)) if not V else
    (hw('music up', A2X - 40, SH - 44, 36, -3, C['brush'] + 1.2, 0.35, True) + hw('v3 \u2192 client', 180, 60, 34, -3, C['cut'] + 0.5, 0.35)))
mm = int(D) // 60; ss = int(round(D)) % 60
CFG = dict(V=V, W=W, H=H, D=D, C=C, PW=PW, PH=PH, K=k, RES=RES, BOARD=BOARD, SLOT=SLOT, STRIP=STRIP, TSLOT=TSLOT, CAM=CAM, PHONE=PHONE, BEAT=BEAT, WAVE=WAVE, EW=EW, EH=EH, P3=P3, A1Y=A1Y, LANE=LANE, DUR=DUR, MBA=MBA, MBK=(MBK if MBS else 0))

html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>POWER — This video doesn’t exist yet ({FMT})</title>
<script src="vendor/gsap.min.js"></script>
<style>
@font-face{{font-family:"Courier Prime";src:url("assets/fonts/CourierPrime-Regular.ttf");font-weight:400}}
@font-face{{font-family:"Courier Prime";src:url("assets/fonts/CourierPrime-Bold.ttf");font-weight:700}}
@font-face{{font-family:"Fraunces";src:url("assets/fonts/Fraunces.ttf");font-weight:100 900;font-style:normal}}
@font-face{{font-family:"Fraunces";src:url("assets/fonts/Fraunces-Italic.ttf");font-weight:100 900;font-style:italic}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{background:#F3EEE6;overflow:hidden}}
#root{{position:relative;width:100%;height:100%;overflow:hidden;background:#b08a66;font-family:"Courier Prime",monospace;color:#2A2A2C}}
.world,.scr{{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;will-change:transform}}
.scr{{width:100%;height:100%}}
.world>*,.pr{{position:absolute}}
.desk{{background-size:100% 100%}}
.sheet{{position:absolute;background:#F3EEE6 url(assets/media/paper.jpg) center/cover;box-shadow:0 1px 0 rgba(255,255,255,.5) inset,2px 3px 5px rgba(40,22,8,.30),14px 22px 44px rgba(40,22,8,.34)}}
/* screenplay page: US letter at 129.4 px/in, 12 pt Courier Prime = 10 cpi */
#script{{left:-550px;top:-712px;width:1100px;height:1424px}}
#script .ln{{position:absolute;left:194px;font-size:21.57px;line-height:21.57px;white-space:pre;color:#1d1d20;letter-spacing:0;font-kerning:none;font-variant-ligatures:none}}
#script .hole{{position:absolute;left:36px;width:34px;height:34px;border-radius:50%;background:#7a5a3c;box-shadow:inset 3px 4px 5px rgba(20,10,0,.65),0 1px 0 rgba(255,255,255,.6)}}
#cur{{display:inline-block;width:12.4px;height:20px;background:#1d1d20;vertical-align:-3px;margin-left:1px}}
#ul{{position:absolute;left:170px;top:226px;width:460px;height:44px}}
#board{{width:{BOARD['w']}px;height:{BOARD['h']}px}}
#board h1{{position:absolute;left:{60 if not V else 45}px;top:{36 if not V else 40}px;font:italic 400 {34 if not V else 30}px/1 "Fraunces",serif;font-variation-settings:"opsz" 36,"SOFT" 60;letter-spacing:.005em;color:#2A2A2C;text-indent:-.42em}}
#board .meta{{position:absolute;left:{60 if not V else 45}px;bottom:{26 if not V else 30}px;font-size:12.5px;letter-spacing:.16em;color:rgba(42,42,44,.72);white-space:pre}}
#board .rule{{position:absolute;left:{60 if not V else 45}px;right:{60 if not V else 45}px;top:{88 if not V else 110}px;height:1px;background:rgba(42,42,44,.4)}}
.fr{{position:absolute;border:1px solid rgba(60,66,80,.42)}}
.fl{{position:absolute;height:60px}} .fl span{{font-size:11.5px;letter-spacing:.18em;color:rgba(42,42,44,.75)}}
.fl i{{display:block;height:1px;background:rgba(60,66,80,.26);margin-top:13px}}
#strip{{left:{7000 - SW/2}px;top:{-SH/2}px;width:{SW}px;height:{SH}px;background:#ECE8DE url(assets/media/paper2.jpg) center/600px}}
#strip .hd{{position:absolute;left:28px;top:18px;font-size:12px;letter-spacing:.2em;color:rgba(42,42,44,.7);white-space:pre}}
#strip .ruler{{position:absolute}} #strip .ruler em{{position:absolute;bottom:2px;border:7px solid transparent;border-top:11px solid #C0392B}} #strip .ruler em.y{{border-top-color:#d9a514}} #strip .vr i{{left:auto;right:0;height:1.2px !important;bottom:auto}} #strip .vr em{{bottom:auto;right:-2px;border:7px solid transparent;border-right:11px solid #C0392B}}
#strip .tc{{left:auto;right:36px;font-size:17px;font-weight:700;letter-spacing:.08em;color:rgba(42,42,44,.85)}}
#rbar{{position:absolute;background:#b9b3a6;border-radius:3px}}
.tab{{position:absolute;height:21px;padding:2px 9px 0;font-size:12.5px;letter-spacing:.02em;white-space:nowrap;color:rgba(42,42,44,.8);border:1px solid rgba(42,42,44,.4);border-bottom:none;border-radius:4px 4px 0 0;background:rgba(42,42,44,.05)}} .tab.on{{background:#3b6fd4;color:#fff;border-color:#2c56ab}}
.lane.vv{{top:96px;bottom:22px;right:auto;border:none;border-left:1.2px solid rgba(42,42,44,.38);border-right:1.2px solid rgba(42,42,44,.38)}} .lane.vv b{{left:50%;top:10px;margin:0 0 0 -12px}}
.lane u{{position:absolute;top:5px;bottom:5px;text-decoration:none;font-size:11px;padding:6px 8px;color:rgba(42,42,44,.75);border:1px solid rgba(42,42,44,.45);border-radius:3px;background:rgba(42,42,44,.07);overflow:hidden}} .lane.vv u{{left:6px;right:6px;bottom:auto;padding:0}} .lane.on u{{background:#b25fd0;color:#fff;border-color:#8a3fa8}}
@font-face{{font-family:"Caveat";src:url("assets/fonts/Caveat.ttf");font-weight:400 700}}
.hw{{position:absolute;font-family:"Caveat",cursive;font-weight:500;color:#34343a;white-space:nowrap;transform-origin:0 50%;line-height:1}} .hw.red{{color:#bf3a2b}}
.mk{{position:absolute;overflow:visible}} .mk path{{fill:none;stroke:#34343a;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}} .mk.red path{{stroke:#bf3a2b}}
.sticky{{position:absolute;width:230px;height:230px;background:url(assets/media/sticky.png) center/cover;box-shadow:1px 2px 3px rgba(30,16,6,.35),8px 14px 22px rgba(30,16,6,.28)}} .sticky .hw{{color:#2c2c30}}
#kraft{{position:absolute;background:url(assets/media/kraft.jpg) center/cover;box-shadow:2px 3px 5px rgba(30,16,6,.35),12px 20px 40px rgba(30,16,6,.3)}}
.tod{{position:absolute;inset:0;mix-blend-mode:multiply;pointer-events:none}}
#motes{{position:absolute;inset:0;overflow:hidden}} #motes img{{position:absolute;left:0;top:0;width:64px;height:64px}}
#fgb{{position:absolute;left:0;top:0;width:760px;filter:blur(7px)}}
#strip .ruler i{{position:absolute;bottom:0;width:1.2px;background:rgba(42,42,44,.6)}} #strip .ruler span{{position:absolute;bottom:9px;font-size:9.5px;letter-spacing:.08em;color:rgba(42,42,44,.62)}}
.lane{{position:absolute;left:22px;right:22px;border-top:1.2px solid rgba(42,42,44,.38);border-bottom:1.2px solid rgba(42,42,44,.38);background:rgba(42,42,44,.035)}}
.lane b{{position:absolute;left:14px;top:50%;margin-top:-9px;font-size:15px;font-weight:700;letter-spacing:.1em;color:rgba(42,42,44,.75)}}
.lane canvas{{position:absolute}}
.ts{{position:absolute;border:1px dashed rgba(42,42,44,.3)}}
#ph{{position:absolute;top:44px;left:20px;width:{'2.5px' if not V else str(SW - 40) + 'px'};height:{str(SH - 60) + 'px' if not V else '2.5px'};background:#E31737;box-shadow:1px 2px 3px rgba(40,22,8,.35)}}
#ph:before{{content:"";position:absolute;left:-8px;top:-2px;border:9.3px solid transparent;border-top:13px solid #E31737;display:{"block" if not V else "none"}}}
.card{{position:absolute;left:0;top:0;width:{PW}px;height:{PH}px;transform-origin:50% 50%;will-change:transform}}
.csh{{position:absolute;inset:0;background:rgba(40,22,8,.55);filter:blur(10px);will-change:transform,opacity}} .csh.soft{{filter:blur(30px)}}
.p3{{position:absolute;left:0;top:0;width:{W}px;height:{H}px;perspective:{P3}px;perspective-origin:{W/2}px {H/2}px;overflow:hidden}}
#s3{{position:absolute;left:0;top:0;width:{W}px;height:{H}px;overflow:hidden;background:linear-gradient(#1d130c 0%,#4a3220 38%,#8a6846 60%)}}
#w3,#w3g,#w3h{{position:absolute;left:{W/2}px;top:{H/2}px;width:0;height:0;transform-style:preserve-3d;transform-origin:0 0}}
#w3>*,#w3g>*,#w3h>*{{position:absolute}}
.dg{{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}}
.pl{{position:absolute;left:0;top:0;width:{PW}px;height:{PH}px;transform-origin:50% 100%;backface-visibility:hidden}}
.gsh{{position:absolute;left:0;top:0;width:{PW}px;height:56px;background:radial-gradient(ellipse 50% 50% at 50% 50%,rgba(40,22,8,.5),rgba(40,22,8,0) 100%)}}
#strip{{transform:translateZ(.5px)}}
#stain{{position:absolute;left:0;top:0;width:100%;height:100%;mix-blend-mode:multiply}}
#dust{{position:absolute}}
#endw{{position:absolute;left:0;top:0;width:{EW}px;height:{EH}px;transform-origin:0 0;overflow:hidden;box-shadow:0 0 0 1px rgba(60,66,80,.5)}}
#endin{{position:absolute;left:{(EW-W)/2}px;top:0;width:{W}px;height:{H}px}}
#loopw{{position:absolute;inset:0;opacity:0}}
#snare{{position:absolute;inset:0;mix-blend-mode:screen;background:url(assets/media/leak.jpg) center/cover;opacity:0}}
.cin{{position:absolute;inset:0;overflow:hidden;background:#111}}
.cin canvas{{position:absolute;left:0;top:0;width:100%;height:100%}}
.pv{{position:absolute;object-fit:cover}}
.mv{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
#mont{{position:absolute;inset:0;transform-origin:50% 50%}}
#feel{{position:absolute;inset:0;overflow:hidden;background:#06040a}}
#feel div{{position:absolute;inset:0;width:100%;height:100%}}
#feelin{{transform-origin:50% 48%}}
.blend{{mix-blend-mode:screen;background-size:cover;background-position:center}}
#grain{{position:absolute;inset:-2px;mix-blend-mode:soft-light;background-size:{640 * 1.5}px {360 * 1.5}px;opacity:.5;pointer-events:none}}
#vig{{position:absolute;inset:0;background:radial-gradient(ellipse 76% 76% at 46% 44%,rgba(30,16,6,0) 52%,rgba(30,16,6,.34) 100%)}}
#hud{{position:absolute;top:{92 if V else 44}px;right:{168 if V else 56}px;font-size:{21 if V else 19}px;letter-spacing:.14em;white-space:pre;font-weight:700}}
#hud i{{display:inline-block;width:9px;height:9px;border-radius:50%;background:#E31737;margin-right:10px;vertical-align:1px}}
#wave{{position:absolute;left:0;top:0}}
#flash{{position:absolute;inset:0;background:#fff6e8;opacity:0}}
#end{{position:absolute;inset:0;background:#F3EEE6 url(assets/media/paper.jpg) center/cover;overflow:hidden}}
#ty3{{left:auto !important;right:245px}}
#endlight{{position:absolute;inset:0;background:radial-gradient(ellipse 90% 80% at 38% 30%,rgba(255,246,228,.5),rgba(255,246,228,0) 55%),radial-gradient(ellipse 100% 100% at 50% 50%,rgba(60,40,20,0) 55%,rgba(60,40,20,.16) 100%)}}
#job{{position:absolute;left:0;right:{'70px' if V else '0'};top:{H * 0.44:.0f}px;text-align:center;font:400 {56 if V else 66}px/1.2 "Fraunces",serif;font-variation-settings:"opsz" 60,"SOFT" 50;letter-spacing:-.005em;color:#2A2A2C}}
#logo{{position:absolute;left:0;top:0;transform-origin:0 0}}
#mk{{position:absolute;left:0;top:0}}
#wm{{position:absolute;white-space:nowrap;font:560 100px/1 "Fraunces",serif;font-variation-settings:"opsz" 144,"SOFT" 30;letter-spacing:.035em;color:#141416}}
#wm span{{display:inline-block}} #wm span:nth-child(1){{margin-right:.012em}} #wm span:nth-child(2){{margin-right:-.004em}} #wm span:nth-child(3){{margin-right:-.012em}} #wm span:nth-child(4){{margin-right:.008em}}
#bar{{position:absolute;height:40px}}
#bar .tr{{position:absolute;left:0;right:0;top:9px;height:3px;border-radius:2px;background:rgba(42,42,44,.22)}}
#bar .fi{{position:absolute;left:0;top:7px;height:7px;border-radius:4px;background:#141416;width:0}}
#bar .kn{{position:absolute;top:1px;width:19px;height:19px;border-radius:50%;background:#141416;margin-left:-9px}}
#bar span{{position:absolute;top:32px;font-size:19px;letter-spacing:.12em;color:rgba(42,42,44,.7)}}
#live{{position:absolute;left:0;right:{'70px' if V else '0'};text-align:center;font-size:{27 if V else 31}px;font-weight:700;letter-spacing:.42em;color:#2A2A2C}}
#live i{{display:inline-block;width:12px;height:12px;border-radius:50%;background:#E31737;margin-right:16px;vertical-align:2px}}
#dom{{position:absolute;left:0;right:{'70px' if V else '0'};text-align:center;white-space:pre;font:440 {88 if V else 128}px/1 "Fraunces",serif;font-variation-settings:"opsz" 144,"SOFT" 40;letter-spacing:-.018em;color:#141416}}
#dom u{{text-decoration:none;color:#E31737}}
#domul{{position:absolute}}
#mail{{position:absolute;left:0;right:{'70px' if V else '0'};text-align:center;font-size:{34 if V else 35}px;letter-spacing:.05em;color:#2A2A2C}}
</style></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="{W}" data-height="{H}" data-fps="30">
 <div class="scr" id="paperworld">
 <div class="world" id="wA">
  <div class="desk" style="left:{DESK_A[0]}px;top:{DESK_A[1]}px;width:{DESK_A[2]}px;height:{DESK_A[3]}px;background-image:url(assets/media/desk.jpg)"></div>
  {img('ring.png', -1010, -330, 330, 20)}{img('eraser.png', 1500 if not V else 420, 120 if not V else 1180, 250, -14)}
  <div id="kraft" style="left:-720px;top:-640px;width:1260px;height:1560px;transform:rotate(-3.5deg)"></div>
  <div class="sheet" id="script">
   <div class="hole" style="top:160px"></div><div class="hole" style="top:695px"></div><div class="hole" style="top:1230px"></div>
   <div class="ln" style="top:129px" id="ty0"></div><div class="ln" style="top:172.1px" id="ty1"></div><div class="ln" style="top:215.3px" id="ty2"></div><div class="ln" style="top:280px" id="ty3"></div>{script_notes}
   <canvas id="ul" width="1380" height="132"></canvas>
  </div>
  <div class="sheet" id="board">
   <h1>“This video doesn’t exist yet.”</h1>
   <div class="meta">POWER STUDIOS  ·  STORYBOARD  ·  SHEET 01/01</div><div class="rule"></div>
   {frames}
   <canvas id="dust" width="{BOARD['w']}" height="{BOARD['h']}" style="left:0;top:0;width:{BOARD['w']}px;height:{BOARD['h']}px"></canvas>
   {board_notes}
   {img('tape.png', -46, -30, 190, -38)}{img('tape.png', BOARD['w'] - 140, -26, 190, 34)}
  </div>
  {shots}{exp_note}
 </div>
 <div class="world" id="wC">{cards}</div>
 <div class="world" id="wE"><div id="endw"><div id="end"><div id="endin">
  <div id="endlight"></div>
  <div id="job">That\u2019s the job.</div>
  <div id="logo"><canvas id="mk" width="660" height="660"></canvas><div id="wm"><span>P</span><span>O</span><span>W</span><span>E</span><span>R</span></div>
   <div id="bar"><div class="tr"></div><div class="fi" id="bfi"></div><div class="kn" id="bkn"></div><span style="left:0">0:00</span><span style="right:0">{mm}:{ss:02d}</span></div></div>
  <div id="live"><i></i>NOW LIVE</div>
  <div id="dom"></div><canvas id="domul" width="1800" height="120"></canvas>
  <div id="mail">contact@powerstudios.online</div>
  <img class="pr" id="psh2" src="assets/media/pencil_shadow.png" style="left:0;top:0;transform-origin:0 50%"><img class="pr" id="pen2" src="assets/media/pencil.png" style="left:0;top:0;transform-origin:0 50%">
 </div><div id="loopw">{loop}</div></div></div></div>
 <div class="world" id="wP">
  <img class="pr" id="psh" src="assets/media/pencil_shadow.png" style="left:0;top:0;transform-origin:0 50%"><img class="pr" id="pen" src="assets/media/pencil.png" style="left:0;top:0;transform-origin:0 50%">
 </div>
 <div class="world" id="wL">
  <img class="pr" src="assets/media/gobo.png" style="left:{DESK_A[0]}px;top:{DESK_A[1]}px;width:{DESK_A[2]}px;height:{DESK_A[3]}px"><img class="pr" src="assets/media/light.png" style="left:{DESK_A[0]}px;top:{DESK_A[1]}px;width:{DESK_A[2]}px;height:{DESK_A[3]}px">
 </div>
 <div class="world" id="wF">
  {img('cup.png', -985 if not V else -900, -1060 if not V else -1130, 560)}{img('ruler.png', -640 if not V else -900, 772 if not V else 1010, 1400, 7 if not V else -4)}
 </div>
 <div class="tod" id="todA"></div><div id="vig"></div>
 </div>
 <div id="s3"><div class="p3"><div id="w3g">
  <div class="desk" style="left:{DESK_B[0]}px;top:{DESK_B[1]}px;width:{DESK_B[2]}px;height:{DESK_B[3]}px;background-image:url(assets/media/desk.jpg)"></div>
  <div class="sheet" id="strip">
   <div class="hd">POWER_launch_v3.prproj  /  SEQ 01  /  30 fps</div>
   <div class="hd tc" id="tc">00:00:00:00</div>{ruler}{lanes}{tslots}
   {strip_notes}
   <canvas id="stain" width="{round(SW / 4)}" height="{round(SH / 4)}"></canvas>
   <div id="ph"></div>
  </div>
  <img class="pr" src="assets/media/gobo.png" style="left:{DESK_B[0]}px;top:{DESK_B[1]}px;width:{DESK_B[2]}px;height:{DESK_B[3]}px;transform:translateZ(1px)"><img class="pr" src="assets/media/light.png" style="left:{DESK_B[0]}px;top:{DESK_B[1]}px;width:{DESK_B[2]}px;height:{DESK_B[3]}px;transform:translateZ(1px)">
  <img class="pr" id="bsh" src="assets/media/brush_shadow.png" style="left:0;top:0;transform-origin:0 50%"><img class="pr" id="brs" src="assets/media/brush.png" style="left:0;top:0;transform-origin:0 50%">
 </div></div><div class="p3"><div id="w3">{dio}</div></div><div class="p3" id="hs"><div id="w3h">{dio0}</div></div><img id="fgb" src="assets/media/cup.png"><div class="tod" id="todB"></div><div id="vig3" style="position:absolute;inset:0;background:radial-gradient(ellipse 80% 80% at 50% 46%,rgba(30,16,6,0) 50%,rgba(30,16,6,.4) 100%)"></div></div>
 <div id="motes">{''.join('<img src="assets/media/mote.png">' for _ in range(22))}</div>
 <div id="mont">{mont}</div>
 <div id="feel">
  <div id="feelin">{chess}</div>
  <div id="glow" style="background:radial-gradient(ellipse {'70% 22%' if V else '42% 30%'} at {'60% 47%' if V else '66% 47%'},rgba(255,196,120,.55),rgba(255,160,90,0) 70%);mix-blend-mode:screen"></div>
  <div id="bokeh" class="blend" style="background-image:url(assets/media/bokeh.jpg)"></div>
  <div id="leak" class="blend" style="background-image:url(assets/media/leak.jpg)"></div>
  <div id="streak" class="blend" style="background-image:url(assets/media/streak.jpg);background-size:100% 100%"></div>
  <div id="fvig" style="background:radial-gradient(ellipse 80% 80% at 55% 48%,rgba(0,0,0,0) 45%,rgba(4,2,8,.6) 100%)"></div>
 </div>
 <canvas id="wave" width="{W}" height="{H}"></canvas>
 <div id="snare"></div>
 <div id="flash"></div>
 <div id="grain"></div>
 <div id="hud"></div>
 <div style="display:none"><img id="tooth" src="assets/media/tooth.png"><img id="paperimg" src="assets/media/paper.jpg"><img id="paper2img" src="assets/media/paper2.jpg">{''.join(f'<img id="wc{i}" src="assets/media/wc{i}.jpg">' for i in range(6))}</div>
</div>
<script>window.CFG={json.dumps(CFG, separators=(',', ':'))};</script>
<script src="src/pencil.js"></script><script src="src/sketches.js"></script><script src="src/film.js"></script>
</body></html>'''
open(os.path.join(R, 'index.html'), 'w').write(html)
print(f'index.html {FMT} {W}x{H} D={D}')
