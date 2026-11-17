#!/usr/bin/env python3
"""POWER v2, two films in the reference's language; every frame is a pure function of (version, format, t).
   A = "EVERYTHING, EDITED."   B = "Pretty isn't a hook."
usage: film2.py A|B h|v [--plan] [--stills t1,t2] [--workers 4]
Library: /dev/shm/glow/lib2 (+lib2.json, src/prep2.py), assets/3d2 (src/render3d2.py), /dev/shm/glow/seq2 (POWER clips at 30 fps)."""
import os, sys, json, math, random, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LF = ROOT + '/../POWER-LAUNCH-FILM'
L2 = '/dev/shm/glow/lib2'; S2 = '/dev/shm/glow/seq2'; D3 = ROOT + '/assets/3d2'
FPS = 30; BEAT = 0.4616; S16 = BEAT / 4; T0 = 2.2
MONO = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf'
MONOB = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf'
MONT = LF + '/assets/typography/montserrat/Montserrat-VF.ttf'
WHITE = (246, 246, 244); BLACK = (6, 6, 7); RED = (227, 23, 55); YEL = (255, 212, 0)
_fc = {}
def font(path, size, wght=None):
    k = (path, int(size), wght)
    if k not in _fc:
        f = ImageFont.truetype(path, int(size))
        if wght: f.set_variation_by_axes([wght])
        _fc[k] = f
    return _fc[k]
LIB = json.load(open('/dev/shm/glow/lib2.json'))
BYN = {x['n']: x for x in LIB}
OBJ3 = sorted(os.path.basename(d) for d in glob.glob(D3 + '/*_[wk]'))
PW = {  # POWER clips: usable frame windows (no names, no brand lettering), face position (x,y fraction) for tracking
    'iman-edit': ((0, 340), (0.52, 0.32)), 'iman-luxury': ((20, 120), (0.5, 0.3)), 'level-complex': ((0, 340), (0.52, 0.32)),
    'robert-edit': ((0, 340), (0.42, 0.3)), 'luke-edit': ((0, 340), (0.5, 0.28)), 'btb-ep2': ((10, 140), (0.5, 0.33)), 'stream-bg': ((0, 215), (0.6, 0.25))}
PAIRS = [('robert-raw', 'robert-edit'), ('luke-raw', 'luke-edit'), ('iman-raw', 'level-complex'), ('luke-raw', 'luke-edit'), ('robert-raw', 'robert-edit'), ('iman-raw', 'iman-edit'), ('luke-raw', 'luke-edit')]
_ic = {}
def cached(key, fn):
    if key not in _ic:
        if len(_ic) > 90: _ic.pop(next(iter(_ic)))
        _ic[key] = fn()
    return _ic[key]
def lib_img(n):
    x = BYN[n]; return cached(n, lambda: Image.open(f"{L2}/{n}.{'png' if x['mode'] == 'cut' else 'jpg'}").convert('RGBA' if x['mode'] == 'cut' else 'RGB'))
def obj_frame(tag, k): return cached((tag, k % 16), lambda: Image.open(f'{D3}/{tag}/{k % 16:02d}.png').convert('RGB'))
BRIGHT = {'level-complex': [(84, 100), (140, 152), (254, 266), (284, 302)], 'robert-edit': [(0, 12), (308, 324)], 'luke-edit': [(212, 226)]}
def safe_idx(c, k):
    for a, b in BRIGHT.get(c, []):
        if a <= k <= b: return b + 3 + (k - a) % 8
    return k
def clip_frame(c, k):
    k = safe_idx(c, k)
    k = max(1, min(k, len(os.listdir(f'{S2}/{c}'))))
    return cached((c, k), lambda: Image.open(f'{S2}/{c}/{k:03d}.jpg').convert('RGB'))
def ft(t): return round(t * FPS) / FPS
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def eout(x): x = min(1, max(0, x)); return 1 - (1 - x) ** 3

# ---------------------------------------------------------------- plans
A_TAGS = ['TRACKING', 'GRADE: LOG → REC709', 'CAPTION TRACK 02', 'RENDER 3D / PASS 04', 'MASK 03 / FEATHER 12', 'STABILIZE: ON', 'SPEED RAMP', 'B-ROLL / V2', 'KEYFRAME',
          'MOTION BLUR 180°', 'ROTO / 24 PTS', 'LUT: POWER_01', 'CUT ON BEAT', 'AUDIO SYNC ✓', 'SUBJECT LOCK', 'REFRAME 9:16', 'DENOISE', 'SHAPE LAYER 07', 'EASE IN / OUT', 'COLOR MATCH', 'CAMERA TRACK', 'MATCH CUT']
B_TAGS = ['4K ✓', 'COLOR ✓', 'TRANSITION ✓', 'TRENDING AUDIO ✓', '3D ✓', 'FILTER ✓', 'AESTHETIC ✓', 'SLOW MO ✓', 'GRAIN ✓', 'LUT ✓', 'GLOW ✓', 'SMOOTH ✓', 'CINEMATIC ✓', 'DRONE ✓', 'TEXTURE ✓', 'VIBES ✓']
STAMPS = ['every frame, edited', 'cut on the beat', 'make it move', 'hold the eye', 'raw in, power out', 'frame by frame']
ACTIONS = ['wipe', 'caption', 'crop', 'track', 'keys', 'scrub', 'punch']

def build(V):
    rnd = random.Random(21 if V == 'A' else 33)
    ext = [x['n'] for x in LIB if x['kind'] == 'ext']; rnd.shuffle(ext)
    pool = [('img', n) for n in ext] + [('3d', t) for t in OBJ3]; rnd.shuffle(pool)
    moons = [x['n'] for x in LIB if x['kind'] == 'moon']; MOON = 'nasa_201012210001HQ' if 'nasa_201012210001HQ' in BYN else moons[0]
    ip = [0]
    def nxt():
        it = pool[ip[0] % len(pool)]; ip[0] += 1; return it
    pwc = ['robert-edit', 'btb-ep2', 'iman-edit', 'luke-edit', 'stream-bg', 'level-complex', 'robert-edit', 'iman-luxury', 'luke-edit', 'btb-ep2']; ipw = [0]; ipair = [0]
    shots = []; cues = []
    def add(a, b, **kw):
        sh = dict(type='img', t0=a, t1=b, seed=rnd.randrange(1 << 30)); sh.update(kw); shots.append(sh); return sh
    def flash(a, b, tags):
        k, n = nxt(); add(a, b, src=k, n=n, tags=tags, off=rnd.randrange(16))
    def seq(t, units, kinds, tags):
        out = []
        for u, kd in zip(units, kinds):
            t2 = t + u * S16; a, b = ft(t), ft(t2)
            if b <= a: t = t2; continue
            out.append((a, b, kd)); t = t2
        return out, t
    # 0-2.2 s computer
    shots.append(dict(type='crt', t0=0.0, t1=T0, lines=(['> load raw_footage/*', '> edit --everything', '> make them stop scrolling_'] if V == 'A' else ['> make it look good_', '> make it look better_'])))
    cues += [('typing', 0.22, 1.2, -13), ('typing', 1.05, 0.9, -15), ('tv_off', T0 - 0.12, -15)]
    if V == 'A':
        def burst(t, n_groups, intro, decel=()):
            units = [1 / 3] * intro; kinds = ['f'] * intro
            for g in range(n_groups):
                units += [2, 1 / 3, 1 / 3, 1 / 3, 0.5, 2, 1 / 3, 1 / 3, 0.5]; kinds += ['p', 'f', 'f', 'f', 'f', 's', 'f', 'f', 'f']
            units += list(decel); kinds += ['d'] * len(decel)
            return seq(t, units, kinds, 'A')
        def fill(lst):
            for gi, (a, b, kd) in enumerate(lst):
                if kd in ('s', 'p'):
                    if kd == 'p' or rnd.random() < 0.25:          # POWER showcase: a moving clip, edited on screen
                        if ipair[0] < 7 and rnd.random() < 0.4:
                            raw, pw = PAIRS[ipair[0] % len(PAIRS)]; ipair[0] += 1
                            add(a, b, type='pair', raw=raw, pw=pw, start=rnd.randrange(20, 300), act='wipe')
                        else:
                            c = pwc[ipw[0] % len(pwc)]; ipw[0] += 1; w0, w1 = PW[c][0]
                            add(a, b, type='power', clip=c, start=rnd.randrange(w0 + 1, max(w0 + 2, w1 - 14)), act=rnd.choice(['track', 'caption_t', 'crop', 'punch', 'scrub', 'cut']))
                    else:
                        k, n = nxt(); add(a, b, src=k, n=n, tags='A', off=rnd.randrange(16), act=rnd.choice(['wipe', 'caption', 'crop', 'track', 'keys', 'scrub', 'punch']))
                    cues.append(('tick', a, rnd.uniform(-22, -15)))
                else:
                    flash(a, b, 'A')
                    if rnd.random() < 0.35: cues.append(('tick', a, rnd.uniform(-28, -20)))
        b1, e1 = burst(T0, 5, 9); fill(b1)
        br1 = (ft(T0 + 36 * S16), ft(T0 + 44 * S16))
        # trim/extend the burst to land exactly on the breath
        shots[-1]['t1'] = br1[0]
        add(br1[0], br1[1], type='live', raw='iman-raw', pw='level-complex', start=10); cues += [('impact_deep', br1[0], -12), ('shutter', br1[0] + 5 / 30, -16), ('shutter', br1[0] + 14 / 30, -18)]
        b2, e2 = burst(br1[1], 4, 9); fill(b2); br2 = (ft(br1[1] + 32 * S16), ft(br1[1] + 40 * S16)); shots[-1]['t1'] = br2[0]
        add(br2[0], br2[1], type='live', raw='robert-raw', pw='robert-edit', start=120); cues += [('impact_deep', br2[0], -12), ('shutter', br2[0] + 5 / 30, -16), ('shutter', br2[0] + 14 / 30, -18)]
        b3, e3 = burst(br2[1], 7, 18, decel=(2, 3, 4, 6)); fill(b3); end3 = ft(br2[1] + 60 * S16); shots[-1]['t1'] = end3
        for s in shots:
            if s['t0'] >= br2[1] and s['t1'] > end3: s['t1'] = end3
        shots[:] = [s for s in shots if s['t1'] > s['t0']]
        mo = (end3, ft(end3 + 16 * S16)); add(mo[0], mo[1], type='moon', n=MOON); cues += [('impact_deep', mo[0], -9), ('dust_gust', mo[1] - 0.45, -15), ('whoosh_fast', mo[1] - 0.25, -16)]
        ro = ft(mo[1] + 0.12); add(mo[1], ro, type='black')
        add(ro, ft(ro + 1.25), type='text', txt='Raw in. POWER out.', bg='k', key='POWER'); cues.append(('impact_punch', ro, -12))
        wd = ft(ro + 1.25 + 0.15); add(ft(ro + 1.25), wd, type='black')
        add(wd, ft(wd + 3.6), type='word'); cues += [('glass_ring', wd, -16), ('impact_deep', wd, -14)]
        sb = ft(wd + 3.6); add(sb, ft(sb + 3.9), type='search'); cues += [('typing', sb + 0.32, 1.45, -13), ('click', sb + 2.25, -10)]
        D = ft(sb + 3.9); music = dict(full=T0, stop=None, fade_end=D)
    else:
        units = [1] * 4 + [0.5] * 40 + [1 / 3] * 134; total = sum(units)
        lst, t_end = seq(T0, units, ['f'] * len(units), 'B')
        moon_at = {10, 60, 140}
        for j, (a, b, kd) in enumerate(lst):
            if j in moon_at: add(a, b, src='img', n=MOON, tags='B', off=0)
            else: flash(a, b, 'B')
            if j % 3 == 0 and j < 60: cues.append(('tick', a, rnd.uniform(-27, -19)))
        stop = lst[-1][1]
        cues.append(('riser', stop, -13))
        c1 = (ft(stop + 0.25), ft(stop + 1.15)); c2 = (ft(c1[1] + 0.15), ft(c1[1] + 0.15 + 1.6)); c3 = (ft(c2[1] + 0.12), ft(c2[1] + 0.12 + 0.95))
        add(stop, c1[0], type='black'); add(*c1, type='text', txt='Beautiful.', bg='k'); add(c1[1], c2[0], type='black')
        add(*c2, type='text', txt='Name one thing\nyou just saw.', bg='k', grid=0.6); add(c2[1], c3[0], type='black'); add(*c3, type='text', txt='Exactly.', bg='k')
        m0 = ft(c3[1] + 0.2); add(c3[1], m0, type='black')
        AP = json.load(open(ROOT + '/production/apollo.json'))
        ap0 = ft(m0 + 1.1); words = [(w, ap0 + s) for w, s in AP['film_words']]; mo_end = ft(ap0 + AP['dur'] + 0.15)
        add(m0, ft(mo_end + 1.7), type='moonhold', n=MOON, words=words, line=('Everyone has seen the moon.', m0 + 0.15, ap0 - 0.1),
            after=[('Same image.', mo_end, mo_end + 0.8), ('Now it means something.', mo_end + 0.8, mo_end + 1.7)])
        cues.append(('apollo', ap0, 0))
        br = ft(mo_end + 1.7)
        add(br, ft(br + 1.1), type='bridge_raw', clip='iman-raw', start=10, line='Same with your footage.')
        bp = ft(br + 1.1); add(bp, ft(bp + 1.75), type='bridge_pw', clip='level-complex', start=30, lines=[("It's not the visuals.", 0, 0.85), ("It's what they make you feel.", 0.85, 1.75)])
        cues.append(('clip_audio', bp, 1.75, 30 / 30)); cues.append(('shutter', bp, -14))
        r0 = ft(bp + 1.75)
        pts = ['Visuals get seen.', 'Meaning gets\nremembered.', "We don't make\nvisual hooks.", 'We make the reason\nthey stay.']
        t = r0
        for i, (s, d) in enumerate(zip(pts, [2, 2, 2, 3])):
            t2 = ft(t + d * BEAT); add(ft(t), t2, type='text', txt=s, bg='w' if i % 2 == 0 else 'k'); cues.append(('impact_punch', t, -8 if i == 0 else -13)); t = t2
        wd = ft(t + 0.15); add(ft(t), wd, type='black')
        add(wd, ft(wd + 2.1), type='word'); cues += [('glass_ring', wd, -16), ('impact_deep', wd, -14)]
        sb = ft(wd + 2.1); add(sb, ft(sb + 2.75), type='search'); cues += [('typing', sb + 0.32, 1.45, -13), ('click', sb + 2.25, -10)]
        D = ft(sb + 2.75); music = dict(full=T0, stop=stop, resume=r0, fade_end=D, keep=[(ap0, ap0 + AP['dur'] + 0.2), (bp, bp + 1.75)])
    shots.sort(key=lambda s: (s['t0'], s['type'] != 'black'))
    nimg = sum(1 for s in shots if s['type'] in ('img', 'power', 'pair'))
    uniq = len({s.get('n') or s.get('clip') or s.get('pw') for s in shots if s['type'] in ('img', 'power', 'pair')})
    return dict(V=V, D=D, shots=shots, cues=cues, music=music, stats=dict(barrage_shots=nimg, unique=uniq,
                power=sum(1 for s in shots if s['type'] in ('power', 'pair')), pairs=sum(1 for s in shots if s['type'] == 'pair')))

# ---------------------------------------------------------------- drawing helpers
def luma(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
_grain = {}
def finish(img, i, amt=5):
    W, H = img.size; key = (W, H, i % 5)
    if key not in _grain:
        r = np.random.default_rng(i % 5); _grain[key] = np.repeat(np.repeat((r.standard_normal((H // 2, W // 2, 1)) * amt).astype(np.float32), 2, 0), 2, 1)
    a = np.asarray(img.convert('RGB')).astype(np.float32) + _grain[key]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def glitch(img, seed, strength=1.0, kind='tear'):
    r = random.Random(seed); a = np.asarray(img.convert('RGB')).copy(); H, W, _ = a.shape
    if kind in ('tear', 'rgb'):
        for _ in range(int(6 * strength) + 2):
            y = r.randrange(0, H - 10); h = r.randrange(6, max(8, H // 10)); dx = int(r.choice([-1, 1]) * r.randrange(20, int(W * 0.12 * strength) + 22))
            a[y:y + h] = np.roll(a[y:y + h], dx, axis=1)
    o = int(7 * strength) + 2
    a[:, :, 0] = np.roll(a[:, :, 0], o, 1); a[:, :, 2] = np.roll(a[:, :, 2], -o, 1)
    if kind in ('tear', 'sort'):        # pixel-sort tear: smear a band from a seed column
        for _ in range(2 if kind == 'sort' else 1):
            y = r.randrange(0, H - 40); h = r.randrange(H // 20, H // 6); x = r.randrange(W // 6, W // 2)
            a[y:y + h, x:] = (a[y:y + h, x:x + 1].astype(np.float32) * 0.6 + a[y:y + h, x:] * 0.4).astype(np.uint8)
    return Image.fromarray(a)
def datamosh(cur, prev, seed):
    r = random.Random(seed); a = np.asarray(cur.convert('RGB')).copy(); b = np.asarray(prev.convert('RGB')); H, W, _ = a.shape; bs = 48
    for _ in range(int(W * H / bs / bs * 0.35)):
        x = r.randrange(0, W - bs); y = r.randrange(0, H - bs); dx = r.randrange(-30, 30); dy = r.randrange(-12, 12)
        xs = min(max(0, x + dx), W - bs); ys = min(max(0, y + dy), H - bs); a[y:y + bs, x:x + bs] = b[ys:ys + bs, xs:xs + bs]
    return Image.fromarray(a)
def textcol(bgc): return (24, 24, 26) if luma(bgc) > 128 else (226, 228, 230)
def paste_cut(cv, im, cx, cy, s, shadow=True):
    w, h = max(1, int(im.width * s)), max(1, int(im.height * s)); o = im.resize((w, h), Image.BILINEAR); x, y = int(cx - w / 2), int(cy - h / 2)
    if shadow:                                   # soft contact shadow under the object
        sh = Image.new('L', (int(w * 1.1), int(h * 0.16) + 2), 0); d = ImageDraw.Draw(sh); d.ellipse([w * 0.12, 2, w * 0.98, h * 0.14], fill=110)
        sh = sh.filter(ImageFilter.GaussianBlur(max(4, h * 0.035))); cv.paste((150, 150, 150), (x - int(w * 0.05), y + h - int(h * 0.08)), sh)
    cv.paste(o, (x, y), o); return (x, y, x + w, y + h)
def cover(im, W, H, z=1.0, dx=0.0, dy=0.0):
    s = max(W / im.width, H / im.height) * z; w, h = int(im.width * s), int(im.height * s); o = im.resize((w, h), Image.BILINEAR)
    x = int((W - w) / 2 + dx * (w - W) / 2); y = int((H - h) / 2 + dy * (h - H) / 2); cv = Image.new('RGB', (W, H)); cv.paste(o, (x, y)); return cv
def contain_box(im, bw, bh): return min(bw / im.width, bh / im.height)
def log_look(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255; g = a.mean(2, keepdims=True); a = g + (a - g) * 0.35; a = 0.18 + a * 0.62
    return Image.fromarray((a * 255).astype(np.uint8))
def centered(d, W, y, s, f, fill, spacing=0):
    if spacing:
        tw = sum(d.textlength(c, font=f) for c in s) + spacing * (len(s) - 1); x = (W - tw) / 2
        for c in s: d.text((x, y), c, font=f, fill=fill); x += d.textlength(c, font=f) + spacing
        return x
    tw = d.textlength(s, font=f); d.text(((W - tw) / 2, y), s, font=f, fill=fill)

class Ctx:
    def __init__(s, W, H): s.W, s.H = W, H; s.v = H > W; s.u = 1.0 if W > H else 1.0
    def safe(s, x, y, w=300, h=60):
        if s.v: y = min(max(y, 236), s.H - 440 - h)
        return max(24, min(x, s.W - w - 24)), max(24, min(y, s.H - h - 24))
def ann_size(c): return 30 if c.v else 19

def tags_A(c, d, sh, t, box, bgc):
    r = random.Random(sh['seed']); tc = textcol(bgc); fs = ann_size(c); f = font(MONO, fs); fb = font(MONOB, fs); x0, y0, x1, y1 = box
    grn = (30, 170, 90) if luma(bgc) > 128 else (90, 255, 150)
    fr = int(t * 24) + 300; tcs = f'00:00:{int(t + 10):02d}:{fr % 24:02d}'
    x, y = c.safe(x0 if r.random() < 0.5 else x1 - 10 * fs, y0 - 2.6 * fs if r.random() < 0.6 else y1 + 0.6 * fs, 12 * fs, 2.4 * fs)
    d.text((x, y), f'{tcs}\nFRAME {fr:05d}', font=f, fill=tc, spacing=3)
    tg = r.sample(A_TAGS, 2); x, y = c.safe(r.choice([x1 + fs, x0 - 14 * fs, c.W * 0.06, c.W * 0.7]), r.uniform(0.25, 0.7) * c.H, 14 * fs, 2.4 * fs)
    d.text((x, y), tg[0], font=fb, fill=tc); d.text((x, y + fs * 1.3), tg[1], font=f, fill=grn)
    return tc, grn

def act_overlay(c, cv, sh, t, box, bgc, im_full=None):
    """the edit actually happening: returns the canvas with the action drawn for progress p."""
    p = (t - sh['t0']) / max(1e-3, sh['t1'] - sh['t0']); act = sh.get('act'); d = ImageDraw.Draw(cv); tc = textcol(bgc); fs = ann_size(c)
    f = font(MONOB, fs); x0, y0, x1, y1 = [int(v) for v in box]; W, H = c.W, c.H
    if act == 'wipe' and sh['type'] != 'pair':
        xw = int(x0 + (x1 - x0) * eout(p * 1.15)); reg = cv.crop((xw, y0, x1, y1))
        if reg.width > 2: cv.paste(log_look(reg), (xw, y0))
        d = ImageDraw.Draw(cv); d.line([(xw, y0 - 12), (xw, y1 + 12)], fill=YEL, width=3); d.text((min(xw + 8, W - 14 * fs), y0 - 1.6 * fs), 'LOG → REC709', font=f, fill=tc)
    elif act == 'caption':
        words = STAMPS[sh['seed'] % len(STAMPS)].split(); n = min(len(words), int(p * (len(words) + 1.5)) + 1)
        fsz = 64 if not c.v else 74; F = font(MONT, fsz, 800); y = (y1 - fsz * 1.6) if not c.v else min(y1 + 30, H - 560)
        line = ' '.join(words[:n]); tw = d.textlength(line, font=F); x = (W - tw) / 2
        for i, w in enumerate(words[:n]):
            age = p * (len(words) + 1.5) - i; sc = 1 + 0.5 * max(0, 1 - age * 2.5)
            col = YEL if i == len(words) - 1 else (255, 255, 255)
            Fw = font(MONT, fsz * sc, 800); ww = d.textlength(w + ' ', font=F)
            d.text((x - (sc - 1) * ww * 0.3 + 3, y - (sc - 1) * fsz * 0.4 + 4), w, font=Fw, fill=(0, 0, 0)); d.text((x - (sc - 1) * ww * 0.3, y - (sc - 1) * fsz * 0.4), w, font=Fw, fill=col); x += ww
        d.text((x0, y1 + 0.6 * fs if not c.v else y0 - 2 * fs), 'CAPTION TRACK 02 / WORD ' + str(n), font=f, fill=tc)
    elif act == 'crop':
        k = eout(p * 1.6); bh = (y1 - y0); tw = bh * 9 / 16; cw = (x1 - x0) * (1 - k) + tw * k; cx = (x0 + x1) / 2
        ov = Image.new('L', (W, H), 0); dd = ImageDraw.Draw(ov); dd.rectangle([x0, y0, x1, y1], fill=int(150 * k)); dd.rectangle([cx - cw / 2, y0, cx + cw / 2, y1], fill=0)
        cv.paste((0, 0, 0), (0, 0), ov); d = ImageDraw.Draw(cv)
        d.rectangle([cx - cw / 2, y0, cx + cw / 2, y1], outline=YEL, width=3)
        for (ax, ay, sx, sy) in ((cx - cw / 2, y0, 1, 1), (cx + cw / 2, y0, -1, 1), (cx - cw / 2, y1, 1, -1), (cx + cw / 2, y1, -1, -1)):
            d.line([(ax, ay + sy * 26), (ax, ay), (ax + sx * 26, ay)], fill=YEL, width=6)
        d.text((cx - cw / 2, y0 - 1.6 * fs), 'REFRAME 9:16', font=f, fill=tc)
    elif act in ('track', 'track_face'):
        fx, fy = sh.get('focus', (0.5, 0.45)); tx = x0 + (x1 - x0) * fx; ty = y0 + (y1 - y0) * fy
        s0 = min(x1 - x0, y1 - y0) * 0.45; s1 = min(x1 - x0, y1 - y0) * 0.14; k = eout(p * 2.2); s = s0 * (1 - k) + s1 * k
        grn = (90, 255, 150); d.rectangle([tx - s, ty - s, tx + s, ty + s], outline=grn, width=3)
        d.line([(tx - 10, ty), (tx + 10, ty)], fill=grn, width=2); d.line([(tx, ty - 10), (tx, ty + 10)], fill=grn, width=2)
        d.text((tx - s, ty - s - 1.5 * fs), 'TRACK 01  ' + ('LOCKED' if k > 0.95 else f'{0.6 + 0.39 * k:.2f}'), font=f, fill=grn)
    elif act == 'keys':
        yb = min(y1 + 34, H - (470 if c.v else 70)); xa, xb = max(x0, 50), min(x1, W - 50); n = 5
        xs = np.linspace(xa, xb, 80); ys = yb - 46 * np.sin(np.linspace(0, math.pi, 80)) ** 2
        d.line(list(zip(xs, ys)), fill=tc, width=2)
        for q in range(n):
            land = q / n * 0.6; age = (p - land) / 0.12
            if age < 0: continue
            X = xs[int(q / (n - 1) * 79)]; Y = ys[int(q / (n - 1) * 79)] - 60 * max(0, 1 - age); sz = 9
            d.polygon([(X, Y - sz), (X + sz, Y), (X, Y + sz), (X - sz, Y)], fill=RED)
        d.text((xa, yb + 14), 'EASE IN / OUT  ·  5 KEYS', font=f, fill=tc)
    elif act == 'scrub':
        yb = min(y1 + 24, H - (460 if c.v else 56)); xa, xb = max(x0, 40), min(x1, W - 40); rr = random.Random(sh['seed']); xx = xa
        while xx < xb:
            w = rr.randrange(30, 150); col = rr.choice([(70, 110, 220), RED, YEL, (60, 60, 60), (140, 140, 140)]); d.rectangle([xx, yb, min(xx + w - 3, xb), yb + 16], fill=col); xx += w
        ph = xa + (xb - xa) * ((p * 1.6) % 1); d.line([(ph, yb - 12), (ph, yb + 28)], fill=RED, width=3); d.polygon([(ph - 7, yb - 14), (ph + 7, yb - 14), (ph, yb - 6)], fill=RED)
        d.text((xa, yb + 24), f'00:00:{int(t + 10):02d}:{int(p * 24):02d}  SCRUB', font=f, fill=tc)
    elif act == 'punch':
        pass
    return cv

def draw_img(c, sh, t, i, V):
    W, H = c.W, c.H; p = (t - sh['t0']) / max(1e-3, sh['t1'] - sh['t0']); r = random.Random(sh['seed']); k = int(round((t - sh['t0']) * FPS))
    z = 1.0 + 0.06 * p; dr = r.uniform(-1, 1) * 0.03 * p; rot = r.uniform(-1.2, 1.2) * p
    if sh.get('act') == 'punch' and p > 0.45: z *= 1.16
    if sh['src'] == '3d':
        im = obj_frame(sh['n'], sh['off'] + k); bgc = BLACK if sh['n'].endswith('_k') else WHITE
        if c.v:
            cv = cover(im, W, H, z * 1.05, dr, 0); box = (W * 0.08, H * 0.3, W * 0.92, H * 0.7)
        else: cv = cover(im, W, H, z, dr, 0); box = (W * 0.18, H * 0.14, W * 0.82, H * 0.86)
    else:
        meta = BYN[sh['n']]; im = lib_img(sh['n']); mode = meta['mode']
        if mode == 'cut':
            bgc = WHITE; cv = Image.new('RGB', (W, H), bgc)
            if c.v and r.random() < 0.3 and sh['type'] == 'img':        # two stacked objects
                other = lib_img(r.choice([x['n'] for x in LIB if x['mode'] == 'cut']))
                s1 = contain_box(im, W * 0.78, H * 0.26) * z; b1 = paste_cut(cv, im, W / 2 + dr * W, H * 0.33, s1)
                s2 = contain_box(other, W * 0.78, H * 0.26) * z; paste_cut(cv, other, W / 2 - dr * W, H * 0.62, s2); box = b1
            else:
                bw, bh = (W * 0.86, H * 0.5) if c.v else (W * 0.6, H * 0.74)
                s = contain_box(im, bw, bh) * z; box = paste_cut(cv, im, W / 2 + dr * W, H * (0.46 if c.v else 0.5), s)
            if abs(rot) > 0.05: cv = cv.rotate(rot, resample=Image.BILINEAR, fillcolor=bgc)
        elif mode == 'space':
            bgc = BLACK; asp = im.width / im.height
            if abs(math.log(asp / (W / H))) < 0.5 or (c.v and asp < 1.2): cv = cover(im, W, H, z * 1.02, dr, 0); box = (W * 0.15, H * 0.2, W * 0.85, H * 0.8)
            else:
                cv = Image.new('RGB', (W, H), bgc); s = contain_box(im, W * (0.95 if c.v else 0.8), H * (0.5 if c.v else 0.8)) * z
                w, h = int(im.width * s), int(im.height * s); x, y = int((W - w) / 2 + dr * W), int((H - h) / 2); cv.paste(im.resize((w, h), Image.BILINEAR), (x, y)); box = (x, y, x + w, y + h)
        elif mode == 'paper':
            bgc = WHITE; cv = Image.new('RGB', (W, H), bgc); s = contain_box(im, W * (0.92 if c.v else 0.8), H * (0.55 if c.v else 0.84)) * z
            w, h = int(im.width * s), int(im.height * s); x, y = int((W - w) / 2 + dr * W * 0.5), int((H - h) / 2); cv.paste(im.resize((w, h), Image.BILINEAR), (x, y)); box = (x, y, x + w, y + h)
        else:                                                         # photo: full bleed or editorial inset on white
            if r.random() < 0.55 and not c.v or (c.v and r.random() < 0.5):
                cv = cover(im, W, H, z * 1.03, dr * 3, 0); bgc = tuple(int(v) for v in np.asarray(cv.resize((16, 9))).reshape(-1, 3).mean(0)); box = (W * 0.12, H * 0.16, W * 0.88, H * 0.84)
            else:
                bgc = WHITE; cv = Image.new('RGB', (W, H), bgc); s = contain_box(im, W * (0.9 if c.v else 0.66), H * (0.46 if c.v else 0.7)) * z
                w, h = int(im.width * s), int(im.height * s); x, y = int((W - w) / 2 + dr * W * 0.5), int((H - h) / 2); cv.paste(im.resize((w, h), Image.BILINEAR), (x, y)); box = (x, y, x + w, y + h)
    sh = dict(sh); sh.setdefault('focus', (0.5, 0.42))
    cv = act_overlay(c, cv, sh, t, box, bgc)
    d = ImageDraw.Draw(cv)
    if V == 'A': tags_A(c, d, sh, t, box, bgc)
    else: tags_B(c, d, sh, t, box, bgc, k)
    return cv, bgc

def tags_B(c, d, sh, t, box, bgc, k):
    r = random.Random(sh['seed']); tc = textcol(bgc); W, H = c.W, c.H
    base = 34 if c.v else 22
    for q, tg in enumerate(r.sample(B_TAGS, r.choice([2, 3, 3]))):
        if r.random() < 0.25 and (int(t * 30) % 2): continue
        fsz = base * r.choice([1.0, 1.15, 1.3]); fb = font(MONOB, fsz)
        x, y = c.safe(r.uniform(0.05, 0.75) * W, r.uniform(0.1, 0.85) * H, 9 * fsz, 1.6 * fsz)
        bb = d.textbbox((x, y), tg, font=fb)
        if r.random() < 0.45: d.rectangle([bb[0] - 8, bb[1] - 5, bb[2] + 8, bb[3] + 5], fill=tc); d.text((x, y), tg, font=fb, fill=(255, 255, 255) if luma(tc) < 128 else (10, 10, 10))
        else: d.text((x, y), tg, font=fb, fill=tc)

def pileup(c, cv, t, stop):
    """the last 2.5 s before B's stop: checklist tags multiply and stay until the frame is clutter."""
    a = t - (stop - 2.5)
    if a <= 0: return cv
    d = ImageDraw.Draw(cv); n = int(4 + (a / 2.5) ** 1.6 * 150); base = 34 if c.v else 22
    for q in range(n):
        r = random.Random(q * 7919 + 3); tg = r.choice(B_TAGS); fsz = base * r.choice([0.9, 1.0, 1.2, 1.5, 2.0]); fb = font(MONOB, fsz)
        x, y = c.safe(r.uniform(0.0, 0.85) * c.W, r.uniform(0.05, 0.9) * c.H, 9 * fsz, 1.6 * fsz)
        inv = r.random() < 0.5; bb = d.textbbox((x, y), tg, font=fb)
        if inv: d.rectangle([bb[0] - 8, bb[1] - 5, bb[2] + 8, bb[3] + 5], fill=(10, 10, 10)); d.text((x, y), tg, font=fb, fill=(255, 255, 255))
        else: d.rectangle([bb[0] - 8, bb[1] - 5, bb[2] + 8, bb[3] + 5], fill=(255, 255, 255)); d.text((x, y), tg, font=fb, fill=(10, 10, 10))
    return cv

def vcrop(c, fr, fx=0.5):
    """9:16 layout: landscape clips are re-framed to 4:5 around the subject instead of shrinking."""
    if not c.v or fr.height >= fr.width: return fr
    w = int(fr.height * 4 / 5); x = int(min(max(0, fr.width * fx - w / 2), fr.width - w)); return fr.crop((x, 0, x + w, fr.height))
def framed_clip(c, fr, z=1.0, dx=0.0, bgc=WHITE, vertical_src=False):
    """POWER clip framed cleanly on the editorial page; returns canvas and box."""
    W, H = c.W, c.H; cv = Image.new('RGB', (W, H), bgc)
    if c.v: bw, bh = W * 0.88, H * 0.56
    else: bw, bh = (W * 0.36, H * 0.78) if vertical_src else (W * 0.64, H * 0.66)
    s = contain_box(fr, bw, bh) * z; w, h = int(fr.width * s), int(fr.height * s); x, y = int((W - w) / 2 + dx * W), int((H - h) / 2 - (40 if c.v else 0))
    cv.paste(fr.resize((w, h), Image.BILINEAR), (x, y)); d = ImageDraw.Draw(cv); d.rectangle([x - 1, y - 1, x + w, y + h], outline=textcol(bgc), width=1)
    return cv, (x, y, x + w, y + h)

def draw_power(c, sh, t, i):
    p = (t - sh['t0']) / max(1e-3, sh['t1'] - sh['t0']); k = int(round((t - sh['t0']) * FPS)); r = random.Random(sh['seed'])
    clip = sh['clip']; fi = sh['start'] + k
    if sh.get('act') == 'cut' and p > 0.5: fi += 45                     # jump cut
    fr = vcrop(c, clip_frame(clip, fi), PW[clip][1][0]); vs = fr.height > fr.width
    z = 1.0 + 0.05 * p; z *= 1.14 if sh.get('act') == 'punch' and p > 0.45 else 1.0
    bgc = WHITE if r.random() < 0.7 else BLACK
    cv, box = framed_clip(c, fr, z, 0, bgc, vs)
    sh2 = dict(sh); sh2['focus'] = PW[clip][1]
    if sh.get('act') == 'caption_t': sh2['act'] = 'caption'
    cv = act_overlay(c, cv, sh2, t, box, bgc)
    d = ImageDraw.Draw(cv); fs = ann_size(c); x0, y0, x1, y1 = box
    d.text((x0, y1 + 0.5 * fs), 'EDITED BY POWER' if clip not in ('level-complex', 'btb-ep2') else 'MOTION / POWER', font=font(MONOB, fs), fill=RED)
    d.text((max(x0, x1 - 11 * fs), y1 + 0.5 * fs), f'00:00:{int(t + 10):02d}:{k % 24:02d}', font=font(MONO, fs), fill=textcol(bgc))
    if sh.get('act') == 'cut' and abs(p - 0.5) < 0.12: d.text((x0, y0 - 1.6 * fs), 'CUT  ✂  DEAD AIR -0.8s', font=font(MONOB, fs), fill=textcol(bgc))
    return cv

def draw_pair(c, sh, t, i):
    """raw -> POWER wipe on the same moment."""
    p = (t - sh['t0']) / max(1e-3, sh['t1'] - sh['t0']); k = int(round((t - sh['t0']) * FPS))
    fx = PW.get(sh['pw'], ((0, 0), (0.5, 0.3)))[1][0]; kk = safe_idx(sh['pw'], sh['start'] + k); a = vcrop(c, clip_frame(sh['raw'], kk), fx); b = vcrop(c, clip_frame(sh['pw'], kk), fx); vs = a.height > a.width
    cv, box = framed_clip(c, a, 1.0 + 0.04 * p, 0, WHITE, vs); x0, y0, x1, y1 = box
    bb = b.resize((x1 - x0, y1 - y0), Image.BILINEAR); xw = int(x0 + (x1 - x0) * eout(p * 1.25))
    if xw > x0: cv.paste(bb.crop((0, 0, xw - x0, y1 - y0)), (x0, y0))
    d = ImageDraw.Draw(cv); d.line([(xw, y0 - 14), (xw, y1 + 14)], fill=YEL, width=4); fs = ann_size(c); F = font(MONOB, fs)
    d.text((x1 - 4 * fs, y1 + 0.5 * fs), 'RAW', font=F, fill=(30, 30, 30)); d.text((x0, y1 + 0.5 * fs), 'POWER', font=F, fill=RED)
    d.text((x0, y0 - 1.6 * fs), 'SAME FRAME  ·  RAW → POWER', font=font(MONO, fs), fill=(30, 30, 30))
    return cv

def draw_live(c, sh, t, i):
    """a breath: one raw frame gets edited in front of the viewer (cut, grade wipe, captions, punch) and becomes POWER's finished frame."""
    k = int(round((t - sh['t0']) * FPS)); n = int(round((sh['t1'] - sh['t0']) * FPS)); st = sh['start']
    fx = PW.get(sh['pw'], ((0, 0), (0.5, 0.3)))[1][0]; kk = safe_idx(sh['pw'], st + k + (24 if k >= 5 else 0)); raw = vcrop(c, clip_frame(sh['raw'], kk), fx); pw = vcrop(c, clip_frame(sh['pw'], kk), fx)
    W, H = c.W, c.H; fs = ann_size(c); F = font(MONOB, int(fs * 1.25)); f = font(MONO, fs)
    z = 1.0 + (0.1 if k >= 20 else 0.0) + 0.01 * k / n
    cv, box = framed_clip(c, raw, z, 0, WHITE, raw.height > raw.width); x0, y0, x1, y1 = box; d = ImageDraw.Draw(cv)
    stage = 'RAW'
    if k >= 5: stage = 'CUT'
    if k >= 7:
        stage = 'GRADE'; q = eout((k - 7) / 7); xw = int(x0 + (x1 - x0) * q)
        bb = pw.resize((x1 - x0, y1 - y0), Image.BILINEAR)
        if xw > x0: cv.paste(log_look(raw.resize((x1 - x0, y1 - y0))).crop((0, 0, 1, 1)).resize((1, 1)), (0, 0)) if False else None
        g = raw.resize((x1 - x0, y1 - y0), Image.BILINEAR); ga = np.asarray(g).astype(np.float32) / 255; ga = np.clip((ga - 0.06) * 1.18, 0, 1); ga = ga * ga * (3 - 2 * ga) * 0.5 + ga * 0.5
        gi = Image.fromarray((ga * 255).astype(np.uint8))
        if k < 14: cv.paste(gi.crop((0, 0, max(1, xw - x0), y1 - y0)), (x0, y0)); d = ImageDraw.Draw(cv); d.line([(xw, y0 - 12), (xw, y1 + 12)], fill=YEL, width=4)
        else: cv.paste(gi, (x0, y0))
    if k >= 14:
        stage = 'CAPTIONS'; d = ImageDraw.Draw(cv); yb = y1 + 1.8 * fs; xa = x0; nb = min(8, (k - 13))
        for q in range(nb): d.rectangle([xa + q * (x1 - x0) / 8, yb, xa + (q + 0.86) * (x1 - x0) / 8, yb + fs * 0.9], fill=YEL if q % 3 == 0 else (60, 60, 60))
        d.text((x0, yb + fs * 1.2), 'CAPTION TRACK', font=f, fill=(30, 30, 30))
    if k >= 20: stage = 'PUNCH IN'
    if k >= 23:
        stage = 'POWER'; cv2, box2 = framed_clip(c, pw, 1.0 + 0.01 * k / n, 0, WHITE, pw.height > pw.width); cv = cv2; x0, y0, x1, y1 = box2; d = ImageDraw.Draw(cv)
    if k in (5, 20, 23): cv = Image.blend(cv, Image.new('RGB', cv.size, (255, 255, 255)), 0.35); d = ImageDraw.Draw(cv)
    d.text((x0, y0 - 2.0 * fs), stage, font=F, fill=RED if stage == 'POWER' else (30, 30, 30))
    d.text((max(x0, x1 - 13 * fs), y0 - 1.7 * fs), f'LIVE EDIT  00:00:0{int(t) % 10}:{k:02d}', font=f, fill=(30, 30, 30))
    return cv

# ---------------------------------------------------------------- the computer
_crt = {}
def crt_frame(c, sh, t, i):
    tag = 'h' if not c.v else 'v'; k = min(65, int(t * FPS))
    base = Image.open(f'{D3}/crt_{tag}/{k:02d}.png').convert('RGB'); mask = Image.open(f'{D3}/crtmask_{tag}/{k:02d}.png').convert('L')
    m = np.asarray(mask) > 128; ys, xs = np.where(m); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); sw, shh = int(x1 - x0 + 1), int(y1 - y0 + 1)
    scr = Image.new('RGB', (sw, shh), (8, 20, 12)); d = ImageDraw.Draw(scr); ml = max(len(x) for x in sh['lines']); f = font(MONO, max(10, min(shh / 11.5, sw * 0.86 / (ml * 0.6))))
    y = shh * 0.12
    for li, L in enumerate(sh['lines']):
        st = 0.25 + li * 0.62
        if t < st: break
        n = min(len(L), int((t - st) / 0.46 * len(L)) + 1); txt = L[:n]
        if li == len(sh['lines']) - 1 and n == len(L) and L.endswith('_'): txt = L[:-1] + ('_' if int(t * 4) % 2 else ' ')
        d.text((sw * 0.07, y), txt, font=f, fill=(110, 255, 150)); y += shh / 7.5
    a = np.asarray(scr).astype(np.float32)
    # barrel distortion
    yy, xx = np.mgrid[0:shh, 0:sw].astype(np.float32); nx = (xx / sw - 0.5) * 2; ny = (yy / shh - 0.5) * 2; r2 = nx * nx + ny * ny; kk = 1 + 0.09 * r2
    sx = np.clip(((nx / kk) / 2 + 0.5) * sw, 0, sw - 1).astype(int); sy = np.clip(((ny / kk) / 2 + 0.5) * shh, 0, shh - 1).astype(int); a = a[sy, sx]
    a[::3] *= 0.62; vig = 1 - 0.45 * r2[..., None] ** 1.5; a *= np.clip(vig, 0.3, 1)
    glow = np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(float(shh) / 60))).astype(np.float32)
    a = np.clip(a + glow * 0.6 + 10, 0, 255)
    b = np.asarray(base).astype(np.float32); reg = b[y0:y1 + 1, x0:x1 + 1]; mm = m[y0:y1 + 1, x0:x1 + 1][..., None]
    refl = reg * 0.25                                    # keep a little of the glass reflection
    b[y0:y1 + 1, x0:x1 + 1] = np.where(mm, np.clip(a + refl, 0, 255), reg)
    cv = Image.fromarray(b.astype(np.uint8))
    if t > sh['t1'] - 0.27: cv = glitch(cv, int(t * 100), 1.2)
    elif 1.25 < t < 1.31: cv = glitch(cv, 5, 0.4, 'rgb')
    return cv

def moon_img(c, n, zoom):
    im = lib_img(n).convert('RGB'); key = ('mooncx', n)
    if key not in _ic:
        a = np.asarray(im); g = a.mean(2) > 40; ys, xs = np.where(g); _ic[key] = (xs.mean(), ys.mean(), max(xs.max() - xs.min(), ys.max() - ys.min()) / 2)
    cx, cy, rr = _ic[key]; W, H = c.W, c.H
    target = (H * 0.36 if not c.v else W * 0.42) * zoom; s = target / rr
    im2 = im.resize((int(im.width * s), int(im.height * s)), Image.BICUBIC)
    cv = Image.new('RGB', (W, H), (0, 0, 0)); cv.paste(im2, (int(W / 2 - cx * s), int(H / 2 - cy * s - (80 if c.v else 0)))); return cv

def bigtext(c, s, bg, p, key=None, behind=None):
    W, H = c.W, c.H; bgc = (0, 0, 0) if bg == 'k' else (255, 255, 255); fc = (255, 255, 255) if bg == 'k' else (0, 0, 0)
    cv = behind if behind is not None else Image.new('RGB', (W, H), bgc); d = ImageDraw.Draw(cv)
    size = 132 if not c.v else 108; L = s.split('\n'); f = font(MONT, size, 800)
    while max(d.textlength(x, font=f) for x in L) > W * 0.86: size -= 6; f = font(MONT, size, 800)
    lh = size * 1.12; y = H / 2 - lh * len(L) / 2 - (60 if c.v else 0)
    for x in L:
        if key and key in x:
            pre, post = x.split(key, 1); tw = d.textlength(x, font=f); xx = (W - tw) / 2
            d.text((xx, y), pre, font=f, fill=fc); xx += d.textlength(pre, font=f); d.text((xx, y), key, font=f, fill=RED); xx += d.textlength(key, font=f); d.text((xx, y), post, font=f, fill=fc)
        else: centered(d, W, y, x, f, fc)
        y += lh
    sc = 1.0 + 0.035 * p
    return cv.resize((int(W * sc), int(H * sc)), Image.BICUBIC).crop((int(W * (sc - 1) / 2), int(H * (sc - 1) / 2), int(W * (sc - 1) / 2) + W, int(H * (sc - 1) / 2) + H))

def grid_behind(c, plan):
    """frozen grid of barrage images, blurred and greyed."""
    key = ('grid', c.W)
    if key in _ic: return _ic[key].copy()
    W, H = c.W, c.H; cols, rows = (4, 4) if not c.v else (3, 5); cv = Image.new('RGB', (W, H), (0, 0, 0))
    imgs = [s for s in plan['shots'] if s['type'] == 'img'][5::9][:cols * rows]
    for q, s in enumerate(imgs):
        if s['src'] == '3d': im = obj_frame(s['n'], 0)
        else: im = lib_img(s['n']).convert('RGB')
        cw, ch = W // cols, H // rows; tile = cover(im, cw - 6, ch - 6); cv.paste(tile, ((q % cols) * cw + 3, (q // cols) * ch + 3))
    g = ImageOps.grayscale(cv).convert('RGB').filter(ImageFilter.GaussianBlur(9)); g = Image.blend(g, Image.new('RGB', (W, H)), 0.45)
    _ic[key] = g; return g.copy()

def wordmark(c, t):
    W, H = c.W, c.H; cv = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(cv)
    f = font(MONT, 58 if not c.v else 72, 600); sp = 22; yc = H / 2 - 40 - (80 if c.v else 0); a = min(1, t / 0.25)
    xe = centered(d, W, yc, 'POWER', f, tuple(int(255 * a) for _ in range(3)), spacing=sp)
    if t > 0.5: r = (9 if not c.v else 11) * min(1, (t - 0.5) / 0.12); d.ellipse([xe + 14 - r, yc + 47 - r, xe + 14 + r, yc + 47 + r], fill=RED)
    if t > 0.95: b = min(1, (t - 0.95) / 0.45); centered(d, W, yc + (100 if not c.v else 120), 'Content that commands attention.', font(MONT, 28 if not c.v else 40, 500), tuple(int(200 * b) for _ in range(3)))
    return cv

def search(c, t):
    W, H = c.W, c.H; cv = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(cv)
    if 'mark' not in _ic: _ic['mark'] = Image.open(LF + '/exports/logos/POWER-mark-red-transparent.png').convert('RGBA')
    ms = 104 if not c.v else 130; mk = _ic['mark'].resize((ms, ms), Image.LANCZOS)
    a = min(1, t / 0.25); bw = 760 if not c.v else 920; bh = 80 if not c.v else 104
    x0 = (W - bw) // 2; y0 = int(H / 2 - bh / 2 + (20 if not c.v else -60))
    mk2 = mk.copy(); mk2.putalpha(Image.fromarray((np.asarray(mk.split()[3]) * a).astype(np.uint8))); cv.paste(mk2, ((W - ms) // 2, y0 - ms - 50), mk2)
    w = int(bw * (0.2 + 0.8 * min(1, t / 0.28) ** 0.5)); xx = (W - w) // 2
    d.rounded_rectangle([xx, y0, xx + w, y0 + bh], radius=bh // 2, fill=(246, 246, 246))
    if t > 0.28:
        cxm, cym, rr = x0 + bh * 0.55, y0 + bh / 2 - 3, bh * 0.16
        d.ellipse([cxm - rr, cym - rr, cxm + rr, cym + rr], outline=(120, 120, 120), width=3); d.line([(cxm + rr * 0.7, cym + rr * 0.7), (cxm + rr * 1.6, cym + rr * 1.6)], fill=(120, 120, 120), width=3)
        s = 'powerstudios.online'; n = max(0, min(len(s), int((t - 0.32) / 1.45 * len(s) + 0.999))) if t > 0.32 else 0
        f = font(MONT, 32 if not c.v else 42, 500); tx = x0 + bh * 1.0; ty = y0 + bh / 2 - (20 if not c.v else 26)
        d.text((tx, ty), s[:n], font=f, fill=(20, 20, 20)); cx = tx + d.textlength(s[:n], font=f) + 3
        if int(t * 2.4) % 2 == 0 or t < 1.8: d.line([(cx, y0 + bh * 0.25), (cx, y0 + bh * 0.75)], fill=RED, width=3)
        if t > 2.2:
            pr = min(1, (t - 2.2) / 0.15); bx0 = x0 + bw - bh * 1.7
            d.rounded_rectangle([bx0, y0 + 8, x0 + bw - 8, y0 + bh - 8], radius=(bh - 16) // 2, fill=RED if pr >= 1 else (240, 120, 130))
            fb = font(MONT, 24 if not c.v else 32, 700); d.text((bx0 + (bh * 1.7 - 8 - d.textlength('GO', font=fb)) / 2, y0 + bh / 2 - (15 if not c.v else 20)), 'GO', font=fb, fill=(255, 255, 255))
            rp = (t - 2.25) / 0.6
            if 0 < rp < 1: R = 20 + 90 * rp; cxr, cyr = bx0 + bh * 0.8, y0 + bh / 2; d.ellipse([cxr - R, cyr - R, cxr + R, cyr + R], outline=(255, 160, 170), width=max(1, int(4 * (1 - rp))))
    sc = 1.0 + 0.045 * min(1, t / 3.9)                    # slow continuous push so the card never sits dead
    return cv.resize((int(W * sc), int(H * sc)), Image.BICUBIC).crop((int(W * (sc - 1) / 2), int(H * (sc - 1) / 2), int(W * (sc - 1) / 2) + W, int(H * (sc - 1) / 2) + H))

def caption(c, d, words, t):
    W, H = c.W, c.H
    i2 = next((i for i, (w, s) in enumerate(words) if w.lower().startswith('one') and i > 2), len(words))
    first = [w for w, s in words[:i2] if t >= s]; second = [w for w, s in words[i2:] if t >= s]
    L = ' '.join(second) if second else ' '.join(first)
    if not L: return
    f = font(MONT, 62 if not c.v else 66, 700); y = H * (0.78 if not c.v else 0.64)
    parts = [L] if d.textlength(L, font=f) < W * 0.9 else [' '.join(L.split()[:len(L.split()) // 2]), ' '.join(L.split()[len(L.split()) // 2:])]
    for P in parts: centered(d, W, y, P, f, (255, 255, 255)); y += 80

def say(c, d, txt, y, size=66):
    f = font(MONT, size, 800); L = [txt]
    if d.textlength(txt, font=f) > c.W * 0.88: ws = txt.split(); L = [' '.join(ws[:len(ws) // 2]), ' '.join(ws[len(ws) // 2:])]
    for x in L:
        tw = d.textlength(x, font=f); xx = (c.W - tw) / 2; d.text((xx + 3, y + 3), x, font=f, fill=(0, 0, 0)); d.text((xx, y), x, font=f, fill=(255, 255, 255)); y += size * 1.25

ACCENT_EVERY = 4
def render_frame(plan, c, t, i):
    V = plan['V']; shots = [s for s in plan['shots'] if s['t0'] <= t + 1e-6 < s['t1']]
    if not shots: return Image.new('RGB', (c.W, c.H), (0, 0, 0))
    sh = shots[-1]; ty = sh['type']; W, H = c.W, c.H
    if ty == 'crt': return finish(crt_frame(c, sh, t, i), i, 4)
    if ty in ('img', 'power', 'pair'):
        if ty == 'img': cv, bgc = draw_img(c, sh, t, i, V)
        elif ty == 'power': cv = draw_power(c, sh, t, i)
        else: cv = draw_pair(c, sh, t, i)
        k = int(round((t - sh['t0']) * FPS))
        # micro-transitions on musical accents only (beats, not every cut)
        bt = (sh['t0'] - T0) / BEAT
        if k == 0 and abs(bt - round(bt)) < 0.02 and round(bt) % 2 == 0 and sh['t0'] > T0 + 0.1:
            kind = ['tear', 'rgb', 'sort', 'mosh'][int(round(bt) / 2) % 4]
            if kind == 'mosh':
                prev = [s for s in plan['shots'] if s['t1'] <= sh['t0'] + 1e-6 and s['type'] in ('img', 'power', 'pair')]
                if prev:
                    ps = prev[-1]; pt = max(ps['t0'], ps['t1'] - 1 / FPS)
                    pv = draw_img(c, ps, pt, i, V)[0] if ps['type'] == 'img' else draw_power(c, ps, pt, i) if ps['type'] == 'power' else draw_pair(c, ps, pt, i)
                    cv = datamosh(cv, pv, sh['seed'])
            else: cv = glitch(cv, sh['seed'], 0.7, kind)
        if V == 'B':
            stop = plan['music']['stop']
            if t > stop - 2.5: cv = pileup(c, cv, t, stop)
            if t > stop - 1.2:
                prev = [s for s in plan['shots'] if s['type'] == 'img' and s['t1'] <= sh['t0'] + 1e-6][-2:]
                for ps in prev: cv = Image.blend(cv, draw_img(c, ps, ps['t0'], i, V)[0], 0.25)
        return finish(cv, i, 5)
    if ty == 'live': return finish(draw_live(c, sh, t, i), i, 4)
    if ty == 'moon':
        p = (t - sh['t0']) / (sh['t1'] - sh['t0']); cv = moon_img(c, sh['n'], 0.92 + 0.12 * p); d = ImageDraw.Draw(cv); fs = ann_size(c)
        d.text(c.safe(40, 40, 400, 4 * fs), 'LUNAR ECLIPSE / NASA\nGRADE: REC709\n' + f'00:00:{int(t + 10):02d}:{int(t * 24) % 24:02d}', font=font(MONO, fs), fill=(190, 190, 190), spacing=4)
        if p > 0.8: cv = glitch(cv, int(t * 97), 0.5 + 2.6 * (p - 0.8) / 0.2)
        return finish(cv, i, 4)
    if ty == 'black': return Image.new('RGB', (W, H), (0, 0, 0))
    if ty == 'word': return wordmark(c, t - sh['t0'])
    if ty == 'search': return search(c, t - sh['t0'])
    if ty == 'text':
        p = (t - sh['t0']) / (sh['t1'] - sh['t0']); behind = None
        if sh.get('grid') and t - sh['t0'] < sh['grid']: behind = grid_behind(c, plan)
        return bigtext(c, sh['txt'], sh['bg'], p, sh.get('key'), behind)
    if ty == 'moonhold':
        cv = moon_img(c, sh['n'], 1.0); d = ImageDraw.Draw(cv); s, a, b = sh['line']; yb = H * (0.8 if not c.v else 0.64)
        if a <= t < b: say(c, d, s, yb)
        aft = [x for x in sh['after'] if x[1] <= t < x[2]]
        if aft: say(c, d, aft[0][0], yb)
        elif t >= sh['words'][0][1] and t < sh['after'][0][1]: caption(c, d, sh['words'], t)
        return finish(cv, i, 4)
    if ty in ('bridge_raw', 'bridge_pw'):
        k = int(round((t - sh['t0']) * FPS)); fr = clip_frame(sh['clip'], sh['start'] + k)
        if c.v: fr = vcrop(c, fr, 0.52)
        cv = cover(fr, W, H, 1.0 + (0.0 if ty == 'bridge_raw' else 0.04 * (t - sh['t0']))) if not c.v else framed_clip(c, fr, 1.0, 0, (0, 0, 0))[0]
        if c.v and ty == 'bridge_pw': cv = framed_clip(c, fr, 1.0 + 0.04 * (t - sh['t0']), 0, (0, 0, 0))[0]
        d = ImageDraw.Draw(cv); yb = H * (0.8 if not c.v else 0.7)
        if ty == 'bridge_raw':
            say(c, d, sh['line'], yb, 64 if not c.v else 64); fs = ann_size(c); d.text(c.safe(40, 40, 300, fs * 2), 'RAW', font=font(MONOB, fs), fill=(240, 240, 240))
        else:
            for s, a, b in sh['lines']:
                if a <= t - sh['t0'] < b: say(c, d, s, yb, 64)
            fs = ann_size(c); d.text(c.safe(40, 40, 300, fs * 2), 'POWER', font=font(MONOB, fs), fill=RED)
        return finish(cv, i, 4)
    return Image.new('RGB', (W, H), (0, 0, 0))

def plan_for(V):
    p = build(V); json.dump(p, open(f'{ROOT}/production/plan2_{V}.json', 'w'), indent=0); return p

if __name__ == '__main__':
    V, F = sys.argv[1], sys.argv[2]; A = sys.argv[3:]
    def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
    c = Ctx(*((1920, 1080) if F == 'h' else (1080, 1920)))
    plan = plan_for(V)
    if '--plan' in A: print('D', plan['D'], plan['stats']); sys.exit()
    if opt('--stills'):
        out = opt('--out', f'/dev/shm/glow/st2_{V}{F}'); os.makedirs(out, exist_ok=True)
        for t in [float(x) for x in opt('--stills').split(',')]: render_frame(plan, c, t, int(t * FPS)).save(f'{out}/{t:06.2f}.jpg', quality=88)
        sys.exit()
    out = f'/dev/shm/glow/out2/{V}{F}'; os.makedirs(out, exist_ok=True); NF = int(round(plan['D'] * FPS))
    from multiprocessing import Pool
    todo = [i for i in range(NF) if not os.path.exists(f'{out}/{i:05d}.jpg')]
    def job(i): render_frame(plan, c, i / FPS, i).save(f'{out}/{i:05d}.jpg', quality=90); return i
    with Pool(int(opt('--workers', 4))) as pool:
        for n, _ in enumerate(pool.imap_unordered(job, todo, chunksize=4)):
            if n % 200 == 0: print(f'  {V}{F} {n}/{len(todo)}', flush=True)
    print('frames', NF)
