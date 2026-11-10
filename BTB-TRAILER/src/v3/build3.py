#!/usr/bin/env python3
"""v2 "THE CLASS THEY NEVER TAUGHT": generate index.html (HyperFrames composition) for one format. usage: build2.py 16x9|9x16"""
import json, os, sys, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
FMT = sys.argv[1] if len(sys.argv) > 1 else '16x9'; V = FMT == '9x16'; W, H = (1080, 1920) if V else (1920, 1080)
C = json.load(open(os.path.join(PROD, 'cues.json'))); K = C['clips']; D = C['D']; esc = html.escape
CT = json.load(open(os.path.join(PROD, 'captimes.json'))) if os.path.exists(os.path.join(PROD, 'captimes.json')) else {}
fr_up = lambda t: __import__('math').ceil(t * FPS - 1e-6) / FPS
EV = []
def ev(t, ty, why): EV.append((round(t, 3), ty, why))
trk = [10]
def video(vid, file, t, d, cls='', off=0.0):
    trk[0] += 1
    return f'<video id="v-{vid}" class="clip {cls}" data-start="{t:.4f}" data-duration="{d:.4f}" data-media-start="{off:.3f}" data-track-index="{trk[0]}" src="assets/m2/{file}" muted playsinline preload="auto"></video>'
def sv(n, t=None, d=None):                      # studio clip (format-specific file)
    c = K[n]; return video(n, f'{n}-{FMT}.mp4', c['pic_t'] if t is None else t, c['pic_d'] if d is None else d)
def show(t0, t1, fx='', extra=''): return f'data-show="{t0 - 0.0006:.4f},{t1 - 0.0006:.4f}"'      # all times are frame-snapped; 0.6 ms early so a 3-decimal rounding can never land after the frame + (f' data-fx="{fx}"' if fx else '') + (' ' + extra if extra else '')
def slot(name, t, d, fallback, cls=''):
    """generated-footage slot: a clip if edit2.SLOTS[name] is set (prepared by prep2.py), else the designed fallback"""
    f = f'slot-{name}-{FMT}.mp4'
    if SLOTS.get(name) and os.path.exists(os.path.join(M2, f)): return f'<div class="slot {cls}">{video(f"slot-{name}-{int(t * 100)}", f, t, d)}</div>'
    return f'<div class="slot fb {cls}">{fallback}</div>'
# ---------- captions: every word appears at (never before) the moment it is heard
def caps(name, style, t_end):
    c = K[name]; toks = []; hl = False
    for pi, phrase in enumerate(TEXT[name].split('/')):
        for tok in phrase.split():
            st = tok.startswith('*'); hl = hl or st; en = tok.endswith('*'); toks.append(dict(w=tok.strip('*'), p=pi, h=hl)); hl = hl and not en
    times = CT.get(name) or [c['t'] + (i + 0.5) * c['d'] / len(toks) for i in range(len(toks))]
    for tk, t in zip(toks, times): tk['t'] = fr_up(max(t, c['t']) + 1 / FPS)        # heard time, rounded up to a frame, plus one frame of safety: never early
    c['cap'] = toks; ph = {}
    for w in toks: ph.setdefault(w['p'], []).append(w)
    keys = sorted(ph); out = []
    for i, p in enumerate(keys):
        ws = ph[p]; t0 = ws[0]['t']; t1 = ph[keys[i + 1]][0]['t'] if i + 1 < len(keys) else t_end
        sp = []; j = 0
        while j < len(ws):
            w = ws[j]
            if w['h']:
                k = j
                while k + 1 < len(ws) and ws[k + 1]['h'] and not ws[k]['w'].endswith(('.', ',', '?')): k += 1
                for x in ws[j:k + 1]: sp.append(f'<span class="w hl{" j0" if x is ws[j] else ""}{" j1" if x is ws[k] else ""}" data-t="{x["t"]:.3f}">{esc(x["w"])}</span>')
                j = k + 1
            else: sp.append(f'<span class="w" data-t="{w["t"]:.3f}">{esc(w["w"])}</span>'); j += 1
        out.append(f'<div class="cap {style}" {show(t0, t1)}><p>{" ".join(sp)}</p></div>')
    return '\n'.join(out)
S = []; HDR = '<div class="hdr">BEHIND THE BUSINESS · BTB 101</div>' if V else ''
# ============ 1. COLD OPEN, in the dark
o0, o1 = C['open']; rk = K['risk']
hall = '''<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1420"/><stop offset=".55" stop-color="#7a3526"/><stop offset="1" stop-color="#d98a4a"/></linearGradient></defs>
<rect width="1600" height="900" fill="#0d0708"/><polygon points="250,90 1350,90 1500,560 100,560" fill="#17100f"/>
''' + ''.join(f'<rect x="{330 + i * 250}" y="130" width="170" height="250" fill="url(#dusk)" opacity=".75"/><rect x="{330 + i * 250 + 82}" y="130" width="6" height="250" fill="#17100f"/>' for i in range(4)) + '''
<rect x="560" y="410" width="480" height="110" fill="#1c2a26"/>''' + ''.join(f'<g opacity="{0.55 + r * 0.07}">' + ''.join(f'<rect x="{800 - (5 + r) * (62 + r * 9) + c * (62 + r * 9) * 2 / 1 * 0.5:.0f}" y="{560 + r * 52}" width="{(62 + r * 9) * 0.42:.0f}" height="{30 + r * 5}" rx="6" fill="#0a0506"/>' for c in range(int((5 + r) * 2))) + f'<rect x="{800 - (5 + r) * (62 + r * 9):.0f}" y="{586 + r * 52 + r * 5}" width="{(5 + r) * (62 + r * 9) * 2:.0f}" height="{10 + r * 2}" fill="#120a0a"/></g>' for r in range(6)) + '</svg>'
S.append(f'''<div class="sc" id="s-cold" {show(0, C["black1"])}>
 <div class="kb hallw" data-kb="0,{rk["t"]:.3f},1.0,1.10" {show(0, rk["t"])}>{slot("hall", 0, rk["t"], hall)}</div><div class="shade dark" {show(0, rk["t"])}></div>
 <div class="ol l1" {show(o0, rk["t"])}><span class="chalk wr" data-wr="{o0:.3f},1.25">{esc(OPEN[0])}</span></div>
 <div class="ol l2" {show(o1, rk["t"])}><span class="chalk wr" data-wr="{o1:.3f},0.95">{esc(OPEN[1])}</span></div>
 <div class="stud" {show(rk["t"], C["black1"])}><div class="vw kb" data-kb="{rk["t"]:.3f},{rk["pic_d"]:.3f},1.03,1.09">{sv("risk")}</div><div class="vig"></div></div>
 {caps("risk", "onvid", C["black1"])}</div>''')
# ============ 2. THE SYLLABUS
ts = C['syl']; st = K['study']; card = (40, 400, 1000, 854) if V else (104, 164, 880, 751); cx, cy, cw, ch_ = card
learn = CT.get('study', [st['t'] + 3.3] * 12)[9] if CT.get('study') else st['t'] + 3.3              # "learning"
code = '<div class="code"><i></i>' + ''.join(f'<p style="width:{w}%;margin-left:{m}px;background:{c}"></p>' for w, m, c in ((38, 0, '#c9404a'), (62, 26, '#e7d9c4'), (48, 26, '#e7d9c4'), (30, 52, '#d98a4a'), (56, 52, '#e7d9c4'), (22, 26, '#c9404a'), (44, 0, '#e7d9c4'), (66, 26, '#e7d9c4'), (35, 26, '#d98a4a'))) + '</div>'
rows = ''.join(f'<div class="row" {show(ts + 1.0 + i * 0.55, C["exam"] + 0.02, "rise")}><b>{esc(k)}</b><span>{esc(v)}</span></div>' for i, (k, v) in enumerate(SYLLABUS[1:]))
lap = (cx + cw - 470, cy + ch_ - 270) if not V else (cx + cw - 440, cy + ch_ - 250)
S.append(f'''<div class="sc cream" id="s-syl" {show(ts, C["exam"] + 0.02)}>
 <div class="cat"><div class="over" {show(ts + 0.15, C["exam"] + 0.02, "rise")}>COURSE CATALOGUE</div>
  <h1 {show(ts + 0.4, C["exam"] + 0.02, "rise")}>BTB 101</h1><h2 {show(ts + 0.62, C["exam"] + 0.02, "rise")}>Behind the Business</h2>{rows}</div>
 <div class="frame" id="jcard" style="left:{cx}px;top:{cy}px;width:{cw}px;height:{ch_}px"><div class="fin">{video("study", "study.mp4", st["pic_t"], st["pic_d"])}</div></div>
 <div class="lt cream" style="left:{cx + 34}px;top:{cy + ch_ - 118}px" {show(ts + 0.5, learn - 0.1, "rise")}><h4>JANA KAMEL</h4><h5>Student · Computer Engineering</h5></div>
 <div class="stamp" style="left:{cx + cw - 330}px;top:{cy + 40}px" {show(st["t"] + 1.75, C["exam"] + 0.02, "slam")}>ENROLLED</div>
 <div class="lapw" style="left:{lap[0]}px;top:{lap[1]}px" {show(learn, learn + 2.6, "pop")}>{slot("laptop", learn, 2.6, code)}</div>
 {caps("study", "oncream", C["exam"])}</div>''')
ev(ts + 0.4, 'typing', 'course catalogue entry "BTB 101 / Behind the Business / Lecturer / Prerequisites" sets on line by line')
ev(st['t'] + 1.75, 'popup', '"ENROLLED" stamp lands on Jana\'s card'); ev(learn, 'popup', 'laptop / code window pops in on "learning how to build things"')
# ============ exam paper
te, tx = C['exam'], C['exam_end']; n = len(EXAM); step = (tx - te - 0.55) / n
qs = ''.join(f'<div class="q" {show(te + 0.12 + i * step, tx)} data-type="{te + 0.12 + i * step:.3f}"><b>Q{i + 1}.</b><span>{esc(q)}</span><u></u><u></u></div>' for i, (q, _) in enumerate(EXAM))
S.append(f'''<div class="sc" id="s-exam" {show(te, tx)}>
 <div class="kb" data-kb="{te:.3f},{tx - te:.3f},1.0,1.06" style="position:absolute;inset:0">{slot("exam", te, tx - te, '<div class="wood"></div>')}
 <div class="sheet"><div class="eh"><b>EXAMINATION · BTB 101</b><span>Name: Jana Kamel</span></div><div class="er">Answer all questions.</div><div class="qs">{qs}</div></div>
 <div class="pola"><div class="fin">{video("many", "many.mp4", K["many"]["pic_t"], K["many"]["pic_d"])}</div></div></div>
 {caps("many", "onvid exam", tx)}</div>''')
ev(te + 0.12, 'typing', 'exam questions Q1-Q8 type onto the paper one after another')
# ============ 3. TRAILER CARDS
tc0 = C['cards'][0]['t']; tce = C['cards'][3]['t'] + C['cards'][3]['d']; cd_html = ''; fl = ['f1', 'f4', 'f2']
for i, cdd in enumerate(C['cards']):
    t0, d = cdd['t'], cdd['d']; words = cdd['text']
    cd_html += f'<div class="tcard{" big" if i == 3 else ""}" {show(t0, t0 + d - (0.1 if i < 3 else 0))}><div class="kb" data-kb="{t0:.3f},{d:.3f},1.0,{1.06 if i < 3 else 1.09}"><span>{esc(words)}</span></div></div>'
    if i < 3: cd_html += f'<div class="stud" {show(t0 + d - 0.1, t0 + d)}><div class="vw">{video(f"cf{i}", f"{fl[i]}-{FMT}.mp4", t0 + d - 0.1, 0.1, off=0.3)}</div></div>'
wy = K['why']; wc = (40, 330, 1000, 854) if V else (489, 139, 942, 804)
cd_html += f'<div class="wcard" style="left:{wc[0]}px;top:{wc[1]}px;width:{wc[2]}px;height:{wc[3]}px" {show(wy["pic_t"], wy["pic_end"])}><div class="fin kb" data-kb="{wy["pic_t"]:.3f},{wy["pic_d"]:.3f},1.0,1.05">{video("why", "why.mp4", wy["pic_t"], wy["pic_d"])}</div></div>'
S.append(f'<div class="sc ox" id="s-cards" {show(tc0, tce)}>{cd_html}{caps("why", "onvid why", wy["pic_end"])}</div>')
# ============ 4/5. LESSONS + THE DROP + 7. BUTTON
def lesson_card(l, t1=None):
    t0 = l['t']; t1 = t1 or t0 + l['d']
    return f'''<div class="lcard" {show(t0, t1)}><div class="kb" data-kb="{t0:.3f},{t1 - t0:.3f},1.0,1.05" style="position:absolute;inset:0">{slot("chalk", t0, t1 - t0, '<div class="board"></div>')}</div>
 <div class="lin"><div class="ln chalk">LESSON {l["num"]}</div><i data-rule="{t0 + 0.06:.3f}"></i><div class="lt2 chalk">{esc(l["title"])}</div></div></div>'''
def tag(l, t0, t1): return f'<div class="tag" {show(t0, t1, "fade")}><b>LESSON {l["num"]}</b><span>{esc(l["title"])}</span></div>'
les = ''; Ls = C['lessons']
for l in Ls[:3]:
    n = l['clip']; c = K[n]; les += lesson_card(l)
    cover = '' if (V or n != 'boot') else f'<div class="cover" {show(c["t"], c["pic_end"])}><h2 class="chalk">Bootstrap</h2><p class="chalk">as much as possible,<br>as long as possible.</p></div>'
    les += f'<div class="stud" {show(c["t"], c["pic_end"])}><div class="vw kb" data-kb="{c["t"]:.3f},{c["pic_end"] - c["t"]:.3f},1.0,1.05">{video(n, f"{n}-{FMT}.mp4", c["t"], c["pic_end"] - c["t"])}{cover}</div><div class="vig"></div></div>'
    les += tag(l, c['t'] + 0.1, c['pic_end']) + caps(n, 'onvid', c['pic_end'])
for i, f in enumerate(C['flashes']): les += f'<div class="stud" {show(f["t"], f["t"] + f["d"])}><div class="vw" style="scale:1.12">{video(f"fl{i}", f"{f["name"]}-{FMT}.mp4", f["t"], f["d"], off=0.2 + 0.15 * (i % 3))}</div></div>'
l4 = Ls[3]; les += lesson_card(l4)
for n, kb in (('job', '1.0,1.07'), ('heart', '1.04,1.11'), ('gave', '1.08,1.20')):
    c = K[n]; les += f'<div class="stud" {show(c["pic_t"], c["pic_end"])}><div class="vw kb" data-kb="{c["pic_t"]:.3f},{c["pic_d"]:.3f},{kb}">{sv(n)}</div><div class="vig deep"></div></div>' + caps(n, 'onvid', min(c['end'] + 0.5, c['pic_end']))
S.append(f'<div class="sc" id="s-less" {show(Ls[0]["t"], C["slam"])}>{HDR}{les}</div>')
# ============ 6. MONTAGE + TITLE
mo = ''; pin = '<div class="pinc"><i></i></div>'
for i, m in enumerate(C['montage']):
    inner = slot('street', m['t'], m['d'], pin) if m['name'] == 'SLOT' else f'<div class="vw kb" data-kb="{m["t"]:.3f},{m["d"]:.3f},{1.16 if i % 2 else 1.04},{1.04 if i % 2 else 1.16}">{video(f"mo{i}", f"{m["name"]}-{FMT}.mp4", m["t"], m["d"], off=m["off"])}</div>'
    mo += f'<div class="stud{" full" if m["name"] == "SLOT" else ""}" {show(m["t"], m["t"] + m["d"])} data-flash="{m["t"]:.3f}">{inner}</div>'
nj = K['notjust']; mo += '<div class="shade ox2"></div>' + caps('notjust', 'onvid small', C['title'])
ph = {}
for w in nj['cap']: ph.setdefault(w['p'], []).append(w)
pt = [ph[p][0]['t'] for p in sorted(ph)] + [C['title']]; big = ['SUCCESS STORIES', 'FIRST STEPS', 'FAILURES', 'REJECTIONS', 'MONEY', 'EVERYTHING IN BETWEEN']
for i, wd in enumerate(big):
    t0 = pt[i] + (0.5 if i == 0 else 0.12 if i < 5 else 0.25); strike = ''
    if i == 0: strike = f'<u data-strike="{[w for w in nj["cap"] if w["w"] == "no."][0]["t"]:.3f}"></u>'
    mo += f'<div class="mword{" last" if i == 5 else ""}" {show(t0, pt[i + 1] if i < 5 else C["title"], "slam")}><span>{esc(wd)}{strike}</span></div>'
S.append(f'<div class="sc" id="s-mont" {show(C["slam"], C["title"])}>{HDR}{mo}</div>')
tt_ = C['title']; ls = 860 if V else 780
S.append(f'''<div class="sc ox" id="s-title" {show(tt_, C["title_end"])}><div class="ctr"><div class="logo" id="lg1" style="width:{ls}px;height:{ls}px"><svg viewBox="0 0 1000 1000" width="{ls}" height="{ls}"><circle class="ring2" cx="500" cy="500" r="493" fill="none" stroke="#FAF2E7" stroke-width="1.6" opacity=".5"/><circle class="ring" cx="500" cy="500" r="481" fill="none" stroke="#FAF2E7" stroke-width="7.5" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-90 500 500)"/></svg><div class="wmw"><img class="wm" src="assets/m2/wordmark-cream.png"></div></div></div>
 {caps("welcome", "onvid title", C["title_end"])}</div>''')
# ============ 7. BUTTON
l5 = Ls[4]; c = K['start']
S.append(f'''<div class="sc" id="s-btn" {show(l5["t"], C["end"])}>{HDR}{lesson_card(l5)}<div class="stud" {show(c["t"], C["end"])}><div class="vw kb" data-kb="{c["t"]:.3f},{c["pic_d"]:.3f},1.0,1.05">{sv("start")}</div><div class="vig"></div></div>{tag(l5, c["t"] + 0.1, C["end"])}{caps("start", "onvid", C["end"])}</div>''')
# ============ ENDING (v3): moving footage -> BTB logo + Subscribe -> "Powered by POWER" lockup with the live glass mark
cs = K['student']; te_ = C['end']; LA = C['logoA']; LK = C['lock']; G = C['glass']; scard = (40, 150, 1000, 854) if V else (104, 150, 902, 770)
caps('student', 'x', D); mt = [K['student']['cap'][0]['t'], K['student']['cap'][3]['t']]
S.append(f"""<div class="sc cream" id="s-stud" {show(te_, LA)}>
 <div class="frame" id="ecard" style="left:{scard[0]}px;top:{scard[1]}px;width:{scard[2]}px;height:{scard[3]}px"><div class="fin">{video("student", "student3.mp4", cs["pic_t"], cs["pic_d"])}</div></div>
 <div class="endr"><div class="motto"><div {show(mt[0], LA, "rise")}>From a student,</div><div class="it" {show(mt[1], LA, "rise")}>for students.</div></div></div></div>""")
if V: LG = dict(size=640, ax=540, ay=600, bx=540, by=430, bs=0.80); TILE = (340, 870, 400)
else: LG = dict(size=520, ax=960, ay=400, bx=500, by=540, bs=1.16); TILE = (1190, 286, 420)
tx, ty, tsz = TILE; cv = tsz * 2
S.append(f"""<div class="sc cream" id="s-fin" {show(LA, D + 1)}><div id="drift"></div>
 <div class="logo" id="lg2" style="left:{LG["ax"] - LG["size"] / 2}px;top:{LG["ay"] - LG["size"] / 2}px;width:{LG["size"]}px;height:{LG["size"]}px"><svg viewBox="0 0 1000 1000"><circle class="ring2" cx="500" cy="500" r="493" fill="none" stroke="#53060A" stroke-width="1.6" opacity=".55"/><circle class="ring" cx="500" cy="500" r="481" fill="none" stroke="#53060A" stroke-width="7.5" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-90 500 500)"/></svg><div class="wmw"><img class="wm" src="assets/m2/wordmark.png"></div></div>
 <div id="cta"><div class="cis" {show(LA + 0.55, LK + 0.4, "rise")}>CLASS IS IN SESSION.</div>
  <div class="sub" id="subb" {show(C["sub"], LK + 0.4, "pop")}><span id="subt">Subscribe</span></div></div>
 <svg id="cursor" viewBox="0 0 24 24" width="{60 if not V else 68}" {show(C["sub"] + 0.3, LK + 0.4)}><path d="M5 2l14 11h-8l-4 8z" fill="#FAF2E7" stroke="#2a0306" stroke-width="1.6" stroke-linejoin="round"/></svg>
 <i id="divi" {show(LK + 0.15, D + 1)}></i>
 <div id="pw"><div class="pby" {show(LK + 0.2, D + 1, "rise")}>POWERED BY</div>
  <div id="tile" style="left:{tx}px;top:{ty}px;width:{tsz}px;height:{tsz}px" {show(LK + 0.25, D + 1)}><canvas id="glass" width="{cv}" height="{cv}"></canvas><img id="ga" src="assets/power/glass-bg-a.jpg"><img id="gb" src="assets/power/glass-bg-b.jpg"></div>
  <div class="pwm" {show(LK + G["form1"] + 0.05, D + 1)}>POWER</div>
  <div class="purl" {show(LK + G["form1"] + 0.4, D + 1, "rise")}>{esc(POWER_URL)}</div></div></div>""")
ev(C['sub'], 'popup', 'Subscribe button pops in'); ev(C['click'], 'click', 'cursor presses the Subscribe button')
ev(LK + G['form0'], 'popup', 'liquid-glass droplets start forming the POWER P-mark'); ev(LK + G['form1'] + 0.05, 'popup', 'POWER wordmark pops in under the glass mark')
html_scenes = '\n'.join(S)
# letterbox (16:9 trailer body), opens on the title, back for the button, gone for the end card
bars = '' if V else f'<div class="bar top" id="bt"></div><div class="bar bot" id="bb"></div>'
hits = [K['risk']['t']] + [c['t'] for c in C['cards']] + [l['t'] for l in Ls] + [C['slam'], C['title']]
CFG = dict(V=V, W=W, H=H, D=D, T=C['title'], TE=C['title_end'], END=C['end'], SYL=C['syl'], ck=C['click'], hits=hits, drop=C['drop'], slam=C['slam'], LA=LA, LK=LK, G=G, LG=LG, TS=tsz)
json.dump({'duration_ms': int(round(D * 1000)), 'fps': 30, 'events': [dict(t=t, type=ty, why=why) for t, ty, why in sorted(EV)]}, open(os.path.join(PROD, f'events-{FMT}.json'), 'w'), indent=1)
json.dump({n: [(w['w'], w['t']) for w in K[n].get('cap', [])] for n in C['order']}, open(os.path.join(PROD, 'caption_times.json'), 'w'), indent=1)
if V:
    css_fmt = '''
.stud{left:0;top:250px;width:1080px;height:1080px} .stud.full{top:0;height:1920px}
.cap.onvid{left:70px;width:880px;top:1352px} .cap.onvid p{font-size:60px} .cap.onvid.small{top:1352px} .cap.onvid.small p{font-size:44px;opacity:.92}
.cap.onvid.exam{left:60px;width:540px;top:1236px;text-align:left} .cap.onvid.exam p{font-size:56px} .cap.onvid.why{top:1232px} .cap.onvid.title{top:1420px} .cap.onvid.title p{font-size:42px}
.cap.oncream{left:70px;width:880px;top:1300px} .cap.oncream p{font-size:60px;line-height:1.24}
.ol{left:60px;width:900px;text-align:center;font-size:92px} .ol.l1{top:660px} .ol.l2{top:950px;font-size:112px}
.cat{left:70px;top:64px;width:880px} .cat h1{font-size:96px} .cat h2{font-size:50px;margin-bottom:.25em} .cat .row{font-size:27px;display:inline-flex;margin-right:34px} .cat .over{font-size:22px}
.stamp{font-size:54px} .lapw{width:400px;height:250px}
.sheet{left:50px;top:110px;width:980px;height:1090px;padding:54px 56px} .qs{grid-template-columns:1fr;gap:17px 0} .q{font-size:27px} .eh b{font-size:34px} .eh span{font-size:24px} .er{font-size:22px}
.pola{left:620px;top:1140px;width:370px;height:316px;rotate:4deg}
.tcard span{font-size:134px;max-width:880px} .tcard.big span{font-size:128px}
.lin{left:70px;width:880px;top:690px;text-align:center} .lin .ln{font-size:40px} .lin .lt2{font-size:112px} .lin i{margin:26px auto 34px}
.tag{left:44px;top:278px} .tag b{font-size:24px} .tag span{font-size:36px}
.mword span{font-size:128px} .mword{top:640px} .mword.last span{font-size:96px}
#cta{left:0;width:1080px;top:1000px} .cis{font-size:30px} .sub{font-size:48px} #cursor{left:800px;top:1420px} #divi{left:390px;top:748px;width:300px;height:2px} .pby{left:240px;width:600px;top:790px;font-size:26px} .pwm{left:240px;width:600px;top:1312px;font-size:58px} .purl{left:240px;width:600px;top:1404px;font-size:40px} .endr{left:70px;width:880px;top:1090px;align-items:center;text-align:center} .motto{font-size:98px}
.hdr{display:block}
'''
else:
    css_fmt = '''
.stud{left:0;top:138px;width:1920px;height:804px} .stud.full{top:0;height:1080px}
.cap.onvid{left:260px;width:1400px;top:760px} .cap.onvid p{font-size:60px} .cap.onvid.small{top:800px} .cap.onvid.small p{font-size:42px;opacity:.92}
.cap.onvid.exam{top:962px;z-index:60} .cap.onvid.why{top:800px} .cap.onvid.title{top:960px} .cap.onvid.title p{font-size:40px}
.cap.oncream{left:1084px;width:780px;top:664px;text-align:left} .cap.oncream p{font-size:64px;line-height:1.24}
.ol{left:110px;width:1700px;text-align:center;font-size:106px} .ol.l1{top:356px} .ol.l2{top:530px;font-size:128px}
.cat{left:1084px;top:176px;width:780px} .cat h1{font-size:128px} .cat h2{font-size:60px;margin-bottom:.3em} .cat .row{font-size:30px} .cat .over{font-size:24px}
.stamp{font-size:58px} .lapw{width:440px;height:276px}
.sheet{left:230px;top:166px;width:1460px;height:750px;padding:42px 70px} .qs{grid-template-columns:1fr 1fr;gap:14px 64px} .q{font-size:27px} .eh b{font-size:34px} .eh span{font-size:26px} .er{font-size:20px;margin:12px 0 20px}
.pola{left:1520px;top:590px;width:330px;height:282px;rotate:5deg}
.tcard span{font-size:190px} .tcard.big span{font-size:150px;max-width:1500px}
.lin{left:160px;width:1600px;top:330px;text-align:center} .lin .ln{font-size:44px} .lin .lt2{font-size:140px} .lin i{margin:30px auto 40px}
.tag{left:70px;top:176px} .tag b{font-size:24px} .tag span{font-size:38px}
.mword span{font-size:200px} .mword{top:372px} .mword.last span{font-size:132px}
#cta{left:0;width:1920px;top:706px} .cis{font-size:32px} .sub{font-size:46px} #cursor{left:1500px;top:1010px} #divi{left:959px;top:300px;width:2px;height:480px} .pby{left:1100px;width:600px;top:206px;font-size:26px} .pwm{left:1100px;width:600px;top:752px;font-size:60px} .purl{left:1100px;width:600px;top:846px;font-size:38px} .endr{left:1084px;width:780px;top:380px;align-items:flex-start;text-align:left} .motto{font-size:104px}

.bar{position:absolute;left:0;width:100%;height:138px;background:#000;z-index:50} .bar.top{top:0} .bar.bot{bottom:0}
'''
CSS = '''
@font-face{font-family:"Playfair Display";src:url("assets/fonts/PlayfairDisplay.ttf");font-weight:400 900;font-style:normal}
@font-face{font-family:"Playfair Display";src:url("assets/fonts/PlayfairDisplay-Italic.ttf");font-weight:400 900;font-style:italic}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-Regular.ttf");font-weight:400}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-Medium.ttf");font-weight:500}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-SemiBold.ttf");font-weight:600}
@font-face{font-family:"Poppins";src:url("assets/fonts/Poppins-Bold.ttf");font-weight:700}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#0b0607;overflow:hidden}
#root{position:relative;width:100%;height:100%;overflow:hidden;background:#0b0607 url(assets/m2/black.jpg) center/cover;font-family:"Poppins",sans-serif;color:#FAF2E7}
.sc{position:absolute;inset:0;overflow:hidden;visibility:hidden;background:#0b0607 url(assets/m2/black.jpg) center/cover}
.sc.cream{background:#FAF2E7 url(assets/m2/paper.jpg) center/cover;color:#53060A} .sc.ox{background:#3a060a url(assets/m2/oxblood.jpg) center/cover}
[data-show]{visibility:hidden}
.stud{position:absolute;overflow:hidden;background:#0b0607} .vw{position:absolute;inset:0;transform-origin:40% 40%} video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.slot{position:absolute;inset:0;overflow:hidden} .slot.fb svg{position:absolute;inset:0;width:100%;height:100%}
.hallw{position:absolute;inset:0} .shade{position:absolute;inset:0;pointer-events:none} .shade.dark{background:radial-gradient(ellipse at 50% 45%,rgba(8,4,5,.55),rgba(8,4,5,.9))} .shade.ox2{background:linear-gradient(180deg,rgba(40,4,8,.30),rgba(30,3,6,.52))}
.vig{position:absolute;inset:0;background:radial-gradient(ellipse at 45% 42%,rgba(0,0,0,0) 48%,rgba(8,3,4,.5) 100%),linear-gradient(180deg,rgba(8,3,4,0) 62%,rgba(8,3,4,.55) 100%)} .vig.deep{background:radial-gradient(ellipse at 42% 40%,rgba(0,0,0,0) 36%,rgba(8,3,4,.68) 100%),linear-gradient(180deg,rgba(8,3,4,0) 60%,rgba(8,3,4,.6) 100%)}
.chalk{color:#F3ECDF;-webkit-mask-image:url(assets/m2/chalk.png);mask-image:url(assets/m2/chalk.png);-webkit-mask-size:420px;mask-size:420px;text-shadow:0 0 1px rgba(243,236,223,.6)}
.ol{position:absolute;font-family:"Playfair Display",serif;font-weight:500;line-height:1.1;letter-spacing:-.012em} .ol.l2{font-style:italic;font-weight:600} .ol span{display:inline-block;padding:.08em .1em}
.cap{position:absolute;text-align:center} .cap p{font-weight:600;line-height:1.22;letter-spacing:-.005em} .cap .w{display:inline-block;opacity:0;white-space:nowrap}
.cap.onvid p{color:#fff;text-shadow:0 3px 16px rgba(8,3,4,.9),0 1px 2px rgba(8,3,4,.95)}
.cap .hl{background:#5E0A10;color:#FAF2E7;padding:.02em .16em .04em;font-weight:700;text-shadow:none;margin:0 -.14em} .cap .hl.j0{border-radius:16px 0 0 16px;padding-left:.3em;margin-left:-.04em} .cap .hl.j1{border-radius:0 16px 16px 0;padding-right:.3em;margin-right:-.04em} .cap .hl.j0.j1{border-radius:16px}
.cap.oncream p{color:#53060A}
.frame{position:absolute;border-radius:30px;box-shadow:0 30px 70px rgba(83,6,10,.28),0 4px 14px rgba(83,6,10,.2)} .frame:before{content:"";position:absolute;inset:-16px;border:2px solid rgba(83,6,10,.55);border-radius:42px}
.fin{position:absolute;inset:0;border-radius:30px;overflow:hidden;background:#3a2a22}
.lt.cream{position:absolute;background:#5E0A10;color:#FAF2E7;padding:14px 26px 14px 22px;border-radius:6px;box-shadow:0 10px 26px rgba(40,4,8,.3)} .lt.cream h4{font-weight:700;letter-spacing:.12em;line-height:1.1;font-size:34px} .lt.cream h5{letter-spacing:.04em;margin-top:.25em;font-weight:400;font-size:22px}
.cat{position:absolute} .cat .over{font-weight:600;letter-spacing:.34em;opacity:.75;border-bottom:2px solid rgba(83,6,10,.5);padding-bottom:14px;margin-bottom:10px} .cat h1{font-family:"Playfair Display",serif;font-weight:800;line-height:1;letter-spacing:-.02em} .cat h2{font-family:"Playfair Display",serif;font-style:italic;font-weight:500;line-height:1.1;margin-bottom:.45em}
.cat .row{display:flex;gap:.8em;align-items:baseline;padding:.3em 0} .cat .row b{font-weight:600;letter-spacing:.2em;text-transform:uppercase;font-size:.72em;opacity:.7;min-width:8.6em} .cat .row span{font-weight:500}
.stamp{position:absolute;font-family:"Poppins";font-weight:700;letter-spacing:.16em;color:#B3202A;border:6px solid #B3202A;border-radius:14px;padding:.12em .5em;rotate:-9deg;background:rgba(250,242,231,.82);box-shadow:0 8px 22px rgba(40,4,8,.25)}
.lapw{position:absolute;border-radius:18px;overflow:hidden;rotate:3deg;box-shadow:0 22px 50px rgba(40,4,8,.45);border:3px solid #FAF2E7;background:#15100f}
.code{position:absolute;inset:0;background:#171112;padding:46px 26px 0} .code i{position:absolute;left:18px;top:16px;width:12px;height:12px;border-radius:50%;background:#c9404a;box-shadow:20px 0 0 #d98a4a,40px 0 0 #6f8f6a} .code p{height:11px;border-radius:6px;margin-bottom:12px;opacity:.9}
.wood{position:absolute;inset:0;background:#5c3a26 url(assets/m2/wood.jpg) center/cover} .wood:after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,rgba(0,0,0,0) 40%,rgba(10,4,2,.6) 100%)}
.sheet{position:absolute;background:#FAF2E7 url(assets/m2/paper.jpg) center/cover;color:#2a0306;rotate:-1.4deg;box-shadow:0 40px 90px rgba(10,4,2,.6),0 6px 16px rgba(10,4,2,.4)}
.eh{display:flex;justify-content:space-between;align-items:baseline;border-bottom:3px solid #53060A;padding-bottom:14px;color:#53060A} .eh b{font-family:"Playfair Display",serif;font-weight:800;letter-spacing:.04em} .eh span{font-family:"Playfair Display",serif;font-style:italic}
.er{letter-spacing:.2em;text-transform:uppercase;font-weight:500;opacity:.7;margin:16px 0 30px} .qs{display:grid}
.q{font-weight:500;line-height:1.25} .q b{font-family:"Playfair Display",serif;font-weight:800;color:#53060A;margin-right:.5em} .q u{display:block;height:1px;border-bottom:2px dotted rgba(83,6,10,.45);margin-top:.95em}
.pola{position:absolute;background:#FAF2E7;padding:12px 12px 12px;box-shadow:0 24px 50px rgba(10,4,2,.6)} .pola .fin{position:absolute;inset:12px;border-radius:4px}
.tcard{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center} .tcard>div{display:flex;align-items:center;justify-content:center;width:100%;height:100%}
.tcard span{font-family:"Playfair Display",serif;font-weight:800;line-height:.98;letter-spacing:-.025em;color:#FAF2E7;text-shadow:0 10px 60px rgba(0,0,0,.5)}
.wcard{position:absolute;overflow:hidden;box-shadow:0 0 120px rgba(0,0,0,.6)} .wcard .fin{border-radius:0} .wcard:after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 140px rgba(20,3,5,.85)}
.lcard{position:absolute;inset:0;z-index:5} .board{position:absolute;inset:0;background:#1a2c28 url(assets/m2/board.jpg) center/cover} .board:after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 35%,rgba(4,8,7,.72) 100%)}
.lcard .slot video{filter:brightness(.55)}
.lin{position:absolute} .lin .ln{font-weight:600;letter-spacing:.42em} .lin .lt2{font-family:"Playfair Display",serif;font-weight:700;line-height:1.02;letter-spacing:-.015em} .lin i{display:block;width:150px;height:5px;border-radius:5px;background:#F3ECDF;opacity:.85}
.tag{position:absolute;display:flex;gap:.9em;align-items:center;z-index:60} .tag b{font-weight:700;letter-spacing:.3em;color:#FAF2E7;background:#5E0A10;padding:.42em .7em .42em .9em;border-radius:6px} .tag span{font-family:"Playfair Display",serif;font-style:italic;font-size:30px;color:#FAF2E7;text-shadow:0 2px 10px rgba(0,0,0,.8)}
.cover{position:absolute;left:1236px;top:150px;width:760px;height:500px;background:#1a2c28 url(assets/m2/board.jpg) center/cover;border-radius:26px 0 0 26px;box-shadow:0 26px 60px rgba(4,6,6,.6);padding:96px 0 0 76px;border:3px solid rgba(243,236,223,.25);border-right:0}
.cover h2{font-family:"Playfair Display",serif;font-style:italic;font-weight:600;font-size:112px;line-height:1} .cover p{font-weight:500;font-size:40px;line-height:1.32;margin-top:34px}
.mword{position:absolute;left:0;width:100%;text-align:center} .mword span{position:relative;display:inline-block;font-family:"Playfair Display",serif;font-weight:800;letter-spacing:-.025em;line-height:1;color:#FAF2E7;text-shadow:0 12px 60px rgba(0,0,0,.65),0 2px 6px rgba(0,0,0,.5)}
.mword u{position:absolute;left:-3%;top:54%;height:.07em;width:106%;transform-origin:0 50%;background:#FAF2E7;border-radius:9px}
.pinc{position:absolute;inset:0;background:#3a060a url(assets/m2/oxblood.jpg) center/cover;display:flex;align-items:center;justify-content:center} .pinc i{width:62vh;height:62vh;max-width:86vw;max-height:86vw;border-radius:50%;border:5px solid rgba(250,242,231,.28);box-shadow:0 0 0 14px rgba(250,242,231,.06)}
.ctr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center} .logo{position:relative} .logo svg{position:absolute;inset:0;width:100%;height:100%} .wmw{position:absolute;left:7.4%;top:30.2%;width:86%;overflow:hidden} .wm{display:block;width:100%}
.badge{position:absolute;border-radius:50%;background:#FAF2E7;box-shadow:0 14px 34px rgba(83,6,10,.3)} .logo.sm{position:absolute;inset:8px}
.endr{position:absolute;display:flex;flex-direction:column;gap:34px} .motto{font-family:"Playfair Display",serif;font-weight:700;line-height:1.1;letter-spacing:-.012em} .motto .it{font-style:italic;font-weight:500}
.cis{font-weight:700;letter-spacing:.3em} .sub{width:8.4em;text-align:center;line-height:1.2;padding:.52em 0;background:#5E0A10;color:#FAF2E7;border-radius:999px;font-weight:600;box-shadow:0 14px 34px rgba(83,6,10,.32),inset 0 1px 0 rgba(255,255,255,.14)}
@font-face{font-family:"Geist";src:url("assets/fonts/GeistSans.woff2") format("woff2");font-weight:100 900}
#s-fin .logo{position:absolute;transform-origin:50% 50%} #cta{position:absolute;display:flex;flex-direction:column;align-items:center;gap:30px}
#divi{position:absolute;background:rgba(83,6,10,.45);display:block}
#pw>div{position:absolute;text-align:center} .pby{font-weight:600;letter-spacing:.42em;padding-left:.42em;color:#53060A;opacity:.85}
#tile{border-radius:22%;overflow:hidden;background:#0b0b0d;box-shadow:0 30px 70px rgba(40,4,8,.42),0 6px 18px rgba(40,4,8,.3),0 0 0 1px rgba(83,6,10,.25)} #tile canvas{position:absolute;inset:0;width:100%;height:100%;display:block} #tile img{display:none}
.pwm{font-family:"Geist","Poppins",sans-serif;font-weight:700;letter-spacing:.42em;padding-left:.42em;color:#1a0507;line-height:1} .purl{font-weight:500;letter-spacing:.02em;color:#53060A;line-height:1.2}
#drift{position:absolute;inset:-30%;background:radial-gradient(closest-side at 62% 40%,rgba(255,190,130,.22),rgba(255,190,130,0) 70%);pointer-events:none}
#cursor{position:absolute;filter:drop-shadow(0 4px 8px rgba(20,4,6,.4))}
#flash{position:absolute;inset:0;background:radial-gradient(ellipse at 70% 30%,rgba(255,214,160,.95),rgba(255,160,90,.5) 45%,rgba(255,140,70,0) 80%);mix-blend-mode:screen;opacity:0;pointer-events:none;z-index:40}
#grain{position:absolute;inset:0;background:url(assets/m2/grain.png);opacity:.10;mix-blend-mode:overlay;pointer-events:none;z-index:70}
.hdr{display:none;position:absolute;left:0;width:100%;top:150px;text-align:center;font-weight:600;letter-spacing:.42em;font-size:22px;color:rgba(243,236,223,.5)}
''' + css_fmt
JS = r'''
(function(){
var rb0=document.getElementById('subb').getBoundingClientRect(), rc0=document.getElementById('cursor').getBoundingClientRect();
var C=__CFG__, tl=gsap.timeline({paused:true}), $=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
$('[data-show]').forEach(function(el){
  var p=el.getAttribute('data-show').split(','), t0=+p[0], t1=+p[1], fx=el.getAttribute('data-fx');
  tl.set(el,{visibility:'visible'},t0); if(t1<C.D) tl.set(el,{visibility:'hidden'},t1);
  if(fx==='pop') tl.fromTo(el,{scale:.5,opacity:0},{scale:1,opacity:1,duration:.34,ease:'back.out(2.2)'},t0);
  if(fx==='slam') tl.fromTo(el,{scale:1.7,opacity:0},{scale:1,opacity:1,duration:.2,ease:'power4.out'},t0);
  if(fx==='rise') tl.fromTo(el,{y:30,opacity:0},{y:0,opacity:1,duration:.4,ease:'power3.out'},t0);
  if(fx==='fade') tl.fromTo(el,{opacity:0},{opacity:1,duration:.3},t0);
});
$('.cap .w').forEach(function(w){ tl.fromTo(w,{opacity:0,y:12},{opacity:1,y:0,duration:.12,ease:'power2.out'},+w.getAttribute('data-t')); });
$('.kb').forEach(function(el){ var p=el.getAttribute('data-kb').split(','); tl.fromTo(el,{scale:+p[2]},{scale:+p[3],duration:+p[1],ease:'none'},+p[0]); });
$('[data-wr]').forEach(function(el){ var p=el.getAttribute('data-wr').split(','); tl.fromTo(el,{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:+p[1],ease:'power1.inOut'},+p[0]); });
$('[data-rule]').forEach(function(el){ tl.fromTo(el,{scaleX:0},{scaleX:1,duration:.3,ease:'power3.out'},+el.getAttribute('data-rule')); });
$('[data-strike]').forEach(function(u){ tl.fromTo(u,{scaleX:0},{scaleX:1,duration:.2,ease:'power3.out'},+u.getAttribute('data-strike')); });
$('.lcard .lt2').forEach(function(el){ var t=+el.closest('.lcard').getAttribute('data-show').split(',')[0]; tl.fromTo(el,{scale:1.18,opacity:.55},{scale:1,opacity:1,duration:.22,ease:'power4.out'},t); });
$('.tcard span').forEach(function(el){ var t=+el.closest('.tcard').getAttribute('data-show').split(',')[0]; tl.fromTo(el,{scale:1.35,opacity:0},{scale:1,opacity:1,duration:.16,ease:'power4.out'},t); });
$('.q').forEach(function(q){ var t=+q.getAttribute('data-type'); tl.fromTo(q,{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:.2,ease:'none'},t); });
// light-leak flash on every hit and on the montage cuts
var F='#flash'; C.hits.forEach(function(t){ tl.fromTo(F,{opacity:.6},{opacity:0,duration:.38,ease:'power2.out'},t); });
$('[data-flash]').forEach(function(el,i){ if(i) tl.fromTo(F,{opacity:.22},{opacity:0,duration:.14,ease:'power2.out'},+el.getAttribute('data-flash')); });
tl.fromTo('#ecard',{scale:1.0},{scale:1.035,duration:C.LA-C.END,ease:'none'},C.END);
tl.fromTo('#jcard',{scale:1.06,rotation:-1.2},{scale:1,rotation:0,duration:.6,ease:'power3.out'},C.SYL);
// letterbox: on for the trailer body, opens on the title, back for the button, gone for the end card
if(!C.V){ var B=['#bt','#bb']; tl.to(B,{scaleY:0,duration:.5,ease:'power3.out',transformOrigin:function(i){return i?'50% 100%':'50% 0%';}},C.T+0.02); tl.set(B,{scaleY:1},C.TE); tl.set(B,{scaleY:0},C.END);
 }
// title: ring draws, wordmark slams, slow push
tl.fromTo('#lg1 .ring',{strokeDashoffset:1},{strokeDashoffset:0,duration:.7,ease:'power2.inOut'},C.T+0.02);
tl.fromTo('#lg1 .wm',{scale:1.5,opacity:0},{scale:1,opacity:1,duration:.24,ease:'power4.out'},C.T+0.02);
tl.fromTo('#lg1',{scale:.92},{scale:1.06,duration:C.TE-C.T,ease:'none'},C.T);
// subscribe: the cursor comes in from below, its tip lands on the button's lower-right rim (never over the label), clicks, leaves
var cur='#cursor', b=document.getElementById('subb');
var cw=rc0.width, dx=(rb0.right-rb0.width*0.035)-(rc0.left+cw*5/24), dy=(rb0.bottom-rb0.height*0.10)-(rc0.top+cw*2/24);
tl.fromTo(cur,{x:dx+120,y:dy+260,opacity:0},{x:dx,y:dy,opacity:1,duration:.6,ease:'power2.inOut'},C.ck-0.64);
tl.to(cur,{scale:.82,duration:.07},C.ck).to(cur,{scale:1,duration:.12},C.ck+0.09).to(cur,{x:dx+70,y:dy+150,duration:.5,ease:'power2.inOut'},C.ck+0.4);
tl.to('#subb',{scale:.93,duration:.07},C.ck).to('#subb',{scale:1.04,backgroundColor:'#FAF2E7',color:'#53060A',boxShadow:'0 0 0 3px #53060A, 0 14px 34px rgba(83,6,10,.25)',duration:.16,ease:'back.out(3)'},C.ck+0.08).to('#subb',{scale:1,duration:.2},C.ck+0.26);
tl.set('#subt',{textContent:'Subscribed ✓'},C.ck+0.09); tl.set('#subt',{textContent:'Subscribe'},0);
// ---- v3 ending: BTB logo lands, then slides aside for the "Powered by POWER" lockup; the glass mark is drawn live from timeline time
tl.fromTo('#lg2 .ring',{strokeDashoffset:1},{strokeDashoffset:0,duration:.75,ease:'power2.inOut'},C.LA+0.02);
tl.fromTo('#lg2 .wm',{yPercent:36,opacity:0},{yPercent:0,opacity:1,duration:.5,ease:'power3.out'},C.LA+0.08);
tl.fromTo('#lg2',{scale:.9},{scale:1.03,duration:C.LK-C.LA,ease:'power1.out'},C.LA);
tl.to('#lg2',{x:C.LG.bx-C.LG.ax,y:C.LG.by-C.LG.ay,scale:C.LG.bs,duration:.75,ease:'power3.inOut'},C.LK);
tl.to('#lg2',{scale:C.LG.bs*1.035,duration:C.D-C.LK-0.75,ease:'none'},C.LK+0.75);
tl.to(['#cta','#cursor'],{opacity:0,y:'-=26',duration:.3,ease:'power2.in'},C.LK);
tl.fromTo('#divi',{scale:0},{scale:1,duration:.5,ease:'power3.out'},C.LK+0.15);
tl.fromTo('#tile',{scale:.86,opacity:0},{scale:1,opacity:1,duration:.5,ease:'power3.out'},C.LK+0.25);
tl.to('#tile',{scale:1.03,duration:C.D-C.LK-0.75,ease:'none'},C.LK+0.75);
tl.fromTo('.pwm',{opacity:0,y:20,scale:1.08},{opacity:1,y:0,scale:1,duration:.35,ease:'power3.out'},C.LK+C.G.form1+0.05);
tl.fromTo('#drift',{xPercent:-14,yPercent:8},{xPercent:14,yPercent:-8,duration:C.D-C.LA,ease:'sine.inOut'},C.LA);
(function(){ var cv=document.getElementById('glass'), S=cv.width, start=C.LK+0.25, dur=C.D-start, pr={v:0}, G8=null;
  function mk(){ if(G8||!window.POWERGlass) return; G8=window.POWERGlass(cv,{imgA:document.getElementById('ga'),imgB:document.getElementById('gb'),box:[S/2,S/2,S*0.557],
      form0:C.G.form0-0.25,form1:C.G.form1-0.25,set1:C.G.set1-0.25,sw0:C.G.sw0-0.25,sw1:C.G.sw1-0.25,bgFade0:-3,bgFade1:-2,live:1,loop:C.G.loop}); if(G8) G8.draw(pr.v); }
  var ims=[document.getElementById('ga'),document.getElementById('gb')]; ims.forEach(function(im){ if(!im.complete) im.addEventListener('load',mk); }); if(ims[0].complete&&ims[1].complete) mk();
  tl.fromTo(pr,{v:0},{v:dur,duration:dur,ease:'none',immediateRender:false,onUpdate:function(){ mk(); if(G8) G8.draw(pr.v); }},start); })();
tl.to({}, {duration:.01}, C.D-0.01);
window.__timelines["main"]=tl;
})();
'''
hdr = '<div class="hdr">BEHIND THE BUSINESS · BTB 101</div>' if V else ''
out = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Behind the Business: The Class They Never Taught v3 ({FMT})</title>
<script src="vendor/gsap.min.js"></script>
<script src="vendor/glass-live.js"></script>
<style>{CSS}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{D:.4f}" data-width="{W}" data-height="{H}" data-fps="30">
{html_scenes}
<div id="flash"></div>{bars}<div id="grain"></div>
<audio id="mix" class="clip" data-start="0" data-duration="{D:.4f}" data-track-index="1" src="assets/m2/mix.wav"></audio>
</div>
<script>{JS.replace("__CFG__", json.dumps(CFG))}</script>
</body></html>'''
open(os.path.join(R, 'index.html'), 'w').write(out); print('built v3', FMT, f'{D:.2f}s', len(EV), 'sfx events', '| caption times from', 'final-stem transcription' if CT else 'FALLBACK (even spacing)')
