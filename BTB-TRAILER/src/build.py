#!/usr/bin/env python3
"""Generate index.html (the HyperFrames composition) for one format. usage: python3 src/build.py 16x9|9x16"""
import json, os, sys, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
FMT = sys.argv[1] if len(sys.argv) > 1 else '16x9'; V = FMT == '9x16'; W, H = (1080, 1920) if V else (1920, 1080)
C = json.load(open(os.path.join(R, 'production/cues.json'))); K = C['clips']; D = C['D']; G = json.load(open(os.path.join(R, 'production/music_grid.json')))
TS, TE = C['sting'], C['endcard']; bars = G['bars']; esc = html.escape
EV = []                                   # verified on-screen events for the SFX pack (written to production/events-<fmt>.json)
def ev(t, ty, why): EV.append((round(t, 3), ty, why))
trk = [10]
def video(name, t, d, cls='', file=None):
    trk[0] += 1; f = file or (f'{name}-{FMT}.mp4' if K.get(name, {}).get('src') == 'ep' or name[0] == 'b' and name[1:].isdigit() else f'{name}.mp4')
    return f'<video id="v-{name}" class="clip {cls}" data-start="{t:.4f}" data-duration="{d:.4f}" data-media-start="0" data-track-index="{trk[0]}" src="assets/media/{f}" muted playsinline preload="auto"></video>'
def show(t0, t1, fx='', ex=''): return f'data-show="{t0:.3f},{t1:.3f}"' + (f' data-fx="{fx}"' if fx else '') + (f' data-ex="{ex}"' if ex else '')
def pill(num, label, style='', attrs='', cls=''):
    return f'<div class="pill {cls}" style="{style}" {attrs}><i>{num}</i><b></b><span>{esc(label)}</span></div>'
# ---------- captions
def caps(name, style, t_end=None):
    c = K[name]; out = []; ph = {}
    for w in c['cap']: ph.setdefault(w['p'], []).append(w)
    keys = sorted(ph)
    for i, p in enumerate(keys):
        ws = ph[p]; t0 = max(c['t'], ws[0]['t'] - 0.05); t1 = (ph[keys[i + 1]][0]['t'] - 0.05) if i + 1 < len(keys) else (t_end or min(c['end'] + 0.3, c['pic_t'] + c['pic_d']))
        nx = [K[m]['t'] for m in C['order'] if K[m]['t'] > c['t']]
        if nx and not t_end: t1 = min(t1, nx[0] - 0.04)
        sp = []; j = 0
        while j < len(ws):
            w = ws[j]
            if w['h']:
                k = j
                while k + 1 < len(ws) and ws[k + 1]['h'] and not ws[k]['w'].endswith(('.', ',', '?')): k += 1
                sp.append(f'<span class="w hl" data-t="{w["t"]:.3f}">{esc(" ".join(x["w"] for x in ws[j:k + 1]))}</span>'); j = k + 1
            else: sp.append(f'<span class="w" data-t="{w["t"]:.3f}">{esc(w["w"])}</span>'); j += 1
        out.append(f'<div class="cap {style}" {show(t0, t1)}><p>{" ".join(sp)}</p></div>')
    return '\n'.join(out)
# ---------- scenes
S = []
# 1. cold open
co = ''.join(f'<div class="vw kb" data-kb="{K[n]["pic_t"]:.3f},{K[n]["pic_d"]:.3f},1.0,1.05">{video(n, K[n]["pic_t"], K[n]["pic_d"] if n != "job" else K["study"]["t"] - K["job"]["t"])}</div>' for n in ('risk', 'lose', 'job'))
S.append(f'<div class="sc" id="s-cold" {show(0, K["study"]["t"])}>{co}<div class="shade wall"></div>{caps("risk", "big")}{caps("lose", "big")}{caps("job", "big", K["job"]["end"] + 0.35)}</div>')
# 2+3. problem + idea (Jana card on cream)
t2 = K['study']['t']; card = (40, 170, 1000, 854) if V else (104, 150, 902, 770)
numbered = [('01', 'First customer?'), ('02', 'Investors?'), ('03', 'Keep going?')]
npos = [(84, 1272 + i * 90) for i in range(3)] if V else [(1084, 462 + i * 100) for i in range(3)]
nt = [bars[2] - 0.02, (bars[2] + bars[3]) / 2 - 0.02, bars[3] - 0.02]
pile_t = K['ask']['cap'][2]['t'] - 0.1                    # "so many questions"
out_t = [w for w in K['ask']['cap'] if w['w'] == 'why'][0]['t'] - 0.15
num_html = ''
for i, ((nn, lab), (x, y)) in enumerate(zip(numbered, npos)):
    num_html += pill(nn, lab, f'left:{x}px;top:{y}px', show(nt[i], TS + 0.1, 'pop') + f' data-fly="{out_t + 0.05 * i:.3f},{-1 if V else 1}"', 'num'); ev(nt[i], 'popup', f'numbered pill {nn} "{lab}" pops in beside Jana')
if V: QP = [(-136, 1280, 2), (60, 36, -3), (-136, 104, 2), (70, 246, 2), (-136, 318, -2), (56, 390, -2), (-136, 462, 3), (50, 952, 2), (-136, 1012, -2), (60, 534, -4), (-136, 1372, 2), (-136, 1462, -2)]
else: QP = [(60, 44, -3), (600, 26, 2), (-70, 60, -2), (40, 940, 2), (-70, 950, -3), (430, 104, -2), (470, 1000, -2), (-40, 780, 3), (-50, 866, -2), (620, 898, 3), (24, 470, -5), (30, 250, 4)]
q_html = ''
for i, ((q, _), (x, y, r)) in enumerate(zip(QUESTIONS, QP)):
    pos = f'left:{x}px' if x >= 0 else f'right:{-x}px'
    q_html += f'<div class="pill q" style="{pos};top:{y}px;--r:{r}deg" {show(pile_t + i * 0.085, TS + 0.1, "pop")} data-fly="{out_t + 0.03 * i:.3f},{1 if (x < 0 or x + 200 > W / 2) else -1}"><span>{esc(q)}</span></div>'
ev(pile_t, 'multi_popup', 'twelve question pills burst across the frame on "so many questions"')
cx, cy, cw, chh = card
S.append(f'''<div class="sc cream" id="s-jana" {show(t2, TS + 0.12)}>
 <div class="frame" id="jcard" style="left:{cx}px;top:{cy}px;width:{cw}px;height:{chh}px"><div class="fin">{video("study", t2, K["ask"]["t"] - t2)}{video("ask", K["ask"]["t"], K["ask"]["pic_d"])}</div></div>
 <div class="lt cream" style="left:{cx + 34}px;top:{cy + chh - 118}px" {show(t2 + 0.35, K["ask"]["t"] - 0.1, "rise")}><h4>JANA KAMEL</h4><h5>Host · Behind the Business</h5></div>
 {caps("study", "oncream", K["ask"]["t"] - 0.05)}{caps("ask", "oncream", TS + 0.05)}
 {num_html}{q_html}</div>''')
ev(t2 + 0.02, 'type_switch', 'cut from the full-screen interview to the framed card layout on cream')
# 4. title sting
def logo(idp, size):
    r = size / 2
    return f'''<div class="logo" id="{idp}" style="width:{size}px;height:{size}px"><svg viewBox="0 0 1000 1000" width="{size}" height="{size}"><circle class="ring2" cx="500" cy="500" r="493" fill="none" stroke="#53060A" stroke-width="1.6" opacity=".55"/><circle class="ring" cx="500" cy="500" r="481" fill="none" stroke="#53060A" stroke-width="7.5" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-90 500 500)"/></svg><div class="wmw"><img class="wm" src="assets/media/wordmark.png"></div></div>'''
ls = 760 if not V else 820
S.append(f'<div class="sc cream" id="s-sting" {show(TS - 0.02, K["laugh"]["t"] + 0.1)}><div class="ctr">{logo("lg1", ls)}</div></div>')
ev(TS - 0.22, 'camera_transition', 'oxblood whip-wipe from Jana to the title')
# 5. proof
pr = ''; lt = (80, 1230) if V else (1262, 600)
for n in ('laugh', 'biz', 'boot', 'inv', 'heart', 'gave', 'start'):
    c = K[n]; kb = '1.0,1.04'
    if n == 'heart': kb = '1.0,1.06'
    if n == 'gave': kb = '1.06,1.16'
    d = c['pic_d'] if n != 'start' else K['notjust']['t'] - c['t']
    cover = '' if (V or n != 'boot') else f'<div class="cover" {show(c["t"], c["t"] + d)}><h2>Bootstrap</h2><p>as much as possible,<br>as long as possible.</p></div>'
    pr += f'<div class="vw kb" data-kb="{c["t"]:.3f},{d:.3f},{kb}">{video(n, c["t"], d)}{cover}</div>'
pr += '<div class="shade low"></div>'
pr += f'<div class="lt dark" style="left:{lt[0]}px;top:{lt[1]}px" {show(K["laugh"]["t"] + 0.3, K["laugh"]["t"] + K["laugh"]["pic_d"] - 0.02, "rise")}><h3>{esc(GUEST[0])}</h3><h5>{esc(GUEST[1].upper())}</h5></div>'
ev(K['laugh']['t'] + 0.3, 'popup', 'guest name lower third rises in')
cp = (70, 170) if V else (90, 84)
for n, (num, lab) in CHAPTER.items():
    t0 = K[n]['t'] + 0.12; t1 = K['gave']['end'] + 0.25 if n == 'heart' else K[n]['t'] + K[n]['pic_d'] - 0.02
    if n == 'start': t1 = K['notjust']['t'] - 0.02
    pr += pill(num, lab, f'left:{cp[0]}px;top:{cp[1]}px', show(t0, t1, 'pop'), 'chap'); ev(t0, 'popup', f'chapter pill {num} "{lab}" pops in')
    pr += caps(n, 'onvid')
pr += caps('gave', 'onvid')
gv = [w for w in K['gave']['cap'] if w['w'] == 'never'][0]['t']
S.append(f'<div class="sc" id="s-proof" {show(K["laugh"]["t"] - 0.02, K["notjust"]["t"] + 0.02)}>{pr}</div>')
ev(K['laugh']['t'] - 0.2, 'camera_transition', 'oxblood whip-wipe from the title into the interview')
# 6. promise: Jana's voice over interview cutaways, each word lands as a pill
cn = K['notjust']; ph = {}
for w in cn['cap']: ph.setdefault(w['p'], []).append(w)
pt = [ph[p][0]['t'] for p in sorted(ph)]; cuts = [cn['t']] + [t - 0.06 for t in pt[1:]] + [K['student']['t']]
print('cutaway lengths', [round(cuts[i + 1] - cuts[i], 2) for i in range(6)])
br = ''.join(f'<div class="vw kb" data-kb="{cuts[i]:.3f},{cuts[i + 1] - cuts[i]:.3f},1.03,1.09">{video(BROLL[i][0], cuts[i], min(2.75, cuts[i + 1] - cuts[i] + 0.04))}</div>' for i in range(6))
words = ['First steps', 'Failures', 'Rejections', 'Money']; base = (300, 560) if V else (0, 250); stepy = 150 if V else 132
pw = ''
for i, wd in enumerate(words):
    t0 = pt[i + 1] + (0.08 if i == 0 else 0.0); y = base[1] + i * stepy
    pw += f'<div class="pill word" style="top:{y}px;--r:{(-2, 1.5, -1.5, 2)[i]}deg" {show(t0, K["student"]["t"], "slam")}><span>{esc(wd)}</span></div>'; ev(t0, 'popup', f'word pill "{wd}" lands')
strike = [w for w in cn['cap'] if w['w'] == 'no.'][0]['t']
pw += f'<div class="succ" {show(cn["t"] + 0.25, pt[1] - 0.04, "rise")}><span>Success stories<u data-strike="{strike - 0.05:.3f}"></u></span></div>'
S.append(f'<div class="sc" id="s-prom" {show(cn["t"], K["student"]["t"] + 0.02)}>{br}<div class="shade ox"></div>{pw}{caps("notjust", "onvid")}</div>')
# 7. from a student, for students
cs = K['student']; scard = (40, 170, 1000, 854) if V else (104, 150, 902, 770)
S.append(f'''<div class="sc cream" id="s-stud" {show(cs["t"], TE + 0.02)}>
 <div class="frame" style="left:{scard[0]}px;top:{scard[1]}px;width:{scard[2]}px;height:{scard[3]}px"><div class="fin">{video("student", cs["t"], TE - cs["t"])}</div></div>
 <div class="motto"><div {show(cs["cap"][0]["t"] - 0.03, TE + 0.02, "rise")}>From a student,</div><div class="it" {show(cs["cap"][3]["t"] - 0.05, TE + 0.02, "rise")}>for students.</div></div></div>''')
ev(cs['t'] + 0.02, 'type_switch', 'cut from the interview cutaways back to the framed card on cream')
# 8. end card
le = 600 if not V else 700; bt = TE + 1.75; ck = TE + 2.75
S.append(f'''<div class="sc cream" id="s-end" {show(TE, D + 1)}>
 <div class="endl">{logo("lg2", le)}</div>
 <div class="endr"><div class="nfs" {show(TE + 1.15, D + 1, "rise")}>New founder stories.</div>
  <div class="sub" id="subb" {show(bt, D + 1, "pop")}><span id="subt">Subscribe</span></div></div>
 <svg id="cursor" viewBox="0 0 24 24" width="{54 if not V else 64}" {show(bt + 0.3, D + 1)}><path d="M5 2l14 11h-8l-4 8z" fill="#FAF2E7" stroke="#2a0306" stroke-width="1.6" stroke-linejoin="round"/></svg>
 {caps("welcome", "oncream endcap", D + 1).replace(' hl"', '"').replace('</p></div>\n<div class="cap oncream endcap"', '</p></div>\n<div class="cap oncream endcap second"')}</div>''')
ev(bt, 'popup', 'Subscribe button pops in'); ev(ck, 'click', 'cursor presses the Subscribe button')
CFG = dict(V=V, W=W, H=H, D=D, TS=TS, TE=TE, L=K['laugh']['t'], ck=ck, gv=gv)
json.dump({'duration_ms': int(round(D * 1000)), 'fps': 30, 'events': [dict(t=t, type=ty, why=why) for t, ty, why in sorted(EV)]}, open(os.path.join(R, f'production/events-{FMT}.json'), 'w'), indent=1)
# ---------- css
if V:
    css_fmt = '''
.cap.big{left:60px;width:900px;top:1040px;text-align:center} .cap.big p{font-size:118px}
.cap.onvid{left:70px;width:880px;top:1250px} .cap.onvid p{font-size:58px}
.cap.oncream{left:70px;width:880px;top:1078px} .cap.oncream p{font-size:62px;line-height:1.26}
.pill.num,.pill.chap{font-size:40px} .pill.q{font-size:29px} .pill.word{font-size:92px;left:0;width:1020px}
.succ{left:70px;width:880px;top:560px;font-size:104px}
.motto{left:70px;width:880px;top:1100px;font-size:104px;text-align:center}
.endl{left:190px;top:270px} .endr{left:90px;width:900px;top:1130px;align-items:center;text-align:center} .nfs{font-size:76px} .sub{font-size:48px;padding:26px 64px}
#cursor{left:800px;top:1500px} .cap.endcap{top:1000px} .cap.endcap p{font-size:44px}
.lt h3{font-size:74px} .lt h5{font-size:25px} .lt.cream h4{font-size:36px} .shade.wall{background:linear-gradient(180deg,rgba(20,4,6,0) 45%,rgba(20,4,6,.55) 68%,rgba(20,4,6,.5) 100%)}
'''
else:
    css_fmt = '''
.cap.big{left:800px;width:1030px;top:215px;text-align:left} .cap.big p{font-size:128px}
.cap.onvid{left:260px;width:1400px;top:820px} .cap.onvid p{font-size:60px}
.cap.oncream{left:1084px;width:780px;top:176px;text-align:left} .cap.oncream p{font-size:70px;line-height:1.26}
.pill.num,.pill.chap{font-size:42px} .pill.q{font-size:30px} .pill.word{font-size:92px;left:0;width:1920px}
.succ{left:0;width:1920px;top:330px;font-size:120px}
.motto{left:1080px;width:800px;top:360px;font-size:104px;text-align:left}
.endl{left:190px;top:240px} .endr{left:920px;width:860px;top:400px;align-items:flex-start;text-align:left} .nfs{font-size:84px} .sub{font-size:46px;padding:24px 62px}
#cursor{left:1560px;top:900px} .cap.endcap{left:924px;width:860px;top:262px;text-align:left} .cap.endcap p{font-size:40px}
.lt h3{font-size:78px} .lt h5{font-size:24px} .lt.cream h4{font-size:34px} .shade.wall{background:linear-gradient(90deg,rgba(20,4,6,0) 36%,rgba(20,4,6,.42) 62%,rgba(20,4,6,.5) 100%)}
'''
CSS = '''
@font-face{font-family:"Playfair Display";src:url("assets/fonts/PlayfairDisplay.ttf");font-weight:400 900;font-style:normal}
@font-face{font-family:"Playfair Display";src:url("assets/fonts/PlayfairDisplay-Italic.ttf");font-weight:400 900;font-style:italic}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-Regular.ttf");font-weight:400}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-Medium.ttf");font-weight:500}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-SemiBold.ttf");font-weight:600}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-Bold.ttf");font-weight:700}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#FAF2E7;overflow:hidden}
#root{position:relative;width:100%;height:100%;overflow:hidden;background:#FAF2E7;font-family:"Poppins",sans-serif;color:#53060A}
.sc{position:absolute;inset:0;overflow:hidden;visibility:hidden;background:#1a0507}
.sc.cream{background:#FAF2E7 url(assets/media/paper.jpg) center/cover}
[data-show]{visibility:hidden}
.vw{position:absolute;inset:0;transform-origin:42% 38%} video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.shade{position:absolute;inset:0;pointer-events:none}
.shade.low{background:linear-gradient(180deg,rgba(20,4,6,.34) 0%,rgba(20,4,6,0) 22%,rgba(20,4,6,0) 55%,rgba(20,4,6,.62) 100%)}
.shade.ox{background:linear-gradient(180deg,rgba(60,6,10,.52),rgba(40,4,8,.66))}
.cover{position:absolute;left:1236px;top:276px;width:760px;height:510px;background:#FAF2E7 url(assets/media/paper.jpg) center/cover;border-radius:34px 0 0 34px;box-shadow:0 26px 60px rgba(20,4,6,.45);padding:92px 0 0 70px;color:#53060A}
.cover h2{font-family:"Playfair Display",serif;font-style:italic;font-weight:600;font-size:112px;line-height:1}.cover p{font-weight:500;font-size:40px;line-height:1.32;margin-top:34px}
.frame{position:absolute;border-radius:30px;box-shadow:0 30px 70px rgba(83,6,10,.28),0 4px 14px rgba(83,6,10,.2)}
.frame:before{content:"";position:absolute;inset:-16px;border:2px solid rgba(83,6,10,.55);border-radius:42px}
.fin{position:absolute;inset:0;border-radius:30px;overflow:hidden;background:#3a2a22}
.cap{position:absolute;text-align:center} .cap p{font-weight:600;line-height:1.22;letter-spacing:-.005em}
.cap .w{display:inline-block;opacity:0;white-space:nowrap}
.cap.onvid p{color:#fff;text-shadow:0 3px 14px rgba(20,4,6,.85),0 1px 2px rgba(20,4,6,.9)}
.cap.onvid .hl,.cap.oncream .hl{background:#5E0A10;color:#FAF2E7;border-radius:16px;padding:.02em .3em .04em;margin:0 -.04em;font-weight:700;text-shadow:none;box-shadow:0 6px 18px rgba(20,4,6,.35)}
.cap.oncream p{color:#53060A;font-weight:600}
.cap.big p{font-family:"Playfair Display",serif;font-weight:700;color:#FAF2E7;line-height:1.08;letter-spacing:-.012em;text-shadow:0 6px 30px rgba(20,4,6,.6),0 2px 4px rgba(20,4,6,.55)}
.cap.big .hl{font-style:italic;background:#5E0A10;border-radius:.2em;padding:0 .2em .06em;margin:.04em 0;box-shadow:0 10px 30px rgba(20,4,6,.45)}
.pill{position:absolute;display:flex;align-items:center;gap:.42em;white-space:nowrap;background:#5E0A10;color:#FAF2E7;border-radius:.42em;padding:.3em .62em .3em .5em;font-weight:600;line-height:1.1;box-shadow:0 10px 26px rgba(40,4,8,.3),inset 0 1px 0 rgba(255,255,255,.12);rotate:var(--r,0deg)}
.pill i{font-family:"Playfair Display",serif;font-style:italic;font-weight:500;opacity:.92} .pill b{width:1.5px;height:1em;background:rgba(250,242,231,.55)}
.pill.q{background:#FAF2E7;color:#53060A;border:2px solid #53060A;font-weight:500;border-radius:999px;padding:.42em .85em;box-shadow:0 10px 24px rgba(83,6,10,.18)}
.pill.q:nth-of-type(3n){background:#5E0A10;color:#FAF2E7}
.pill.word{position:absolute;justify-content:center;background:none;box-shadow:none;padding:0}
.pill.word span{font-family:"Playfair Display",serif;font-style:italic;font-weight:600;background:#5E0A10;border-radius:999px;padding:.08em .5em .16em;box-shadow:0 14px 40px rgba(20,4,6,.5)}
.succ{position:absolute;text-align:center;font-family:"Playfair Display",serif;font-weight:700;color:#FAF2E7;text-shadow:0 6px 30px rgba(20,4,6,.6)} .succ span{position:relative;display:inline-block}
.succ u{position:absolute;left:-3%;top:56%;height:.07em;width:106%;transform-origin:0 50%;background:#FAF2E7;border-radius:9px;box-shadow:0 2px 10px rgba(20,4,6,.5)}
.lt{position:absolute} .lt h3{font-family:"Playfair Display",serif;font-style:italic;font-weight:500;color:#FAF2E7;line-height:1.05;text-shadow:0 4px 20px rgba(20,4,6,.7)}
.lt h5{font-weight:500;letter-spacing:.16em;white-space:nowrap;color:#FAF2E7;margin-top:.7em;text-shadow:0 2px 10px rgba(20,4,6,.8)} .lt.dark{border-left:3px solid #c9404a;padding-left:26px}
.lt.cream{background:#5E0A10;color:#FAF2E7;padding:14px 26px 14px 22px;border-radius:6px;box-shadow:0 10px 26px rgba(40,4,8,.3)} .lt.cream h4{font-weight:700;letter-spacing:.12em;line-height:1.1} .lt.cream h5{letter-spacing:.04em;margin-top:.25em;font-weight:400;text-shadow:none;font-size:22px}
.ctr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.logo{position:relative} .logo svg{position:absolute;inset:0} .wmw{position:absolute;left:7.4%;top:30.2%;width:86%;overflow:hidden} .wm{display:block;width:100%}
.endl{position:absolute} .endr{position:absolute;display:flex;flex-direction:column;gap:44px}
.nfs{font-family:"Playfair Display",serif;font-weight:600;line-height:1.08;letter-spacing:-.01em} .motto{position:absolute;font-family:"Playfair Display",serif;font-weight:700;line-height:1.1;letter-spacing:-.012em} .motto .it{font-style:italic;font-weight:500}
.sub{background:#5E0A10;color:#FAF2E7;border-radius:999px;font-weight:600;letter-spacing:.01em;box-shadow:0 14px 34px rgba(83,6,10,.32),inset 0 1px 0 rgba(255,255,255,.14)}
#cursor{position:absolute;filter:drop-shadow(0 4px 8px rgba(20,4,6,.4))}
#whip{position:absolute;top:-10%;left:0;width:140%;height:120%;background:#53060A url(assets/media/oxblood.jpg) center/cover;visibility:hidden;box-shadow:0 0 80px rgba(20,4,6,.5)}
#grain{position:absolute;inset:0;background:url(assets/media/grain.png);opacity:.075;mix-blend-mode:overlay;pointer-events:none}
#leak{position:absolute;inset:-20%;background:radial-gradient(closest-side at 78% 22%,rgba(255,170,90,.2),rgba(255,170,90,0) 70%);mix-blend-mode:screen;pointer-events:none}
''' + css_fmt
JS = r'''
(function(){
var C=__CFG__, tl=gsap.timeline({paused:true}), $=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
$('[data-show]').forEach(function(el){
  var p=el.getAttribute('data-show').split(','), t0=+p[0], t1=+p[1], fx=el.getAttribute('data-fx');
  tl.set(el,{visibility:'visible'},t0); if(t1<C.D) tl.set(el,{visibility:'hidden'},t1);
  if(fx==='pop') tl.fromTo(el,{scale:.5,opacity:0},{scale:1,opacity:1,duration:.34,ease:'back.out(2.2)'},t0);
  if(fx==='slam') tl.fromTo(el,{scale:1.5,opacity:0},{scale:1,opacity:1,duration:.22,ease:'power4.out'},t0);
  if(fx==='rise') tl.fromTo(el,{y:36,opacity:0},{y:0,opacity:1,duration:.42,ease:'power3.out'},t0);
  var fly=el.getAttribute('data-fly'); if(fly){ var f=fly.split(','); tl.to(el,{x:(+f[1])*C.W*1.1,y:-60,rotation:(+f[1])*14,opacity:0,duration:.42,ease:'power3.in'},+f[0]); }
});
$('.cap .w').forEach(function(w){ var t=+w.getAttribute('data-t'), big=w.closest('.big');
  if(big) tl.fromTo(w,{opacity:0,scale:1.28,y:10},{opacity:1,scale:1,y:0,duration:.16,ease:'power4.out'},t-0.03);
  else tl.fromTo(w,{opacity:0,y:14},{opacity:1,y:0,duration:.16,ease:'power2.out'},t-0.04); });
$('.kb').forEach(function(el){ var p=el.getAttribute('data-kb').split(','); tl.fromTo(el,{scale:+p[2]},{scale:+p[3],duration:+p[1],ease:'none'},+p[0]); });
$('[data-strike]').forEach(function(u){ tl.fromTo(u,{scaleX:0},{scaleX:1,duration:.22,ease:'power3.out'},+u.getAttribute('data-strike')); });
// card entrances
tl.fromTo('#jcard',{scale:1.07,rotation:-1.2},{scale:1,rotation:0,duration:.6,ease:'power3.out'},C.S2);
tl.to('#jcard',{scale:1.03,duration:1.6,ease:'power2.inOut'},C.TS-1.9);
// whip wipes (cover the frame exactly on the cut)
function whip(t,dir){ var w=document.getElementById('whip'); tl.set(w,{visibility:'visible'},t-0.24);
  tl.fromTo(w,{x:-dir*C.W*1.45,skewX:-dir*12},{x:-dir*C.W*0.2,skewX:0,duration:.24,ease:'power2.in'},t-0.24);
  tl.to(w,{x:dir*C.W*1.2,skewX:dir*12,duration:.26,ease:'power2.out'},t); tl.set(w,{visibility:'hidden'},t+0.27); }
whip(C.TS,1); whip(C.L,-1);
// logos
function logo(id,t,dur){ tl.fromTo('#'+id+' .ring',{strokeDashoffset:1},{strokeDashoffset:0,duration:dur,ease:'power2.inOut'},t);
  tl.fromTo('#'+id+' .ring2',{opacity:0},{opacity:.55,duration:.5},t+dur*0.6);
  tl.fromTo('#'+id+' .wm',{yPercent:38,opacity:0},{yPercent:0,opacity:1,duration:.55,ease:'power3.out'},t+0.12);
  tl.fromTo('#'+id,{scale:.9},{scale:1,duration:dur+0.5,ease:'power3.out'},t); }
logo('lg1',C.TS+0.03,0.8); tl.to('#lg1',{scale:1.035,duration:1.4,ease:'none'},C.TS+1.3-0.37);
logo('lg2',C.TE+0.03,0.9); tl.to('#lg2',{scale:1.035,duration:C.D-C.TE-1.45,ease:'none'},C.TE+1.45);
// subscribe click
var cur='#cursor', bx=C.V?-250:-330, by=C.V?-250:-260;
tl.fromTo(cur,{x:120,y:160,opacity:0},{x:bx,y:by,opacity:1,duration:.62,ease:'power2.inOut'},C.ck-0.66);
tl.to(cur,{scale:.82,duration:.07},C.ck).to(cur,{scale:1,duration:.12},C.ck+0.09);
tl.to('#subb',{scale:.93,duration:.07},C.ck).to('#subb',{scale:1.04,backgroundColor:'#FAF2E7',color:'#53060A',boxShadow:'0 0 0 3px #53060A, 0 14px 34px rgba(83,6,10,.25)',duration:.16,ease:'back.out(3)'},C.ck+0.08).to('#subb',{scale:1,duration:.2},C.ck+0.26);
tl.call(function(){},null,C.ck+0.09); tl.set('#subt',{textContent:'Subscribed ✓'},C.ck+0.09); tl.set('#subt',{textContent:'Subscribe'},0);
tl.to('#leak',{xPercent:-8,yPercent:6,duration:C.D,ease:'none'},0);
tl.to({}, {duration:.01}, C.D-0.01);
window.__timelines["main"]=tl;
})();
'''
CFG['S2'] = K['study']['t']
html_out = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Behind the Business: channel trailer ({FMT})</title>
<script src="vendor/gsap.min.js"></script>
<style>{CSS}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{D:.4f}" data-width="{W}" data-height="{H}" data-fps="30">
{chr(10).join(S)}
<div id="leak"></div><div id="whip"></div><div id="grain"></div>
<audio id="mix" class="clip" data-start="0" data-duration="{D:.4f}" data-track-index="1" src="assets/media/mix.wav"></audio>
</div>
<script>{JS.replace("__CFG__", json.dumps(CFG))}</script>
</body></html>'''
open(os.path.join(R, 'index.html'), 'w').write(html_out); print('built', FMT, f'{D:.2f}s', len(EV), 'sfx events')
