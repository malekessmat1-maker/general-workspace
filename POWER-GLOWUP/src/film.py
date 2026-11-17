#!/usr/bin/env python3
"""POWER, two films in the reference's language. Every frame is a pure function of (version, format, t).
   A = "EVERYTHING, EDITED."   B = "Pretty isn't a hook."
usage: film.py A|B h|v [--plan] [--stills t1,t2] [--workers 4]
--plan writes production/plan_<V>.json (shots + sound cues) used by mix.py."""
import os, sys, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LF = ROOT + '/../POWER-LAUNCH-FILM'
LIB = '/dev/shm/glow/lib'; SEQ = '/dev/shm/glow/seq'
FPS = 30
BEAT = 0.4616; S16 = BEAT / 4          # music grid (130 BPM), film beat 0 = 2.2 s
T0 = 2.2
MONO = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf'
MONOB = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf'
MONT = LF + '/assets/typography/montserrat/Montserrat-VF.ttf'
_fc = {}
def font(path, size, wght=None):
    k = (path, size, wght)
    if k not in _fc:
        f = ImageFont.truetype(path, size)
        if wght: f.set_variation_by_axes([wght])
        _fc[k] = f
    return _fc[k]
LIBJ = json.load(open('/dev/shm/glow/lib.json'))
BYN = {x['n']: x for x in LIBJ}
_ic = {}
def limg(n):
    if n not in _ic:
        if len(_ic) > 60: _ic.clear()
        _ic[n] = Image.open(f'{LIB}/{n}.jpg').convert('RGB')
    return _ic[n]
def ft(t): return round(t * FPS) / FPS      # snap to frame

# ---------------------------------------------------------------- timelines
def sixteenths(start, units):
    out = []; t = start
    for u in units:
        t2 = t + u * S16; out.append((ft(t), ft(t2))); t = t2
    return out

A_TAGS = ['TRACKING', 'GRADE: LOG → REC709', 'CAPTION TRACK 02', 'RENDER 3D / PASS 04', 'MASK 03 / FEATHER 12', 'STABILIZE: ON', 'SPEED RAMP', 'B-ROLL / V2',
          'KEYFRAME', 'MOTION BLUR 180°', 'ROTO / 24 PTS', 'LUT: POWER_01', 'CUT ON BEAT', 'AUDIO SYNC ✓', 'SUBJECT LOCK', 'REFRAME 9:16', 'DENOISE', 'SHAPE LAYER 07',
          'EASE: 0.33 / 1.0', 'COLOR MATCH', 'SKY REPLACE', 'PARTICLES', 'CAMERA TRACK', 'MATCH CUT']
B_TAGS = ['4K ✓', 'COLOR ✓', 'TRANSITION ✓', 'TRENDING AUDIO ✓', '3D ✓', 'FILTER ✓', 'AESTHETIC ✓', 'SLOW MO ✓', 'GRAIN ✓', 'LUT ✓', 'GLOW ✓', 'SMOOTH ✓', 'CINEMATIC ✓', 'DRONE ✓', 'TEXTURE ✓']
CODE = ['clip.grade(lut="rec709")', 'track.add(kf, t=12.04)', 'cut --on beat --every 1/16', 'mask.feather = 12', 'render(pass="3d", spp=256)', 'captions.sync(words)',
        'reframe(9, 16, subject=lock)', 'ramp(speed=0.4, ease="out")', 'audio.duck(-8db, under=vo)', 'export --master --prores', 'stabilize(smooth=0.6)', 'blur.motion(angle=180)']

def build(V):
    rnd = random.Random(7 if V == 'A' else 11)
    pool_ext = [x['n'] for x in LIBJ if x['kind'] in ('ext', '3d')]
    pool_pw = [x['n'] for x in LIBJ if x['kind'] == 'power']
    moons = [x['n'] for x in LIBJ if x['kind'] == 'moon']
    rnd.shuffle(pool_ext); rnd.shuffle(pool_pw)
    ie = [0]; ip = [0]
    def nxt_ext():
        n = pool_ext[ie[0] % len(pool_ext)]; ie[0] += 1; return n
    def nxt_pw():
        n = pool_pw[ip[0] % len(pool_pw)]; ip[0] += 1; return n
    shots = []; cues = []
    def barrage(slots, power_every, tags, moon_at=()):
        k = 0; prev = None
        for j, (a, b) in enumerate(slots):
            if j in moon_at: n = moons[0] if j == moon_at[0] else moons[-1]
            elif power_every and k % power_every == power_every - 1: n = nxt_pw()
            else: n = nxt_ext()
            k += 1
            dbl = prev is not None and rnd.random() < 0.06            # the odd image twice, slightly shifted
            if dbl: n = prev
            sh = {'type': 'img', 't0': a, 't1': b, 'n': n, 'seed': rnd.randrange(1 << 30), 'dbl': dbl,
                  'glitch': rnd.random() < (0.16 if V == 'A' else 0.12), 'tags': tags}
            shots.append(sh); prev = n
            if sh['glitch']: cues.append(('whoosh_fast', a, -15))
    # 0-2.2 s: the vintage computer
    shots.append({'type': 'crt', 't0': 0.0, 't1': T0, 'lines': (['> load raw_footage/*', '> edit --everything', '> make them stop scrolling_'] if V == 'A'
                                                                else ['> make it look good_', '> make it look better_'])})
    cues += [('keyboard_typing', 0.25, -10), ('keyboard_typing', 1.05, -12), ('tv_off', T0 - 0.12, -14)]
    if V == 'A':
        b1 = sixteenths(T0, [0.5] * 8 + [1] * 20 + [2] * 4 + [4]);                         e1 = b1[-1][1]
        barrage(b1, 7, 'A')
        br1 = (e1, ft(e1 + 8 * S16)); shots.append({'type': 'breath', 't0': br1[0], 't1': br1[1], 'pair': ('iman-raw', 'level-complex')}); cues.append(('camera_shutter', br1[0], -12))
        b2 = sixteenths(br1[1], [0.5] * 12 + [1] * 18 + [2] * 4);                          e2 = b2[-1][1]
        barrage(b2, 7, 'A')
        br2 = (e2, ft(e2 + 8 * S16)); shots.append({'type': 'breath', 't0': br2[0], 't1': br2[1], 'pair': ('robert-raw', 'robert-edit')}); cues.append(('camera_shutter', br2[0], -12))
        b3 = sixteenths(br2[1], [0.5] * 30 + [1] * 25 + [2] * 6 + [3, 3, 2]);              e3 = b3[-1][1]
        barrage(b3, 7, 'A')
        mo = (e3, ft(e3 + 16 * S16)); shots.append({'type': 'moon', 't0': mo[0], 't1': mo[1], 'n': moons[0]}); cues += [('impact_deep', mo[0], -9), ('dust_gust', mo[1] - 0.45, -14)]
        wd = ft(mo[1] + 0.4)
        shots.append({'type': 'black', 't0': mo[1], 't1': wd})
        shots.append({'type': 'word', 't0': wd, 't1': ft(wd + 3.9)}); cues += [('glass_ring', wd, -16), ('impact_deep', wd, -14)]
        sb = ft(wd + 3.9)
        shots.append({'type': 'search', 't0': sb, 't1': ft(sb + 4.2)}); cues += [('keyboard_typing', sb + 0.55, -12), ('mouse_click', sb + 2.7, -10)]
        D = ft(sb + 4.2); music = {'in': 0.0, 'full': T0, 'stop': None, 'fade_end': D}
    else:
        b1 = sixteenths(T0, [2] * 8 + [1] * 24 + [0.5] * 88); e1 = b1[-1][1]
        moon_idx = (14, 47, 101)
        barrage(b1, 0, 'B', moon_at=moon_idx)
        for j in moon_idx: b1[j]
        cues.append(('riser_short', e1 - 1.45, -14))
        stop = e1
        lines = [('Beautiful.', stop + 0.3, stop + 1.3), ('Name one thing\nyou just saw.', stop + 1.6, stop + 3.5), ('Exactly.', stop + 3.8, stop + 4.6)]
        for s, a, b in lines: shots.append({'type': 'text', 't0': ft(a), 't1': ft(b), 'txt': s, 'bg': 'k'})
        shots.append({'type': 'black', 't0': ft(stop), 't1': ft(stop + 0.3)})
        for (s, a, b), (s2, a2, b2) in zip(lines, lines[1:]): shots.append({'type': 'black', 't0': ft(b), 't1': ft(a2)})
        m0 = ft(stop + 4.6 + 0.3); shots.append({'type': 'black', 't0': ft(stop + 4.6), 't1': m0})
        # the moon, held still; Apollo 11 (NASA): "That's one small step for man ... One giant leap for mankind." Pause between the halves trimmed to 1.2 s.
        AP = json.load(open(ROOT + '/production/apollo.json'))
        ap0 = ft(m0 + 1.7)                          # Apollo audio placed at ap0 (its words carry film times)
        words = [(w, ap0 + s) for w, s in AP['film_words']]
        ap_end = ap0 + AP['dur']
        mo_end = ft(ap_end + 0.35)
        shots.append({'type': 'moonhold', 't0': m0, 't1': ft(mo_end + 2.2), 'n': moons[0], 'words': words, 'line': ('Everyone has seen the moon.', m0 + 0.2, ap0 - 0.15),
                      'after': [('Same image.', mo_end, mo_end + 0.9), ('Now it means something.', mo_end + 0.9, mo_end + 2.2)]})
        cues.append(('apollo', ap0, 0))
        r0 = ft(mo_end + 2.2)
        pts = ['Visuals get seen.', 'Meaning gets\nremembered.', "We don't make\nvisual hooks.", 'We make the reason\nthey stay.']
        dur = [2, 2, 2, 3]; t = r0
        for i, (s, d) in enumerate(zip(pts, dur)):
            t2 = ft(t + d * BEAT); shots.append({'type': 'text', 't0': ft(t), 't1': t2, 'txt': s, 'bg': 'w' if i % 2 == 0 else 'k'}); cues.append(('impact_punch', t, -12 if i else -8)); t = t2
        wd = ft(t + 0.2); shots.append({'type': 'black', 't0': ft(t), 't1': wd})
        shots.append({'type': 'word', 't0': wd, 't1': ft(wd + 2.7)}); cues += [('glass_ring', wd, -16), ('impact_deep', wd, -14)]
        sb = ft(wd + 2.7)
        shots.append({'type': 'search', 't0': sb, 't1': ft(sb + 3.3)}); cues += [('keyboard_typing', sb + 0.55, -12), ('mouse_click', sb + 2.7, -10)]
        D = ft(sb + 3.3); music = {'in': 0.0, 'full': T0, 'stop': stop, 'resume': r0, 'fade_end': D}
    shots.sort(key=lambda s: s['t0'])
    return {'V': V, 'D': D, 'shots': shots, 'cues': cues, 'music': music}

# ---------------------------------------------------------------- drawing helpers
def luma(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
def fit(im, bw, bh, cover=False):
    s = (max if cover else min)(bw / im.width, bh / im.height)
    return s
_grain = {}
def grain(W, H, k, amt=7):
    key = (W, H, k % 6)
    if key not in _grain:
        r = np.random.default_rng(k % 6); _grain[key] = (r.standard_normal((H // 2, W // 2, 1)) * amt).astype(np.float32)
    g = _grain[key]; return np.repeat(np.repeat(g, 2, 0), 2, 1)
def finish(img, i, amt=6):
    a = np.asarray(img).astype(np.float32); W, H = img.size
    a += grain(W, H, i, amt); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def glitch(img, seed, strength=1.0):
    r = random.Random(seed); a = np.asarray(img).copy(); H, W, _ = a.shape
    for _ in range(int(7 * strength) + 2):
        y = r.randrange(0, H - 10); h = r.randrange(6, max(8, H // 9)); dx = int(r.choice([-1, 1]) * r.randrange(20, int(W * 0.12 * strength) + 22))
        a[y:y + h] = np.roll(a[y:y + h], dx, axis=1)
    o = int(6 * strength) + 2
    a[:, :, 0] = np.roll(a[:, :, 0], o, 1); a[:, :, 2] = np.roll(a[:, :, 2], -o, 1)
    # pixel-sort-ish smear band
    y = r.randrange(0, H - 40); h = r.randrange(20, H // 6); x = r.randrange(0, W // 2)
    a[y:y + h, x:] = a[y:y + h, x:x + 1].repeat(W - x, 1) * 0.5 + a[y:y + h, x:] * 0.5
    return Image.fromarray(a)

def textcol(bgc): return (28, 28, 30) if luma(bgc) > 128 else (222, 224, 226)
def annotate(d, W, H, box, bgc, sh, t, k, V):
    """tiny mono annotations around the image box (x0,y0,x1,y1)."""
    r = random.Random(sh['seed']); tc = textcol(bgc); sc = 1.0 if W > H else 1.15
    f = font(MONO, int(15 * sc)); fb = font(MONOB, int(15 * sc))
    x0, y0, x1, y1 = box
    vert = H > W
    def safe(x, y):
        if vert: y = min(max(y, 236), H - 440)
        return max(18, min(x, W - 260)), max(18, min(y, H - 40))
    acc = (227, 23, 55); grn = (40, 200, 110) if luma(bgc) > 128 else (90, 255, 150)
    if V == 'A':
        frame = int(t * 24) + 300
        tc_s = f'00:00:{int(t + 10):02d}:{frame % 24:02d}'
        # timecode block, always
        x, y = safe(r.choice([x0, x1 - 180]) if r.random() < 0.5 else 24, r.choice([y0 - 70, y1 + 12]) if r.random() < 0.7 else 24)
        d.text((x, y), f'{tc_s}\nFRAME {frame:05d}', font=f, fill=tc, spacing=3)
        tags = r.sample(A_TAGS, 2)
        x, y = safe(r.choice([x1 + 14, x0 - 200, W - 300, 30]), r.randrange(int(H * 0.25), int(H * 0.7)))
        d.text((x, y), tags[0], font=fb, fill=tc)
        d.text((x, y + 20 * sc), tags[1], font=f, fill=grn if r.random() < 0.5 else tc)
        kind = r.choice(['crop', 'track', 'curve', 'strip', 'scope', 'code', 'crop', 'track'])
        if kind == 'crop':
            L = 26
            for (cx, cy, sx, sy) in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
                d.line([(cx, cy + sy * L), (cx, cy), (cx + sx * L, cy)], fill=tc, width=2)
        elif kind == 'track':
            cx = (x0 + x1) / 2 + r.uniform(-0.15, 0.15) * (x1 - x0); cy = (y0 + y1) / 2 + r.uniform(-0.2, 0.1) * (y1 - y0); s = min(x1 - x0, y1 - y0) * r.uniform(0.18, 0.3)
            d.rectangle([cx - s, cy - s, cx + s, cy + s], outline=grn, width=2)
            d.line([(cx - 8, cy), (cx + 8, cy)], fill=grn, width=1); d.line([(cx, cy - 8), (cx, cy + 8)], fill=grn, width=1)
            d.text((cx - s, cy - s - 20 * sc), 'TRACK 01  ' + f'{r.uniform(0.9, 0.99):.2f}', font=f, fill=grn)
        elif kind == 'curve':
            yb = min(y1 + 40, H - (450 if vert else 60)); xs = np.linspace(max(x0, 40), min(x1, W - 40), 60)
            ys = yb - 30 * np.sin(np.linspace(0, math.pi, 60)) ** 2
            d.line(list(zip(xs, ys)), fill=tc, width=2)
            for q in (0, 20, 40, 59):
                X, Y = xs[q], ys[q]; d.polygon([(X, Y - 6), (X + 6, Y), (X, Y + 6), (X - 6, Y)], fill=acc)
        elif kind == 'strip':
            yb = min(y1 + 22, H - (440 if vert else 50)); xa = max(x0, 40); xb = min(x1, W - 40); xx = xa
            while xx < xb:
                w = r.randrange(30, 140); c = r.choice([(70, 110, 220), (227, 23, 55), (255, 212, 0), (60, 60, 60), (130, 130, 130)])
                d.rectangle([xx, yb, min(xx + w - 3, xb), yb + 14], fill=c); xx += w
            ph = xa + (xb - xa) * ((t * 0.7) % 1); d.line([(ph, yb - 8), (ph, yb + 22)], fill=acc, width=2)
        elif kind == 'scope':
            sx, sy = safe(r.choice([30, W - 230]), r.choice([30, H - 120]))
            for q in range(64):
                h = abs(math.sin(q * 0.31 + sh['seed'] % 7) * 40 + r.uniform(-8, 8)) + 3
                d.line([(sx + q * 3, sy + 50), (sx + q * 3, sy + 50 - h)], fill=grn, width=1)
            d.text((sx, sy + 56), 'WAVEFORM / Y', font=f, fill=tc)
        else:
            sx, sy = safe(r.choice([30, x1 + 16, W - 330]), r.choice([40, y0, H * 0.6]))
            d.text((sx, sy), '\n'.join(r.sample(CODE, 4)), font=f, fill=tc, spacing=4)
    else:
        n = r.choice([2, 3, 3, 4]); tags = r.sample(B_TAGS, n)
        for q, tg in enumerate(tags):
            if r.random() < 0.25 and (k % 2): continue      # flicker
            x, y = safe(r.choice([x0 - 40, x1 - 120, W * 0.08, W * 0.75]) + r.uniform(-30, 30), r.uniform(0.12, 0.85) * H)
            fbig = font(MONOB, int(r.choice([15, 17, 20]) * sc))
            bb = d.textbbox((x, y), tg, font=fbig)
            if r.random() < 0.4: d.rectangle([bb[0] - 6, bb[1] - 4, bb[2] + 6, bb[3] + 4], fill=tc); d.text((x, y), tg, font=fbig, fill=(255, 255, 255) if luma(tc) < 128 else (10, 10, 10))
            else: d.text((x, y), tg, font=fbig, fill=tc)

def draw_img_shot(W, H, sh, t, i, V):
    meta = BYN[sh['n']]; p = (t - sh['t0']) / max(1e-3, sh['t1'] - sh['t0']); r = random.Random(sh['seed'])
    im = limg(sh['n']); vert = H > W
    if meta['kind'] == 'power':
        bgc = (244, 243, 240) if r.random() < 0.65 else (12, 12, 12)
        cv = Image.new('RGB', (W, H), bgc)
        if vert: bw, bh = W * 0.86, H * 0.5
        else: bw, bh = W * 0.62, H * 0.62
        s = fit(im, bw, bh) * (1 + 0.035 * p)
        w, h = int(im.width * s), int(im.height * s); x = (W - w) // 2; y = (H - h) // 2 - (60 if vert else 10)
        cv.paste(im.resize((w, h), Image.BILINEAR), (x, y)); d = ImageDraw.Draw(cv); tc = textcol(bgc)
        d.rectangle([x - 1, y - 1, x + w, y + h], outline=tc, width=1)
        sc = 1.15 if vert else 1.0
        d.text((x, y + h + 12), meta['tag'], font=font(MONOB, int(16 * sc)), fill=(227, 23, 55))
        d.text((x + w - int(130 * sc), y + h + 12), f'00:00:{int(t + 10):02d}:{int(t * 24) % 24:02d}', font=font(MONO, int(15 * sc)), fill=tc)
        d.text((x, y - int(26 * sc)), 'POWER / CUT ' + f'{int(t * 7) % 900:03d}', font=font(MONO, int(15 * sc)), fill=tc)
        box = (x, y, x + w, y + h)
    else:
        bg = meta['bg']; asp = im.width / im.height; fasp = W / H
        cover = (bg == 'g' and abs(math.log(asp / fasp)) < 0.4) or (bg == 'k' and meta['kind'] == 'moon' and False)
        if bg == 'w': bgc = (246, 245, 242)
        elif bg == 'k': bgc = (8, 8, 9)
        else: bgc = tuple(meta['col'])
        cv = Image.new('RGB', (W, H), bgc)
        if cover:
            s = fit(im, W, H, True) * (1.02 + 0.05 * p); w, h = int(im.width * s), int(im.height * s)
            x = (W - w) // 2 + int(r.uniform(-0.3, 0.3) * (w - W)); y = (H - h) // 2
            box = (60, 60, W - 60, H - 60)
        else:
            if vert: bw, bh = W * 0.94, H * 0.52
            else: bw, bh = W * (0.86 if meta['kind'] == '3d' else 0.8), H * 0.8
            s = fit(im, bw, bh) * (1 + 0.045 * p); w, h = int(im.width * s), int(im.height * s)
            x = (W - w) // 2 + (int(r.uniform(-0.06, 0.06) * W) if not vert else 0); y = (H - h) // 2 - (40 if vert else 0)
            box = (max(x, 0), max(y, 0), min(x + w, W), min(y + h, H))
        if sh.get('dbl'): x += int(W * 0.03); y -= int(H * 0.02)
        cv.paste(im.resize((w, h), Image.BILINEAR), (x, y))
        d = ImageDraw.Draw(cv)
        if cover: bgc = (20, 20, 20) if luma(np.asarray(cv.resize((32, 18))).reshape(-1, 3).mean(0)) < 128 else (240, 240, 240)
    k = int(round((t - sh['t0']) * FPS))
    annotate(ImageDraw.Draw(cv), W, H, box, bgc, sh, t, k, sh['tags'])
    if sh.get('glitch') and k == 0: cv = glitch(cv, sh['seed'], 0.8)
    return cv

def crt_frame(W, H, sh, t, i):
    src = Image.open(ROOT + '/assets/3d/crt_w.png').convert('RGB')
    a = np.asarray(src); dark = (a.sum(2) < 120)
    ys, xs = np.where(dark[150:850, 300:1300]); sx0, sx1, sy0, sy1 = xs.min() + 300, xs.max() + 300, ys.min() + 150, ys.max() + 150
    # screen content
    sw, sh_ = sx1 - sx0, sy1 - sy0
    scr = Image.new('RGB', (sw, sh_), (10, 22, 14)); d = ImageDraw.Draw(scr)
    f = font(MONO, max(10, int(sh_ / 17)))
    lines = sh['lines']; per = 0.62; y = int(sh_ * 0.12)
    for li, L in enumerate(lines):
        st = 0.2 + li * per
        if t < st: break
        n = min(len(L), int((t - st) / (per * 0.75) * len(L)) + 1)
        txt = L[:n]
        if li == len(lines) - 1 and n == len(L) and L.endswith('_'): txt = L[:-1] + ('_' if int(t * 4) % 2 else ' ')
        d.text((int(sw * 0.06), y), txt, font=f, fill=(90, 255, 140)); y += int(sh_ / 9)
    sa = np.asarray(scr).astype(np.float32); sa[::3] *= 0.6
    scr = Image.fromarray(sa.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    src.paste(scr, (sx0, sy0))
    p = t / sh['t1']; z = 1.0 + 0.10 * p * p
    if W > H:
        s = 1.02 * z; im = src.resize((int(src.width * s), int(src.height * s)), Image.BICUBIC)
        cx = (sx0 + sx1) / 2 * s; cy = (sy0 + sy1) / 2 * s
        x = int(W / 2 - cx); y = int(H / 2 - cy * p * 0.4 - im.height / 2 * (1 - p * 0.4))
        cv = Image.new('RGB', (W, H), tuple(int(v) for v in a[5, 5])); cv.paste(Image.new('RGB', (W, H // 2), tuple(int(v) for v in a[-5, 800])), (0, H // 2)); cv.paste(im, (x, y))
    else:
        s = 1.0 * z; im = src.resize((int(src.width * s), int(src.height * s)), Image.BICUBIC)
        cv = Image.new('RGB', (W, H), (238, 235, 230)); bot = Image.new('RGB', (W, H // 2), tuple(int(v) for v in a[-5, 800]))
        cv.paste(bot, (0, H // 2))
        cx = (sx0 + sx1) / 2 * s; x = int(W / 2 - cx); y = int(H / 2 - im.height / 2 + 40)
        cv.paste(im, (x, y))
    if t > sh['t1'] - 0.27: cv = glitch(cv, int(t * 100), 1.2)
    elif 1.25 < t < 1.31: cv = glitch(cv, 5, 0.4)
    return cv

def breath(W, H, sh, t, i):
    raw, pw = sh['pair']; k = min(39, int((t - sh['t0']) * FPS) + 1)
    A = Image.open(f'{SEQ}/{raw}/{k:03d}.jpg').convert('RGB'); B = Image.open(f'{SEQ}/{pw}/{k:03d}.jpg').convert('RGB')
    bgc = (244, 243, 240); cv = Image.new('RGB', (W, H), bgc); d = ImageDraw.Draw(cv)
    vert = H > W
    if not vert:
        w = int(W * 0.66); h = int(w * A.height / A.width); x = (W - w) // 2; y = (H - h) // 2
        im = A.resize((w, h)); im2 = B.resize((w, h)); cut = w // 2
        cv.paste(im.crop((0, 0, cut, h)), (x, y)); cv.paste(im2.crop((cut, 0, w, h)), (x + cut, y))
        d.line([(x + cut, y - 18), (x + cut, y + h + 18)], fill=(20, 20, 20), width=2)
        f = font(MONOB, 18); d.text((x, y + h + 14), 'RAW', font=f, fill=(30, 30, 30)); d.text((x + w - 70, y + h + 14), 'POWER', font=f, fill=(227, 23, 55))
        d.text((x, y - 30), 'SAME FRAME / 00:00:0' + str(int(t) % 10) + ':' + f'{k:02d}', font=font(MONO, 15), fill=(30, 30, 30))
    else:
        w = int(W * 0.9); h = int(w * A.height / A.width); x = (W - w) // 2
        y1 = int(H * 0.5) - h - 10; y2 = int(H * 0.5) + 10
        cv.paste(A.resize((w, h)), (x, y1)); cv.paste(B.resize((w, h)), (x, y2))
        d.line([(x - 10, H * 0.5), (x + w + 10, H * 0.5)], fill=(20, 20, 20), width=2)
        f = font(MONOB, 22); d.text((x, y1 - 34), 'RAW', font=f, fill=(30, 30, 30)); d.text((x, y2 + h + 12), 'POWER', font=f, fill=(227, 23, 55))
    return cv

def moon_img(W, H, n, zoom):
    im = limg(n); a = np.asarray(im); g = a.mean(2) > 40; ys, xs = np.where(g)
    cx, cy = xs.mean(), ys.mean(); rr = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2
    target = (H * 0.36 if W > H else W * 0.4) * zoom; s = target / rr
    im2 = im.resize((int(im.width * s), int(im.height * s)), Image.BICUBIC)
    cv = Image.new('RGB', (W, H), (0, 0, 0)); cv.paste(im2, (int(W / 2 - cx * s), int(H / 2 - cy * s - (60 if H > W else 0))))
    return cv

def centered(d, W, y, s, f, fill, spacing=0):
    if spacing:
        tw = sum(d.textlength(c, font=f) for c in s) + spacing * (len(s) - 1); x = (W - tw) / 2
        for c in s: d.text((x, y), c, font=f, fill=fill); x += d.textlength(c, font=f) + spacing
        return x
    tw = d.textlength(s, font=f); d.text(((W - tw) / 2, y), s, font=f, fill=fill)

def bigtext(W, H, s, bg, p):
    bgc = (0, 0, 0) if bg == 'k' else (255, 255, 255); fc = (255, 255, 255) if bg == 'k' else (0, 0, 0)
    cv = Image.new('RGB', (W, H), bgc); d = ImageDraw.Draw(cv)
    vert = H > W; size = 128 if not vert else 104
    L = s.split('\n'); f = font(MONT, size, 800)
    while max(d.textlength(x, font=f) for x in L) > W * 0.88: size -= 6; f = font(MONT, size, 800)
    lh = size * 1.12; y = H / 2 - lh * len(L) / 2 - (40 if vert else 0)
    sc = 1.0 + 0.03 * p
    for x in L: centered(d, W, y, x, f, fc); y += lh
    if sc != 1.0:
        cv = cv.resize((int(W * sc), int(H * sc)), Image.BICUBIC).crop((int(W * (sc - 1) / 2), int(H * (sc - 1) / 2), int(W * (sc - 1) / 2) + W, int(H * (sc - 1) / 2) + H))
    return cv

def wordmark(W, H, t):
    cv = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(cv); vert = H > W
    f = font(MONT, 58 if not vert else 64, 600); sp = 22
    yc = H / 2 - 40 - (60 if vert else 0)
    a = min(1, t / 0.25)
    xe = centered(d, W, yc, 'POWER', f, tuple(int(255 * a) for _ in range(3)), spacing=sp)
    if t > 0.55:
        r = 9 * min(1, (t - 0.55) / 0.12); d.ellipse([xe + 14 - r, yc + 47 - r, xe + 14 + r, yc + 47 + r], fill=(227, 23, 55))
    if t > 1.1:
        b = min(1, (t - 1.1) / 0.5); f2 = font(MONT, 26 if not vert else 38, 500)
        centered(d, W, yc + 100, 'Content that commands attention.', f2, tuple(int(190 * b) for _ in range(3)))
    return cv

_mark = {}
def search(W, H, t):
    cv = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(cv); vert = H > W
    if 'm' not in _mark: _mark['m'] = Image.open(LF + '/exports/logos/POWER-mark-red-transparent.png').convert('RGBA')
    ms = 96 if not vert else 120; mk = _mark['m'].resize((ms, ms), Image.LANCZOS)
    a = min(1, t / 0.3); bw = 700 if not vert else 900; bh = 72 if not vert else 96
    x0 = (W - bw) // 2; y0 = int(H / 2 - bh / 2 + (20 if not vert else -40))
    mk2 = mk.copy(); mk2.putalpha(Image.fromarray((np.asarray(mk.split()[3]) * a).astype(np.uint8)))
    cv.paste(mk2, ((W - ms) // 2, y0 - ms - 46), mk2)
    w = int(bw * (0.2 + 0.8 * min(1, t / 0.35) ** 0.5)); xx = (W - w) // 2
    d.rounded_rectangle([xx, y0, xx + w, y0 + bh], radius=bh // 2, fill=(246, 246, 246))
    if t > 0.35:
        cxm, cym, rr = x0 + bh * 0.55, y0 + bh / 2 - 3, bh * 0.16
        d.ellipse([cxm - rr, cym - rr, cxm + rr, cym + rr], outline=(120, 120, 120), width=3); d.line([(cxm + rr * 0.7, cym + rr * 0.7), (cxm + rr * 1.6, cym + rr * 1.6)], fill=(120, 120, 120), width=3)
        s = 'powerstudios.online'; n = max(0, min(len(s), int((t - 0.55) / 1.6 * len(s) + 0.999))) if t > 0.55 else 0
        f = font(MONT, 30 if not vert else 40, 500); tx = x0 + bh * 1.0; ty = y0 + bh / 2 - (19 if not vert else 25)
        d.text((tx, ty), s[:n], font=f, fill=(20, 20, 20))
        cx = tx + d.textlength(s[:n], font=f) + 3
        if int(t * 2.2) % 2 == 0 or t < 2.2: d.line([(cx, y0 + bh * 0.25), (cx, y0 + bh * 0.75)], fill=(227, 23, 55), width=3)
        if t > 2.7:
            pr = min(1, (t - 2.7) / 0.2); d.rounded_rectangle([x0 + bw - bh * 1.7, y0 + 8, x0 + bw - 8, y0 + bh - 8], radius=(bh - 16) // 2, fill=(227, 23, 55) if pr >= 1 else (240, 120, 130))
            fb = font(MONT, 22 if not vert else 30, 700); d.text((x0 + bw - bh * 1.7 + (bh * 1.7 - 8 - d.textlength('GO', font=fb)) / 2, y0 + bh / 2 - (14 if not vert else 19)), 'GO', font=fb, fill=(255, 255, 255))
    return cv

def caption(d, W, H, words, t, vert):
    shown = [w for w, s in words if t >= s]
    if not shown: return
    # line 1 = first half of the take, line 2 = second half
    i2 = next((i for i, (w, s) in enumerate(words) if w.lower().startswith('one') and i > 2), len(words))
    first = [w for w, s in words[:i2] if t >= s]; second = [w for w, s in words[i2:] if t >= s]
    f = font(MONT, 60 if not vert else 64, 700)
    y = H * (0.78 if not vert else 0.66)
    lines = [' '.join(first)] if not second else [' '.join(second)]
    for L in lines:
        tw = d.textlength(L, font=f)
        if tw > W * 0.9:
            mid = len(L.split()) // 2; parts = [' '.join(L.split()[:mid]), ' '.join(L.split()[mid:])]
        else: parts = [L]
        for P in parts: centered(d, W, y, P, f, (255, 255, 255)); y += 76

def render_frame(plan, W, H, t, i):
    V = plan['V']; shots = [s for s in plan['shots'] if s['t0'] <= t + 1e-6 < s['t1']]
    if not shots: return Image.new('RGB', (W, H), (0, 0, 0))
    sh = shots[-1]; ty = sh['type']; vert = H > W
    if ty == 'crt': cv = finish(crt_frame(W, H, sh, t, i), i, 5)
    elif ty == 'img':
        cv = draw_img_shot(W, H, sh, t, i, V)
        if V == 'B' and sh['t1'] - sh['t0'] < 0.07 and t > 9.2:      # the end of B's barrage smears into a blur
            prev = [s for s in plan['shots'] if s['type'] == 'img' and s['t1'] <= sh['t0'] + 1e-6][-2:]
            for q, ps in enumerate(prev):
                cv = Image.blend(cv, draw_img_shot(W, H, ps, ps['t0'], i, V), 0.28)
            cv = cv.filter(ImageFilter.BoxBlur(min(6, (t - 9.2) * 3)))
        cv = finish(cv, i, 6)
    elif ty == 'breath': cv = finish(breath(W, H, sh, t, i), i, 5)
    elif ty == 'moon':
        p = (t - sh['t0']) / (sh['t1'] - sh['t0']); cv = moon_img(W, H, sh['n'], 0.92 + 0.12 * p)
        d = ImageDraw.Draw(cv); f = font(MONO, 15 if not vert else 18)
        yy = 40 if not vert else 240
        d.text((40, yy), 'LUNAR ECLIPSE / NASA\nGRADE: REC709\n' + f'00:00:{int(t + 10):02d}:{int(t * 24) % 24:02d}', font=f, fill=(180, 180, 180), spacing=4)
        if p > 0.82: cv = glitch(cv, int(t * 97), 0.5 + 2.5 * (p - 0.82) / 0.18)
        cv = finish(cv, i, 5)
    elif ty == 'black': cv = Image.new('RGB', (W, H), (0, 0, 0))
    elif ty == 'word': cv = wordmark(W, H, t - sh['t0'])
    elif ty == 'search': cv = search(W, H, t - sh['t0'])
    elif ty == 'text':
        cv = bigtext(W, H, sh['txt'], sh['bg'], (t - sh['t0']) / (sh['t1'] - sh['t0']))
    elif ty == 'moonhold':
        cv = moon_img(W, H, sh['n'], 1.0); d = ImageDraw.Draw(cv)
        s, a, b = sh['line']
        f = font(MONT, 66 if not vert else 70, 800)
        def say(txt, y):
            L = [txt]
            if d.textlength(txt, font=f) > W * 0.9:
                ws = txt.split(); L = [' '.join(ws[:len(ws) // 2]), ' '.join(ws[len(ws) // 2:])]
            for x in L: centered(d, W, y, x, f, (255, 255, 255)); y += 84
        if a <= t < b: say(s, H * (0.8 if not vert else 0.68))
        aft = [x for x in sh['after'] if x[1] <= t < x[2]]
        if aft: say(aft[0][0], H * (0.8 if not vert else 0.68))
        elif t >= sh['words'][0][1] and t < sh['after'][0][1]: caption(d, W, H, sh['words'], t, vert)
        cv = finish(cv, i, 4)
    return cv

def plan_for(V):
    p = build(V); os.makedirs(ROOT + '/production', exist_ok=True)
    json.dump(p, open(f'{ROOT}/production/plan_{V}.json', 'w'), indent=0); return p

if __name__ == '__main__':
    V, F = sys.argv[1], sys.argv[2]; A = sys.argv[3:]
    def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
    W, H = (1920, 1080) if F == 'h' else (1080, 1920)
    plan = plan_for(V)
    if '--plan' in A: print('D', plan['D'], 'shots', len(plan['shots']), 'img', sum(s['type'] == 'img' for s in plan['shots'])); sys.exit()
    if opt('--stills'):
        out = opt('--out', f'/dev/shm/glow/stills_{V}{F}'); os.makedirs(out, exist_ok=True)
        for t in [float(x) for x in opt('--stills').split(',')]:
            render_frame(plan, W, H, t, int(t * FPS)).save(f'{out}/{t:06.2f}.jpg', quality=88)
        sys.exit()
    out = f'/dev/shm/glow/out/{V}{F}'; os.makedirs(out, exist_ok=True)
    NF = int(round(plan['D'] * FPS)); NW = int(opt('--workers', 4))
    from multiprocessing import Pool
    todo = [i for i in range(NF) if not os.path.exists(f'{out}/{i:05d}.jpg')]
    def job(i):
        render_frame(plan, W, H, i / FPS, i).save(f'{out}/{i:05d}.jpg', quality=90); return i
    with Pool(NW) as pool:
        for n, _ in enumerate(pool.imap_unordered(job, todo, chunksize=4)):
            if n % 200 == 0: print(f'  {V}{F} {n}/{len(todo)}', flush=True)
    print('frames', NF)
