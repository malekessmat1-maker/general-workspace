#!/usr/bin/env python3
"""POWER "ONE CRAFT. DONE PROPERLY." -> index.html (HyperFrames composition).
usage: python3 src/build.py [16x9|9x16]
All timing comes from production/cues.json (src/cues.py: the VO take placed on the film timeline);
all layout numbers live here (one strict grid per format); src/film.js only animates."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FMT = sys.argv[1] if len(sys.argv) > 1 else '16x9'
V = FMT == '9x16'
W, H = (1080, 1920) if V else (1920, 1080)
C = json.load(open(os.path.join(R, 'production/cues.json')))
S = json.load(open(os.path.join(R, 'production/samples.json')))
D = C['D']
BONE, INK, NAVY, RED = '#F5F2EC', '#111214', '#0F1B2D', '#E31737'
HAIR, PALE, LAB = '#BDB6AA', '#CDC7BC', '#5F5B55'
DHAIR, DLAB = 'rgba(245,242,236,.30)', 'rgba(245,242,236,.74)'

# ------------------------------------------------------------------ grid
if not V:
    X0, X1 = 120, 1800                 # content column
    LBL = 30                           # mono label size
    HDR_Y, HDR_RULE, FTR_RULE, FTR_Y = 44, 98, 992, 1008
    CX, CY = 960, 536                  # optical centre of the content field
else:
    X0, X1 = 60, 950                  # text stays out of the right 12 % and the bottom 20 %
    LBL = 34
    HDR_Y, HDR_RULE, FTR_RULE, FTR_Y = 158, 216, 1500, 234
    CX, CY = 505, 890
CWD = X1 - X0
def px(**k): return ';'.join(f"{a.replace('_', '-')}:{v}px" if isinstance(v, (int, float)) else f"{a.replace('_', '-')}:{v}" for a, v in k.items())
def box(x, y, w, h): return f'left:{x}px;top:{y}px;width:{w}px;height:{h}px'
def tc(frames): return f'00:00:{frames // 30:02d}:{frames % 30:02d}'
G = dict(W=W, H=H, V=V, CX=CX, CY=CY)

# ------------------------------------------------------------------ furniture (header / footer), bone and dark copies
SECS = [('s1', 'What we don’t do'), ('s3', 'What we do'), ('s4', 'For whom'), ('s5', '' if V else 'The inspection')]
def furniture(sfx, dark):
    secs = ''.join(f'<span class="sec" data-k="{k}">{t}</span>' for k, t in SECS)
    return (f'<div class="furn" id="furn{sfx}">'
            f'<div class="mono hl" style="left:{X0}px;top:{HDR_Y}px">POWER</div>'
            f'<div class="mono hr tc" id="tc{sfx}" style="right:{W - X1}px;top:{HDR_Y}px">00:00:00:00</div>'
            f'<div class="rule" style="left:{X0}px;top:{HDR_RULE}px;width:{CWD}px"></div>'
            f'<div class="rule" style="left:{X0}px;top:{FTR_RULE}px;width:{CWD}px"></div>'
            f'<div class="mono secs" id="secs{sfx}" style="left:{X0}px;top:{FTR_Y}px">{secs}</div></div>')

# ------------------------------------------------------------------ beat 1-2: the index of services
ITEMS = ['Websites', 'Ad buying', 'Logos', 'Apps', 'Print', 'Events', 'Video']
if not V: L1 = dict(fs=72, rh=100, x=580, tx=720, w=760, big=300)
else:     L1 = dict(fs=100, rh=148, x=60, tx=210, w=890, big=290)
L1['y'] = round(CY - 7 * L1['rh'] / 2)
rows = ''
for i, it in enumerate(ITEMS):
    y = L1['y'] + i * L1['rh']
    rows += f'<div class="rule lr" style="left:{L1["x"]}px;top:{y}px;width:{L1["w"]}px"></div>'
    rows += f'<div class="row" id="row{i}" style="left:{L1["x"]}px;top:{y}px;width:{L1["w"]}px;height:{L1["rh"]}px"><span class="mono idx">{i + 1:02d}</span>'
    if i < 6: rows += f'<span class="name" style="left:{L1["tx"] - L1["x"]}px"><span class="tx">{it}</span><span class="strike"></span></span>'
    rows += '</div>'
rows += f'<div class="rule lr" style="left:{L1["x"]}px;top:{L1["y"] + 7 * L1["rh"]}px;width:{L1["w"]}px"></div>'
vy = L1['y'] + 6 * L1['rh']
s1 = (f'<div id="s1">{rows}</div>'
      f'<div id="vbig" class="serif" style="left:{L1["tx"]}px;top:{vy}px;height:{L1["rh"]}px;line-height:{L1["rh"]}px;font-size:{L1["fs"]}px">Video</div>'
      f'<div id="vline"></div>')
G['L1'] = dict(L1, vy=vy)

# ------------------------------------------------------------------ beat 3: the frame
hm = S['meta']['hero']
if not V: HP = dict(w=1244, h=700, img='hero.jpg')
else:     HP = dict(w=860, h=1075, img='hero_v.jpg')
HP['x'] = round(CX - HP['w'] / 2); HP['y'] = round(CY - HP['h'] / 2) - (24 if not V else 20)
def ticks(x, y, w, h, cls='ctick', g=10, l=18):
    o = ''
    for (cx, sx) in ((x, -1), (x + w, 1)):
        for (cy, sy) in ((y, -1), (y + h, 1)):
            o += f'<div class="{cls}" style="left:{min(cx + sx * g, cx + sx * (g + l))}px;top:{cy}px;width:{l}px;height:1px"></div>'
            o += f'<div class="{cls}" style="left:{cx}px;top:{min(cy + sy * g, cy + sy * (g + l))}px;width:1px;height:{l}px"></div>'
    return o
s3 = (f'<div id="s3"><div id="hplate" style="{box(HP["x"], HP["y"], HP["w"], HP["h"])}"><img id="himg" src="assets/media/{HP["img"]}"></div>'
      f'<div id="hborder" style="{box(HP["x"], HP["y"], HP["w"], HP["h"])}"></div><div id="hticks">{ticks(HP["x"], HP["y"], HP["w"], HP["h"])}</div>'
      f'<div class="mono hlab" id="hl1" style="left:{HP["x"]}px;top:{HP["y"] + HP["h"] + 26}px">Frame {hm["frame"]:04d}</div>'
      f'<div class="mono hlab" id="hl2" style="right:{W - HP["x"] - HP["w"]}px;top:{HP["y"] + HP["h"] + 26}px">{tc(hm["frame"])}</div></div>')
G['HP'] = HP

# ------------------------------------------------------------------ beat 4: three plates
NAMES = ['Creators', 'Streamers', 'Brands']
s4 = '<div id="s4">'
if not V:
    pw, ph, gap = 448, 560, 96; x0 = round(CX - (3 * pw + 2 * gap) / 2); y0 = 165
    for i in range(3):
        x = x0 + i * (pw + gap)
        s4 += (f'<div class="pl" id="pl{i}"><div class="plc" style="{box(x, y0, pw, ph)}"><img src="assets/media/plate{i + 1}.jpg"></div>'
               f'<div class="rule plr" style="left:{x}px;top:{y0 + ph + 30}px;width:{pw}px"></div>'
               f'<div class="mono plab" style="left:{x}px;top:{y0 + ph + 48}px">Plate {i + 1:02d}</div>'
               f'<div class="serif pname" style="left:{x}px;top:{y0 + ph + 94}px;font-size:76px">{NAMES[i]}</div></div>')
else:
    pw, ph, pit = 465, 372, 404; y0 = round(CY - (2 * pit + ph) / 2)
    for i in range(3):
        y = y0 + i * pit; tx = X0 + pw + 36
        s4 += (f'<div class="pl" id="pl{i}"><div class="plc" style="{box(X0, y, pw, ph)}"><img src="assets/media/plate{i + 1}_v.jpg"></div>'
               f'<div class="rule plr" style="left:{tx}px;top:{y}px;width:{X1 - tx}px"></div>'
               f'<div class="mono plab" style="left:{tx}px;top:{y + 26}px">Plate {i + 1:02d}</div>'
               f'<div class="serif pname" style="left:{tx}px;top:{y + 80}px;font-size:76px">{NAMES[i]}</div></div>')
s4 += '</div>'

# ------------------------------------------------------------------ inspection furniture: title + readout per instrument
# the inspection field: every instrument hangs from YT and stands on YB; the title's cap line is YT, the readout's last rule is YB
if not V: YT, YB = 190, 890; T = dict(x=X0, y=YT - 7, fs=100, rx=X0, rw=460, rh=72, ix=660, iw=1140)
else:     YT, YB = 520, 1490; T = dict(x=X0, y=296, fs=112, rx=X0, rw=CWD, rh=64, ix=X0, iw=CWD)
T['ry'] = YB - 3 * T['rh']; FCY = (YT + YB) // 2
def title(n, name, idn):
    return (f'<div class="tblock" id="t{idn}"><div class="mono" style="left:{T["x"]}px;top:{T["y"]}px">Inspection {n} / 4</div>'
            f'<div class="serif ttl" style="left:{T["x"] - 4}px;top:{T["y"] + (54 if not V else 60)}px;font-size:{T["fs"]}px">{name}</div></div>')
def readout(idn, rws):
    o = f'<div class="rblock" id="r{idn}">'
    for i, (k, v, vid) in enumerate(rws):
        y = T['ry'] + i * T['rh']
        o += (f'<div class="rule" style="left:{T["rx"]}px;top:{y}px;width:{T["rw"]}px"></div>'
              f'<div class="mono rk" style="left:{T["rx"]}px;top:{y + round((T["rh"] - LBL * 1.25) / 2)}px">{k}</div>'
              f'<div class="mono rv" id="{vid}" style="right:{W - T["rx"] - T["rw"]}px;top:{y + round((T["rh"] - LBL * 1.25) / 2)}px">{v}</div>')
    return o + f'<div class="rule" style="left:{T["rx"]}px;top:{T["ry"] + len(rws) * T["rh"]}px;width:{T["rw"]}px"></div></div>'

# ------------------------------------------------------------------ beat 5: the cut
cm = S['meta']['cut']; NFR = cm['n']; CUTI = cm['cut_at'] - cm['first']
if not V: I5 = dict(fw=480, fh=270, gap=18, gx=T['ix'], gw=T['iw'], cy=FCY - 12, ly0=YT, ly1=YB)
else:     I5 = dict(fw=435, fh=245, gap=20, gx=X0, gw=CWD, cy=890, ly0=YT, ly1=1262)   # two whole frames in the gate
I5['pit'] = I5['fw'] + I5['gap']; I5['gy'] = I5['cy'] - I5['fh'] // 2
gy0 = I5['gy'] - 48; GH = I5['fh'] + 16 + round(LBL * 1.25) + 6; gy1 = I5['gy'] + GH + 30
fr5 = ''.join(f'<div class="f5" style="left:{k * I5["pit"]}px;top:0;width:{I5["fw"]}px"><img src="assets/media/cut{k:02d}.jpg" style="width:{I5["fw"]}px;height:{I5["fh"]}px">'
              f'<div class="mono f5n">{cm["first"] + k:04d}</div></div>' for k in range(NFR))
I5['hx'] = I5['gx'] + I5['gw'] // 2
i5 = (f'<div class="inst" id="i5"><div class="rule" style="left:{I5["gx"]}px;top:{gy0}px;width:{I5["gw"]}px"></div>'
      f'<div class="rulerT" style="left:{I5["gx"]}px;top:{gy0 + 1}px;width:{I5["gw"]}px;background-size:{I5["pit"] / 8}px 9px"></div>'
      f'<div id="gate" style="left:{I5["gx"]}px;top:{I5["gy"]}px;width:{I5["gw"]}px;height:{GH}px"><div id="strip">{fr5}</div></div>'
      f'<div class="rule" style="left:{I5["gx"]}px;top:{gy1}px;width:{I5["gw"]}px"></div>'
      f'<div class="rulerB" style="left:{I5["gx"]}px;top:{gy1 - 9}px;width:{I5["gw"]}px;background-size:{I5["pit"] / 8}px 9px"></div>'
      f'<div class="redline" id="cutline" style="left:{I5["hx"] - 1}px;top:{I5["ly0"]}px;height:{I5["ly1"] - I5["ly0"]}px"></div>'
      f'<div class="caltick" id="cal0" style="left:{I5["hx"] - 10}px;top:{I5["ly0"]}px"></div><div class="caltick" id="cal1" style="left:{I5["hx"] - 10}px;top:{I5["ly1"] - 1}px"></div>'
      f'<div class="mono cutlab" id="cutlab" style="left:{I5["hx"] + 18}px;top:{I5["ly0"] - 6}px">Cut</div></div>')
I5.update(n=NFR, cuti=CUTI, first=cm['first'])
G['I5'] = I5
r5 = readout(5, [('Frame', f'{cm["first"]:04d}', 'r5a'), ('Cut', f'{cm["cut_at"] - 1:04d} | {cm["cut_at"]:04d}', 'r5b'), ('Offset', '0 frames', 'r5c')])

# ------------------------------------------------------------------ beat 6: the caption (waveform = this film's own VO around the word "word")
wv = C['wave']; cap = C['cap']; wordf = round(C['word'] * 30)
if not V: I6 = dict(px=T['ix'], py=YT, pw=525, ph=700, tx=T['ix'] + 595, tw=T['iw'] - 595, wy=FCY - 200, wh=240, capfs=48, wfs=38)
else:     I6 = dict(px=X0, py=YT, pw=CWD, ph=540, tx=X0, tw=CWD, wy=1084, wh=100, capfs=54, wfs=50)
on_t = cap[2][1]; t0 = on_t - 0.24; t1 = wv['t1'] + 0.02
n = len(wv['peaks']); pk = [p for i, p in enumerate(wv['peaks']) if t0 <= wv['t0'] + (i + .5) / n * (wv['t1'] - wv['t0']) <= t1]
i_first = next(i for i in range(n) if wv['t0'] + (i + .5) / n * (wv['t1'] - wv['t0']) >= t0)
def tx(t): return (t - t0) / (t1 - t0) * I6['tw']
path = ''
for j, p in enumerate(pk):
    tt = wv['t0'] + (i_first + j + .5) / n * (wv['t1'] - wv['t0']); a = max(1.0, p * I6['wh'] / 2)
    path += f'M{tx(tt):.1f} {I6["wh"] / 2 - a:.1f}V{I6["wh"] / 2 + a:.1f}'
ry = I6['wy'] + I6['wh'] + (30 if not V else 16); ty = ry + (48 if not V else 14)
pm_ = max(pk); pk = [p / pm_ for p in pk]   # normalised to the loudest peak inside the window
fpx = I6['tw'] / ((t1 - t0) * 30)
words6 = ''.join(f'<div class="serif w6" id="w6{i}" style="left:{I6["tx"] + tx(cap[i][1]) + 10:.1f}px;top:{ty}px;font-size:{I6["wfs"]}px">{cap[i][0]}</div>' for i in (2, 3, 4))
wx = I6['tx'] + tx(C['word'])
capY = I6['py'] + I6['ph'] - (112 if not V else 100)
i6 = (f'<div class="inst" id="i6"><div id="p6" style="{box(I6["px"], I6["py"], I6["pw"], I6["ph"])}">'
      f'<video id="v6" class="clip" data-start="{C["i6"]:.4f}" data-duration="{C["bone"] + 1.0 - C["i6"]:.4f}" data-media-start="0" data-track-index="3" src="assets/media/clip6.mp4" muted playsinline preload="auto"></video>'
      f'<div id="capsh"></div><div class="cap6" id="cap6a" style="top:{capY - I6["py"]}px;font-size:{I6["capfs"]}px"><span id="c60">Every</span> <span id="c61">caption,</span></div>'
      f'<div class="cap6" id="cap6b" style="top:{capY - I6["py"]}px;font-size:{I6["capfs"]}px"><span id="c62">on</span> <span id="c63">the</span> <span id="c64">word.</span></div></div>'
      f'<div class="pborder" style="{box(I6["px"], I6["py"], I6["pw"], I6["ph"])}"></div>'
      f'<div id="wavewrap" style="{box(I6["tx"], I6["wy"], I6["tw"], I6["wh"])}"><svg width="{I6["tw"]}" height="{I6["wh"]}" viewBox="0 0 {I6["tw"]} {I6["wh"]}"><path d="{path}" stroke="{BONE}" stroke-opacity=".82" stroke-width="1.4" fill="none"/></svg></div>'
      + ('' if V else f'<div class="mono wl" style="left:{I6["tx"]}px;top:{I6["wy"] - LBL * 1.25 - 14}px">Voice · waveform</div>') +
      f'<div class="rule" id="rul6" style="left:{I6["tx"]}px;top:{ry}px;width:{I6["tw"]}px"></div>'
      f'<div class="rulerT" id="rul6t" style="left:{I6["tx"] + (tx(C["word"]) % fpx):.2f}px;top:{ry + 1}px;width:{I6["tw"] - (tx(C["word"]) % fpx):.2f}px;background-size:{fpx:.3f}px 9px"></div>'
      f'{words6}'
      f'<div id="ph6" style="left:{I6["tx"]}px;top:{I6["wy"] - 8}px;height:{I6["wh"] + 16}px"></div>'
      f'<div class="redline" id="wordline" style="left:{wx - 1:.1f}px;top:{I6["wy"] - 14}px;height:{ty - I6["wy"] + 14 + round(I6["wfs"] * 1.22)}px"></div></div>')
I6.update(t0=t0, t1=t1); G['I6'] = I6
r6 = readout(6, [('Spoken', tc(wordf), 'r6a'), ('Caption', tc(wordf), 'r6b'), ('Offset', '0 frames', 'r6c')])

# ------------------------------------------------------------------ beat 7: the colour (swatches = patch means of the actual pixels, production/samples.json)
sm = S['samples']; SN = ['Skin', 'Shadow', 'Highlight']
bc = json.load(open(os.path.join(R, 'src/shots.json')))['b_crop']
if not V: I7 = dict(sw=560, sh=315, ax=T['ix'], bx=T['ix'] + 580, sy=YT, scx=T['ix'] + 130, scy=YB - 130, sr=130, sq=88)
else:     I7 = dict(sw=435, sh=245, ax=X0, bx=X0 + 455, sy=YT, scx=X0 + 170, scy=1050, sr=170, sq=96)
def mark(pt, crop, ox, i):
    x = ox + (pt[0] - crop[0]) / (crop[2] - crop[0]) * I7['sw']; y = I7['sy'] + (pt[1] - crop[1]) / (crop[3] - crop[1]) * I7['sh']
    return f'<div class="mk mk{i}" style="left:{x - 11:.1f}px;top:{y - 11:.1f}px"></div>'
marks = ''.join(mark(sm['a']['pts'][i], (0, 0, 1280, 720), I7['ax'], i) + mark(sm['b']['pts'][i], bc, I7['bx'], i) for i in range(3))
sws = ''
for i in range(3):
    ca = 'rgb(%d,%d,%d)' % tuple(sm['a']['rgb'][i]); cb = 'rgb(%d,%d,%d)' % tuple(sm['b']['rgb'][i]); q = I7['sq']
    if not V:
        x = I7['ax'] + 320 + i * 280; y = YB - q - 16 - round(LBL * 1.25)
        sws += (f'<div class="swg" id="swg{i}"><div class="sw swa" style="{box(x, y, q, q)};background:{ca}"></div><div class="sw swb" style="{box(x + q, y, q, q)};background:{cb}"></div>'
                f'<div class="mono swl" style="left:{x}px;top:{y + q + 16}px">{SN[i]}</div></div>')
    else:
        x = X1 - 2 * q; y = I7['scy'] - I7['sr'] + 6 + i * 116
        sws += (f'<div class="swg" id="swg{i}"><div class="sw swa" style="{box(x, y, q, q)};background:{ca}"></div><div class="sw swb" style="{box(x + q, y, q, q)};background:{cb}"></div>'
                f'<div class="mono swl" style="left:{I7["scx"] + I7["sr"] + 60}px;top:{y + round((q - LBL * 1.25) / 2)}px">{SN[i]}</div></div>')
r_ = I7['sr']; import math
ang = math.radians(123); lx = r_ * math.cos(ang); ly = -r_ * math.sin(ang)
scope = (f'<div id="scope" style="{box(I7["scx"] - r_, I7["scy"] - r_, 2 * r_, 2 * r_)}"><img id="scA" src="assets/media/scopeA.png"><img id="scB" src="assets/media/scopeB.png">'
         f'<svg width="{2 * r_}" height="{2 * r_}" viewBox="{-r_} {-r_} {2 * r_} {2 * r_}"><circle r="{r_ - 1}" fill="none" stroke="{BONE}" stroke-opacity=".42" stroke-width="1.2"/>'
         f'<circle r="{r_ * .5:.1f}" fill="none" stroke="{BONE}" stroke-opacity=".2" stroke-width="1"/><path d="M{-r_} 0H{r_}M0 {-r_}V{r_}" stroke="{BONE}" stroke-opacity=".2" stroke-width="1"/>'
         + ''.join(f'<path d="M{(r_ - 9) * math.cos(math.radians(a)):.1f} {(r_ - 9) * math.sin(math.radians(a)):.1f}L{(r_ - 1) * math.cos(math.radians(a)):.1f} {(r_ - 1) * math.sin(math.radians(a)):.1f}" stroke="{BONE}" stroke-opacity=".5" stroke-width="1"/>' for a in range(0, 360, 15))
         + f'<path id="skinline" d="M0 0L{lx:.1f} {ly:.1f}" stroke="{RED}" stroke-width="2"/></svg></div>')
laby = I7['sy'] + I7['sh'] + 16
i7 = (f'<div class="inst" id="i7"><div class="shot" style="{box(I7["ax"], I7["sy"], I7["sw"], I7["sh"])}"><img src="assets/media/shotA.jpg"></div><div class="shot" style="{box(I7["bx"], I7["sy"], I7["sw"], I7["sh"])}"><img src="assets/media/shotB.jpg"></div>'
      f'<div class="pborder" style="{box(I7["ax"], I7["sy"], I7["sw"], I7["sh"])}"></div><div class="pborder" style="{box(I7["bx"], I7["sy"], I7["sw"], I7["sh"])}"></div>'
      f'<div class="mono wl" style="left:{I7["ax"]}px;top:{laby}px">Shot A</div><div class="mono wl" style="left:{I7["bx"]}px;top:{laby}px">Shot B</div>'
      f'{marks}{sws}{scope}'
      + (f'<div class="mono wl" style="left:{I7["scx"] - r_}px;top:{I7["scy"] + r_ + 16}px;width:{2 * r_}px;text-align:center">Vectorscope</div>' if False else '') + '</div>')
G['I7'] = I7
r7 = readout(7, [('Shot A', f'Frame {sm["a"]["frame"]:04d}', 'r7a'), ('Shot B', f'Frame {sm["b"]["frame"]:04d}', 'r7b'), ('Samples', 'Matched', 'r7c')])

# ------------------------------------------------------------------ beat 8: the export (checklist + seal), on the white sheet
CK = [('Cut', 'On the frame'), ('Captions', 'On the word'), ('Colour', 'Matched'), ('Sound', '−14 LUFS'), ('Formats', '16:9 · 9:16 · 1:1')]
PM = 'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z'
def pmark(size, fill=INK, dot=True, idn=''):
    return (f'<svg {idn} width="{size}" height="{size}" viewBox="0 0 100 100"><path fill-rule="evenodd" d="{PM}" fill="{fill}"/>' + (f'<circle cx="82" cy="82" r="9" fill="{RED}"/>' if dot else '') + '</svg>')
if not V: I8 = dict(x=T['ix'], y=YT, w=720, rh=140, sx=T['ix'] + 930, sy=FCY, sr=185)
else:     I8 = dict(x=X0, y=YT, w=CWD, rh=100, sx=CX, sy=1255, sr=185)
ck = ''
for i, (k, v) in enumerate(CK):
    y = I8['y'] + i * I8['rh']; b = 32 if not V else 38; by = y + (I8['rh'] - b) // 2
    ck += (f'<div class="rule" style="left:{I8["x"]}px;top:{y}px;width:{I8["w"]}px"></div>'
           f'<div class="cbox" style="{box(I8["x"], by, b, b)}"><svg width="{b}" height="{b}" viewBox="0 0 24 24"><path class="ctk" id="ctk{i}" d="M5.5 12.5l4.5 4.5 8.5-10" fill="none" stroke="{INK}" stroke-width="2" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg></div>'
           f'<div class="mono ckk" style="left:{I8["x"] + b + 26}px;top:{y + round((I8["rh"] - LBL * 1.25) / 2)}px">{k}</div>'
           f'<div class="mono ckv" id="ckv{i}" style="right:{W - I8["x"] - I8["w"]}px;top:{y + round((I8["rh"] - LBL * 1.25) / 2)}px">{v}</div>')
ck += f'<div class="rule" style="left:{I8["x"]}px;top:{I8["y"] + 5 * I8["rh"]}px;width:{I8["w"]}px"></div>'
sr = I8['sr']; tr = sr * 0.775; fs_ = sr * .168; br = tr + fs_ * .70
seal = (f'<div id="seal" style="{box(I8["sx"] - sr, I8["sy"] - sr, 2 * sr, 2 * sr)}"><svg width="{2 * sr}" height="{2 * sr}" viewBox="{-sr} {-sr} {2 * sr} {2 * sr}">'
        f'<defs><path id="sealt" d="M{-tr:.1f} 0A{tr:.1f} {tr:.1f} 0 0 1 {tr:.1f} 0"/><path id="sealb" d="M{-br:.1f} 0A{br:.1f} {br:.1f} 0 0 0 {br:.1f} 0"/>'
        f'<radialGradient id="sealg" cx="40%" cy="36%" r="78%"><stop offset="0" stop-color="#F2EEE6"/><stop offset="1" stop-color="#E4DFD4"/></radialGradient>'
        f'<filter id="emb" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="1.1" dy="1.1" stdDeviation="0.25" flood-color="#ffffff" flood-opacity=".95"/></filter></defs>'
        f'<circle r="{sr - 2}" fill="url(#sealg)"/><g filter="url(#emb)"><circle r="{sr - 3}" fill="none" stroke="{INK}" stroke-opacity=".8" stroke-width="1.6"/><circle r="{sr * .60:.1f}" fill="none" stroke="{INK}" stroke-opacity=".55" stroke-width="1"/>'
        f'<text class="sealt" font-size="{fs_:.1f}" letter-spacing="{fs_ * .34:.2f}" fill="{INK}" text-anchor="middle"><textPath href="#sealt" startOffset="50%">CHECKED</textPath></text>'
        f'<text class="sealt" font-size="{fs_:.1f}" letter-spacing="{fs_ * .34:.2f}" fill="{INK}" text-anchor="middle"><textPath href="#sealb" startOffset="50%">POWER</textPath></text>'
        f'<circle cx="{-(tr + fs_ * .35):.1f}" cy="0" r="2.6" fill="{INK}"/><circle cx="{tr + fs_ * .35:.1f}" cy="0" r="2.6" fill="{INK}"/></g>'
        f'<g transform="translate({-sr * .27:.1f} {-sr * .27:.1f}) scale({sr * .54 / 100:.4f})"><path fill-rule="evenodd" d="{PM}" fill="{INK}"/><circle cx="82" cy="82" r="9" fill="{RED}"/></g></svg></div>')
s8 = f'<div id="s8">{title(4, "The export", 8)}<div id="ck">{ck}</div>{seal}</div>'
G['I8'] = I8

# ------------------------------------------------------------------ beat 9: the sentence; beat 10-11: the mark and the address
if not V: s9 = f'<div id="s9" style="left:0;top:{CY - 110 - 8}px;width:{W}px;height:220px"><div id="sent" class="serif" style="font-size:144px;line-height:220px"><span id="sentA">One craft.</span> <span id="sentB">Done properly.</span></div></div>'
else:     s9 = f'<div id="s9" style="left:0;top:{CY - 190}px;width:{W}px;height:380px"><div id="sent" class="serif" style="font-size:136px;line-height:180px"><span id="sentA" style="display:block">One craft.</span><span id="sentB" style="display:block">Done properly.</span></div></div>'
if not V: M = dict(x0=72, y0=60, x1=W - 72, y1=H - 60, mk=130, wfs=48, ly=CY - 8 - 130, a1=88, a2=32, up=100)
else:     M = dict(x0=64, y0=96, x1=W - 64, y1=H - 96, mk=150, wfs=56, ly=CY - 150, a1=92, a2=34, up=150)
def reg(x, y):
    return (f'<svg class="reg" style="left:{x - 22}px;top:{y - 22}px" width="44" height="44" viewBox="-22 -22 44 44"><circle r="9" fill="none" stroke="{INK}" stroke-opacity=".55" stroke-width="1"/><path d="M-20 0H20M0 -20V20" stroke="{INK}" stroke-opacity=".55" stroke-width="1"/></svg>')
def crop(x, y, sx, sy, l=30, g=0):
    return (f'<div class="crop" style="left:{min(x, x + sx * l)}px;top:{y}px;width:{l}px;height:1px"></div><div class="crop" style="left:{x}px;top:{min(y, y + sy * l)}px;width:1px;height:{l}px"></div>')
marksx = (crop(M['x0'], M['y0'], 1, 1) + crop(M['x1'], M['y0'], -1, 1) + crop(M['x0'], M['y1'], 1, -1) + crop(M['x1'], M['y1'], -1, -1)
          + reg(W // 2, M['y0']) + reg(W // 2, M['y1']) + ('' if V else reg(M['x0'], H // 2) + reg(M['x1'], H // 2)))   # 9:16: no side targets (they would sit on the address line)
lockh = M['mk'] + 34 + round(M['wfs'] * 1.2)
s10 = (f'<div id="s10"><div id="marks">{marksx}</div>'
       f'<div id="lock" style="left:0;top:{M["ly"]}px;width:{W}px;height:{lockh}px"><div id="lmark" style="width:{M["mk"]}px;height:{M["mk"]}px;margin:0 auto">{pmark(M["mk"])}</div>'
       f'<div id="lword" class="serif" style="font-size:{M["wfs"]}px;margin-top:34px;line-height:1.2">POWER</div></div>'
       f'<div id="addr1" class="serif" style="left:0;width:{W}px;top:{M["ly"] + lockh - M["up"] + (76 if not V else 92)}px;font-size:{M["a1"]}px">powerstudios.online</div>'
       f'<div id="addr2" class="mono" style="left:0;width:{W}px;top:{M["ly"] + lockh - M["up"] + (76 if not V else 92) + round(M["a1"] * 1.2) + (26 if not V else 34)}px;font-size:{M["a2"]}px">contact@powerstudios.online</div></div>')
G['M'] = M

CFG = dict(C={k: v for k, v in C.items() if k != 'wave'}, G=G, FMT=FMT)
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width={W}, height={H}"><title>POWER — One craft. Done properly. ({FMT})</title>
<script src="vendor/gsap.min.js"></script>
<style>
@font-face{{font-family:"Cormorant Garamond";src:url("assets/fonts/CormorantGaramond.ttf");font-weight:300 700;font-style:normal}}
@font-face{{font-family:"Cormorant Garamond";src:url("assets/fonts/CormorantGaramond-Italic.ttf");font-weight:300 700;font-style:italic}}
@font-face{{font-family:"IBM Plex Mono";src:url("assets/fonts/IBMPlexMono-Regular.ttf");font-weight:400}}
@font-face{{font-family:"IBM Plex Mono";src:url("assets/fonts/IBMPlexMono-Medium.ttf");font-weight:500}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{background:{BONE};overflow:hidden}}
#root{{position:relative;width:100%;height:100%;overflow:hidden;background:{BONE};color:{INK};font-family:"IBM Plex Mono",monospace;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}}
#root div,#root span.abs,#root img,#root svg,#root video{{position:absolute}}
.serif{{font-family:"Cormorant Garamond",serif;font-weight:500;font-variant-ligatures:none;font-variant-numeric:lining-nums;white-space:nowrap}}
.mono{{font-family:"IBM Plex Mono",monospace;font-weight:400;font-size:{LBL}px;line-height:1.25;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;color:{LAB};font-variant-numeric:tabular-nums}}
.rule{{height:1px;background:{HAIR}}}
#bone,#dark{{left:0;top:0;width:{W}px;height:{H}px}}
#bone{{background:{BONE}}}
#dark{{background:{NAVY};color:{BONE}}}
#dark .mono{{color:{DLAB}}} #dark .rule{{background:{DHAIR}}}
.furn{{left:0;top:0;width:{W}px;height:{H}px}}
.furn .hl{{font-weight:500;letter-spacing:.3em;color:{INK}}} #dark .furn .hl{{color:{BONE}}}
.secs .sec{{position:absolute;left:0;top:0;opacity:0}}
/* beat 1-2 */
.row .idx{{position:absolute;left:0;top:0;line-height:{L1['rh']}px;padding-top:{round(L1['fs'] * .09)}px}}
.row .name{{position:absolute;top:0;height:{L1['rh']}px;line-height:{L1['rh']}px;font-family:"Cormorant Garamond",serif;font-weight:500;font-size:{L1['fs']}px;white-space:nowrap}}
.row .tx{{position:relative}}
.row .strike{{position:absolute;left:-{round(L1['fs'] * .22)}px;right:-{round(L1['fs'] * .22)}px;top:{round(L1['rh'] * .5 + L1['fs'] * .085)}px;height:2px;background:{INK};transform-origin:0 50%}}
.row,.lr{{opacity:0}}
#vbig{{transform-origin:0 50%;opacity:0;color:{INK}}}
#vline{{height:2px;background:{RED};transform-origin:0 50%;opacity:0}}
/* beat 3 */
#hplate{{overflow:hidden;background:{NAVY}}} #himg{{left:0;top:0;width:100%;height:100%;object-fit:cover}}
#hborder{{border:1px solid rgba(17,18,20,.5);opacity:0}} .ctick{{background:{INK};opacity:.55}} #hticks,.hlab{{opacity:0}}
/* beat 4 */
.plc{{overflow:hidden;background:{NAVY}}} .plc img{{left:0;top:0;width:100%;height:100%;object-fit:cover}}
.plr,.plab,.pname{{opacity:0}} .pname{{line-height:1;color:{INK}}}
/* inspection */
.tblock,.rblock,.inst{{left:0;top:0;width:{W}px;height:{H}px}}
.ttl{{line-height:1;color:{BONE}}} #s8 .ttl{{color:{INK}}}
.rk{{}} .rv{{color:{BONE} !important}}
#gate{{overflow:hidden}} #strip{{left:0;top:0;height:100%;width:{NFR * (I5['fw'] + I5['gap'])}px}}
.f5 img{{left:0;top:0;display:block}} .f5{{height:100%}} .f5n{{left:0;top:{I5['fh'] + 16}px}}
.rulerT{{height:9px;background-image:linear-gradient(90deg,{DHAIR} 0 1px,transparent 1px);background-repeat:repeat-x}}
.rulerB{{height:9px;background-image:linear-gradient(90deg,{DHAIR} 0 1px,transparent 1px);background-repeat:repeat-x}}
.redline{{width:2px;background:{RED};transform-origin:50% 0}}
.caltick{{width:20px;height:1px;background:{BONE};opacity:0}}
.cutlab{{color:{BONE} !important;opacity:0}}
#p6{{overflow:hidden;background:#000}} #v6{{left:0;top:0;width:100%;height:100%;object-fit:cover;object-position:50% {'30%' if V else '50%'}}}
#capsh{{left:0;right:0;bottom:0;height:46%;width:100%;background:linear-gradient(180deg,rgba(8,12,20,0),rgba(8,12,20,.62))}}
.cap6{{left:0;width:100%;text-align:center;font-family:"Cormorant Garamond",serif;font-weight:600;color:#fff;line-height:1.1;white-space:nowrap;text-shadow:0 1px 10px rgba(0,0,0,.45)}}
.cap6 span{{opacity:0}}
.pborder{{border:1px solid {DHAIR}}}
.w6{{color:{BONE};line-height:1.2;opacity:0}}
#ph6{{width:1px;background:{BONE};opacity:0}}
.wl{{}}
.shot{{overflow:hidden}} .shot img{{left:0;top:0;width:100%;height:100%;object-fit:cover}}
.mk{{width:22px;height:22px;border:1.5px solid {BONE};border-radius:50%;opacity:0;box-shadow:0 0 0 1px rgba(0,0,0,.35)}}
.sw{{outline:1px solid rgba(245,242,236,.34);outline-offset:-1px;opacity:0}} .swl{{opacity:0}}
#scope img{{left:0;top:0;width:100%;height:100%;opacity:0}} #scope svg{{left:0;top:0}}
/* beat 8 */
#s8,#ck{{left:0;top:0;width:{W}px;height:{H}px}}
.cbox{{border:1px solid {LAB}}} .cbox svg{{left:-1px;top:-1px}}
.ckk{{color:{INK}}} .ckv{{opacity:0}}
#seal{{opacity:0}} #seal svg{{left:0;top:0;overflow:visible}} .sealt{{font-family:"IBM Plex Mono",monospace;font-weight:500}}
/* beat 9-11 */
#sent{{left:0;top:0;width:100%;text-align:center;color:{INK};letter-spacing:-.005em}} #sent span{{opacity:0}}
#s9{{transform-origin:50% 50%}}
#s10{{left:0;top:0;width:{W}px;height:{H}px}} #marks{{left:0;top:0;width:{W}px;height:{H}px;opacity:0}}
.crop{{background:{INK};opacity:.55}}
#lock{{opacity:0}} #lmark{{position:relative !important}} #lmark svg{{left:0;top:0}} #lword{{position:relative !important;text-align:center;letter-spacing:.42em;padding-left:.42em;font-weight:600}}
#addr1{{text-align:center;line-height:1.2;opacity:0;letter-spacing:.005em}} #addr2{{text-align:center;opacity:0;text-transform:none;letter-spacing:.06em;color:{LAB}}}
#s3,#s4,#s1{{left:0;top:0;width:{W}px;height:{H}px}}
#s8,#s9{{opacity:0}} #t6,#t7,#r6,#r7,#i6,#i7{{opacity:0}}
</style></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{D}" data-width="{W}" data-height="{H}" data-fps="30">
 <div id="bone">
  {furniture('A', False)}
  {s1}
  {s3}
  {s4}
  {s8}
  {s9}
  {s10}
 </div>
 <div id="dark">
  {furniture('B', True)}
  {title(1, 'The cut', 5)}{title(2, 'The caption', 6)}{title(3, 'The colour', 7)}
  {r5}{r6}{r7}
  {i5}{i6}{i7}
 </div>
</div>
<script>window.CFG={json.dumps(CFG, separators=(',', ':'))};</script>
<script src="src/film.js"></script>
</body></html>'''
open(os.path.join(R, 'index.html'), 'w').write(html)
print(f'index.html {FMT} {W}x{H} D={D}')
