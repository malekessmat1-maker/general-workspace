"""TAKAI launch film v5b "DAY ONE" tight cut (same device, tighter holds, merged cards). 16:9, 1920x1080, 30 fps.

One car (the red roadster of the Mixkit 49/50/63/64/66/74 shoot), one counter, one truth: the first chip.

python3 film5.py timeline [OUT.json]      write timeline.json for mix5.py, print the caption table
python3 film5.py OUT.mp4 [T0 T1]          render frames in [T0, T1) to x264 CRF 14
STILLS=12.0,26.9 python3 film5.py PREFIX  graded stills only

Every caption holds fully on screen for max(2.6 s, 1.0 s + 0.12 s per character), with 0.25 s in and 0.25 s out,
one line at a time. Reuses src-v2/look.py (grade, grain, type) and the v2 Blender plates (impact / heal / logo).
"""
import os, sys, glob, math, json
import numpy as np, cv2, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src-v2'))
from look import *

FONT_JP = WORK + '/fonts/ShipporiMincho-500-v3.ttf'
IFD = '/usr/share/fonts/opentype/inter/'
F_EN = IFD + 'InterDisplay-SemiBold.otf'
F_READ = IFD + 'InterDisplay-Medium.otf'
F_DIG = IFD + 'InterDisplay-Regular.otf'
F_LAB = IFD + 'InterDisplay-SemiBold.otf'
V2, V3, V4, V5 = WORK + '/v2', WORK + '/v3', WORK + '/v4', WORK + '/v5'
C5 = V5 + '/clips/mk'            # the hero car shoot (Mixkit 49, 50, 64, 74, 52427)
MK = V3 + '/clips/mk'            # Mixkit 63, 66, 1919, 4331, 52450
PX = V3 + '/clips/px/'
CG = V2 + '/cg/'

WARM = dict(wb=(1.06, 1.0, 0.91), sat=0.98, exp=0.0, contrast=1.10)
NIGHT = dict(wb=(1.03, 1.0, 0.95), sat=0.95, exp=0.0, contrast=1.12)
COLD = dict(wb=(0.90, 0.98, 1.12), sat=0.55, exp=-0.12, contrast=1.18)
FIN, FOUT = 0.25, 0.25
BEAT = 60 / 117.45                # music tempo (piano-and-strings 625724)


def hold_for(text):
    """v5b tight rule: max(2.2 s, 0.8 s + 0.065 s per character of the longest line)."""
    return max(2.2, 0.8 + 0.065 * max(len(x) for x in text.split('\n')))


def fr(t):
    return round(t * FPS) / FPS


# ---------------------------------------------------------------- timeline
SHOTS, CAPS, CLICKS, ROLLS = [], [], [], []
MARK = {}
TRK = {'v': [], 'm': [], 'a': [], 'sub': []}     # counter tracks: value, mode (0 home / 1 centre), alpha, sub-label alpha


def shot(t0, t1, src, ss, speed=1.0, z=(1.0, 1.05), cx=(0.5, 0.5), cy=(0.5, 0.5), g=WARM, **kw):
    d = dict(kind='v', t0=fr(t0), t1=fr(t1), src=src, ss=ss, speed=speed, z=z, cx=cx, cy=cy, g=dict(g))
    d['g'].update(kw)
    SHOTS.append(d)
    return d


def cg(t0, t1, d, f0, f1):
    SHOTS.append(dict(kind='cg', t0=fr(t0), t1=fr(t1), dir=CG + d, f0=f0, speed=(f1 - f0) / ((fr(t1) - fr(t0)) * FPS)))


def cap(t_in, en, style='line', hold=None):
    h = hold if hold is not None else hold_for(en)
    t_in = fr(t_in)
    t_out = fr(t_in + FIN + h + FOUT)
    CAPS.append(dict(t0=t_in, t1=t_out, en=en, style=style, hold=round(t_out - t_in - FIN - FOUT, 3)))
    return t_out


def beat(t, src, ss, en, style='line', pre=0.3, post=0.2, hold=None, **kw):
    t_out = cap(t + pre, en, style, hold)
    end = fr(t_out + post)
    shot(t, end, src, ss, **kw)
    return end


def ev(track, t0, dur, val, ease='smooth'):
    TRK[track].append((fr(t0), dur, val, ease))


def roll(t0, v1, dur, ease='back'):
    """Counter rolls to v1, landing at t0 + dur with a click."""
    ev('v', t0, dur, v1, ease)
    ROLLS.append((fr(t0), round(dur, 3)))
    CLICKS.append(round(fr(t0) + dur, 3))


def build():
    # ---------------- cold open: ~1.2 s of black (fob, engine), the counter arrives
    ev('a', 0.25, 0.5, 1.0)
    ev('m', 0.0, 0.0, 1.0)
    MARK['fob'] = 0.15
    MARK['engine'] = 0.95
    t = 1.2
    ev('m', t + 0.05, 0.8, 0.0)
    shot(t, t + 1.2, C5 + '64.mp4', 1.4, z=(1.04, 1.08))
    t += 1.2
    t = beat(t, C5 + '49.mp4', 0.3, "You didn't even turn the radio on.", z=(1.0, 1.06), g=NIGHT, pre=0.25, post=0.25)
    MARK['music_in'] = t
    t = beat(t, V2 + '/clips/mk50989.mp4', 2.0, 'You took the long way home.', g=NIGHT, z=(1.02, 1.05), pre=0.2, post=0.25)
    roll(t + 0.1, 2, 0.4)
    ev('sub', t + 0.4, 0.3, 1.0)
    t = beat(t, C5 + '74.mp4', 0.3, 'You went back down. Just to look at it.', g=NIGHT, exp=-0.05, z=(1.0, 1.05), pre=0.4, post=0.25)
    ev('sub', t - 0.45, 0.3, 0.0)
    roll(t + 0.08, 6, 0.55)
    t = beat(t, MK + '66.mp4', 4.6, 'Far end of the lot. Across two spaces.', g=NIGHT, exp=0.05, z=(1.0, 1.04), pre=0.4, post=0.25)
    roll(t + 0.08, 14, 0.6)
    t = beat(t, PX + 'polish.mp4', 1.5, 'You washed it by hand. Nobody told you to.', z=(1.0, 1.05), pre=0.4, post=0.25)
    roll(t + 0.08, 30, 0.65)
    t = beat(t, MK + '63.mp4', 0.2, 'You still look back every time you walk away.', speed=0.8, z=(1.02, 1.10), pre=0.4, post=0.25)
    # ---------------- DAY 112
    MARK['d112'] = t
    roll(t + 0.08, 112, 0.8)
    shot(t, t + 2.2, MK + '52450.mp4', 13.5, z=(1.0, 1.07), g=COLD)
    t += 2.2
    MARK['gravel'] = t
    shot(t, t + 0.8, PX + 'dirt58111.mp4', 0.4, z=(1.12, 1.18), cy=(0.7, 0.75), g=COLD)
    t += 0.8
    MARK['impact_cg'] = t
    cg(t, t + 1.2, 'impact', 14, 50)
    t += 1.2
    MARK['cut'] = t
    ev('a', t - 0.01, 0.0, 0.0)
    ev('m', t, 0.0, 1.0)
    t_cnt = fr(t + 1.1)                       # keep the 1.1 s of true silence
    MARK['day112'] = t_cnt
    ev('a', t_cnt, 0.3, 1.0)
    t = fr(t_cnt + 0.3 + 1.5)                 # DAY 112 alone, 1.5 s
    t = cap(t, 'You remember the exact day.\nEvery owner does.', 'black', hold=3.2)
    t = cap(t + 0.25, 'Unless it never comes.', 'black', hold=2.4)
    MARK['snap'] = fr(t + 0.1)
    roll(MARK['snap'], 1, 0.3, 'snap')
    ev('m', MARK['snap'] + 0.45, 0.5, 0.0)
    t = fr(MARK['snap'] + 0.3 + 0.35)
    MARK['montage'] = t                        # strings re-enter here (a bar downbeat)
    B2 = 2 * BEAT
    pre = [(MK + '4331.mp4', 4.0, COLD | dict(sat=0.8)), (PX + 'dirt58111.mp4', 1.0, WARM),
           (MK + '1919.mp4', 8.6, WARM), (V2 + '/clips/mk106.mp4', 2.0, NIGHT)]
    tt = t
    for src, ss, g in pre:
        shot(tt, tt + B2, src, ss, z=(1.04, 1.10), g=g)
        tt += B2
    MARK['heal'] = tt
    c_out = cap(fr(tt + 0.3), 'Self-healing. It forgets the scratch.', 'line')
    heal_d = 10 * BEAT                       # 8 + 10 + 6 = 24 beats: the landing is a bar downbeat (6 bars in)
    assert c_out + 0.15 <= tt + heal_d, (c_out, tt + heal_d)
    cg(tt, tt + heal_d, 'heal', 1, 134)
    tt += heal_d
    post = [(V4 + '/clips/wash30421.mp4', 21.0, WARM), (V2 + '/clips/mk4383.mp4', 6.0, NIGHT),
            (V2 + '/clips/mk50989.mp4', 9.0, NIGHT)]
    for src, ss, g in post:
        shot(tt, tt + B2, src, ss, z=(1.04, 1.10), g=g)
        tt += B2
    MARK['land'] = fr(tt)
    ev('v', MARK['montage'] + 0.1, MARK['land'] - MARK['montage'] - 0.1, 1825, 'race')
    ROLLS.append((fr(MARK['montage'] + 0.1), round(MARK['land'] - MARK['montage'] - 0.1, 3)))
    CLICKS.append(MARK['land'])
    t = MARK['land']
    # ---------------- the payoff: the bonnet gleaming, headlight on
    t = beat(t, C5 + '49.mp4', 4.1, 'Still looks like Day 1.', speed=0.75, z=(1.0, 1.05), cx=(0.62, 0.62), g=NIGHT,
             exp=0.12, pre=0.45, post=0.9)
    ev('a', t - 1.1, 0.45, 0.0)
    MARK['claims'] = t
    t = beat(t, MK + '63.mp4', 7.0, 'TAKAI SELF-HEALING PAINT PROTECTION FILM\nMADE IN JAPAN · 5-YEAR TO LIFETIME WARRANTY',
             'claim2', speed=0.6, z=(1.05, 1.1), g=WARM, exp=-0.15, pre=0.25, post=0.25, hold=3.5)
    t = beat(t, MK + '66.mp4', 10.2, 'Keep it Day 1.', 'hero', z=(1.22, 1.28), cx=(0.36, 0.36), cy=(0.62, 0.62),
             g=NIGHT, exp=0.12, pre=0.3, post=0.3)
    MARK['dip'] = t
    t_logo = fr(t + 0.35)
    MARK['logo'] = t_logo
    end = fr(t_logo + float(os.environ.get('LOGO_LEN', '7.1')))
    SHOTS.append(dict(kind='cg', t0=t_logo, t1=end, dir=CG + 'logo', f0=1, speed=1.0))
    MARK['endcard'] = fr(t_logo + 1.5)
    MARK['end'] = end

build()
END = MARK['end']


# ---------------------------------------------------------------- counter tracks
def _ease(u, kind):
    u = min(max(u, 0.0), 1.0)
    if kind == 'back':                              # mechanical: overshoot a hair, settle
        s = 1.4
        u1 = u - 1
        return 1 + u1 * u1 * ((s + 1) * u1 + s)
    if kind == 'snap':
        return 1 - (1 - u) ** 3
    if kind == 'race':                              # spin up, race, brake hard onto the number
        a = 0.18
        if u < a:
            return 0.04 * (u / a) ** 2
        w = (u - a) / (1 - a)
        return 0.04 + 0.96 * (1 - (1 - w) ** 2.6)
    return smooth(u)


def track(name, t, init):
    cur = init
    for (t0, dur, val, ease) in TRK[name]:
        if t < t0:
            break
        if dur <= 0 or t >= t0 + dur:
            cur = val
            continue
        return cur + (val - cur) * _ease((t - t0) / dur, ease)
    return cur


def cval(t):
    v = track('v', t, 1.0)
    # landing bounce on the 1,825
    if 'land' in MARK and MARK['land'] <= t < MARK['land'] + 0.35:
        k = t - MARK['land']
        v += 0.10 * math.sin(k * 38) * math.exp(-k * 14)
    return v


# ---------------------------------------------------------------- counter renderer
S0 = 260                       # digit size at mode 1 (centre); home is 0.56x
_CNT = {}


def _counter_assets():
    if _CNT:
        return _CNT
    f = ImageFont.truetype(F_DIG, S0)
    cw = int(max(f.getlength(str(d)) for d in range(10))) + 6
    ch = int(S0 * 1.25)
    bb = f.getbbox('0')
    yoff = (ch - (bb[3] - bb[1])) / 2 - bb[1]

    def strip(seq):
        im = Image.new('L', (cw, ch * len(seq)), 0)
        d = ImageDraw.Draw(im)
        for k, s in enumerate(seq):
            if s is not None:
                d.text(((cw - f.getlength(s)) / 2, k * ch + yoff), s, font=f, fill=255)
        return np.asarray(im, np.float32) / 255
    # cells: [9, 0..9, 0, 1] so any window in [0, 10) has a cell above and below
    _CNT['norm'] = strip(['9'] + [str(d) for d in range(10)] + ['0', '1'])
    _CNT['lead'] = strip([None, None] + [str(d) for d in range(1, 10)] + [None, None])
    _CNT['cw'], _CNT['ch'] = cw, ch
    prof = np.ones(ch, np.float32)
    e = int(ch * 0.13)
    prof[:e] = np.linspace(0, 1, e) ** 1.5
    prof[-e:] = np.linspace(1, 0, e) ** 1.5
    _CNT['prof'] = prof[:, None]
    fc = ImageFont.truetype(F_DIG, S0)
    cwc = int(fc.getlength(',')) + 4
    im = Image.new('L', (cwc, ch), 0)
    ImageDraw.Draw(im).text((2, yoff), ',', font=fc, fill=255)
    _CNT['comma'] = np.asarray(im, np.float32) / 255
    _CNT['label'] = text_img('DAY', F_LAB, int(S0 * 0.30), 0.30, GOLD)
    _CNT['sub'] = text_img('2:14 AM', F_READ, int(S0 * 0.19), 0.18, (236, 236, 232))
    return _CNT


def place_pos(v, p):
    if p == 0:
        return v
    q = 10 ** p
    base = math.floor(v / q)
    r = v - base * q
    return base + min(max(r - (q - 1), 0.0), 1.0)


def counter_layer(t):
    """RGBA layer of the counter at base scale. Returns (rgba, group_width, digits_left_x)."""
    A = _counter_assets()
    cw, ch = A['cw'], A['ch']
    v = max(cval(t), 0.0)
    vp = max(cval(t - 1 / FPS), 0.0)
    n = len(str(int(math.floor(v + 1e-6)) + 1))
    n = max(n, 1)
    lead = place_pos(v, n - 1) if n > 1 else 1.0
    nvis = (n - 1) + (min(max(lead, 0.0), 1.0) if n > 1 else 1.0)
    comma_vis = min(max(nvis - 3, 0.0), 1.0)
    lab = A['label']
    gap = int(S0 * 0.16)
    lw = lab.shape[1]
    width = lw + gap + 5 * cw + A['comma'].shape[1] + 8
    rgba = np.zeros((ch + int(S0 * 0.36), width, 4), np.float32)
    # label, centred on the digits' cap height
    ly = int(ch / 2 - lab.shape[0] / 2 - S0 * 0.02)
    rgba[ly:ly + lab.shape[0], :lw] = lab
    x0 = lw + gap
    # digits laid out left to right, the leading place sliding in as it rolls up
    xs = []
    xcur = x0 - (1 - (nvis - (n - 1))) * cw if n > 1 else x0
    for p in range(n - 1, -1, -1):
        xs.append((p, xcur))
        xcur += cw
        if p == 3:
            xcur += A['comma'].shape[1] * comma_vis
    white = np.array(WHITE, np.float32) / 255
    for p, xp in xs:
        pos = place_pos(v, p)
        posp = place_pos(vp, p)
        vel = abs(pos - posp)
        is_lead = (p == n - 1 and p > 0 and pos < 1.0)
        S = A['lead'] if is_lead else A['norm']
        idx = pos if is_lead else pos % 10.0
        top = (idx + 1) * ch
        k = int(min(vel * ch * 0.9, 2.6 * ch))
        m = k // 2 + 2
        y0 = int(round(top)) - m
        y1 = y0 + ch + 2 * m
        pad0, pad1 = max(0, -y0), max(0, y1 - S.shape[0])
        win = S[max(0, y0):min(S.shape[0], y1)]
        if pad0 or pad1:
            win = np.pad(win, ((pad0, pad1), (0, 0)))
        if k > 2:
            win = cv2.blur(win, (1, k))
            win = win * (1.0 - 0.35 * min(1.0, k / ch))      # a fast blur reads as a soft streak
        win = win[m:m + ch] * A['prof']
        xi = int(round(xp))
        if xi < 0 or xi + cw > width:
            continue
        a = rgba[:ch, xi:xi + cw, 3:4]
        na = win[..., None]
        rgba[:ch, xi:xi + cw, :3] = rgba[:ch, xi:xi + cw, :3] * (1 - na) + white * na
        rgba[:ch, xi:xi + cw, 3:4] = np.maximum(a, na)
        if p == 3 and comma_vis > 0:
            cm = A['comma'] * comma_vis
            xc = xi + cw
            rgba[:ch, xc:xc + cm.shape[1], :3] = white
            rgba[:ch, xc:xc + cm.shape[1], 3] = np.maximum(rgba[:ch, xc:xc + cm.shape[1], 3], cm)
    gw = (xcur - 0) if xs else x0
    sa = track('sub', t, 0.0)
    if sa > 0.003:
        sub = A['sub']
        sy = ch + int(S0 * 0.02)
        sx = x0 + 6
        rgba[sy:sy + sub.shape[0], sx:sx + sub.shape[1], :3] = sub[..., :3]
        rgba[sy:sy + sub.shape[0], sx:sx + sub.shape[1], 3] = sub[..., 3] * sa
    return rgba, gw


HOME = dict(left=112, cy=160, s=0.70)


def draw_counter(x, t):
    a = track('a', t, 0.0)
    if a <= 0.003:
        return x
    m = smooth(track('m', t, 1.0))
    rgba, gw = counter_layer(t)
    s = HOME['s'] + (1.0 - HOME['s']) * m
    h, w = rgba.shape[:2]
    L = cv2.resize(rgba, (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_AREA)
    # anchor: home = left edge fixed; centre = the visible group centred
    left_home = HOME['left']
    left_c = W / 2 - gw * s / 2
    left = left_home + (left_c - left_home) * m
    cy_home = HOME['cy']
    cy_c = H * 0.40
    cyy = cy_home + (cy_c - cy_home) * m
    cx = left + L.shape[1] / 2
    ccy = cyy + (L.shape[0] / 2 - _counter_assets()['ch'] * s / 2)
    return shadowed(x, L, cx, ccy, a)


# ---------------------------------------------------------------- type
def _wrap(text, font, size, maxw=1640):
    f = ImageFont.truetype(font, size)
    if f.getlength(text) <= maxw:
        return [text]
    if ' · ' in text:
        a, b = text.split(' · ', 1)
        return [a, b]
    words = text.split(' ')
    best = None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        w = max(f.getlength(a), f.getlength(b))
        if best is None or w < best[0]:
            best = (w, [a, b])
    return best[1]


_SH = {}
def scrim():
    if 'g' not in _SH:
        y = np.linspace(0, 1, H, dtype=np.float32)
        _SH['g'] = (np.clip((y - 0.45) / 0.40, 0, 1) ** 1.3)[:, None, None]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.42)) ** 2 + ((yy - H / 2) / (H * 0.30)) ** 2)
        _SH['c'] = np.clip(1.2 - r, 0, 1)[..., None] ** 1.2
        _SH['t'] = (np.clip((0.30 - y) / 0.30, 0, 1) ** 1.4)[:, None, None]
    return _SH


def shadowed(x, rgba, cx, cy, a, blur=0.0):
    if a <= 0.003:
        return x
    h, w = rgba.shape[:2]
    pad = 24
    sh = np.zeros((h + 2 * pad, w + 2 * pad, 4), np.float32)
    sh[pad:pad + h, pad:pad + w, 3] = rgba[..., 3]
    sh[..., 3] = cv2.GaussianBlur(sh[..., 3], (0, 0), 7) * 0.85
    x0 = int(round(cx - w / 2)) - pad; y0 = int(round(cy - h / 2)) - pad + 4
    xa, ya = max(0, x0), max(0, y0); xb, yb = min(W, x0 + sh.shape[1]), min(H, y0 + sh.shape[0])
    if xb > xa and yb > ya:
        s = sh[ya - y0:yb - y0, xa - x0:xb - x0, 3:4] * a
        x[ya:yb, xa:xb] *= (1 - s * 0.9)
    L = rgba
    x0 = int(round(cx - w / 2)); y0 = int(round(cy - h / 2))
    xa, ya = max(0, x0), max(0, y0); xb, yb = min(W, x0 + w), min(H, y0 + h)
    if xb > xa and yb > ya:
        sub = L[ya - y0:yb - y0, xa - x0:xb - x0]
        al = sub[..., 3:4] * a
        x[ya:yb, xa:xb] = x[ya:yb, xa:xb] * (1 - al) + sub[..., :3] * al
    return x


def caption_env(t, c):
    if t < c['t0'] or t >= c['t1']:
        return 0.0, 0.0
    return smooth((t - c['t0']) / FIN) * smooth((c['t1'] - t) / FOUT), smooth((t - c['t0']) / FIN)


def draw_caption(x, t, c):
    a, u = caption_env(t, c)
    if a <= 0:
        return x
    S = scrim()
    st = c['style']
    if st == 'hero':
        size = 150
        x = x * (1 - S['c'] * 0.45 * a)
        im = text_img(c['en'], F_EN, size, 0.0, WHITE)
        return shadowed(x, im, W / 2, H * 0.30 + (1 - u) * 12, a)      # above the car, clear of the body
    if st == 'claim2':
        main, sub = c['en'].split('\n')
        x = x * (1 - S['g'] * 0.72 * a)
        im = text_img(main, F_EN, 62, 0.05, WHITE)
        x = shadowed(x, im, W / 2, H * 0.80 + (1 - u) * 14, a)
        im2 = text_img(sub, F_READ, 44, 0.12, (236, 226, 204))
        return shadowed(x, im2, W / 2, H * 0.80 + 86 + (1 - u) * 14, a)
    if st == 'black':
        size = 100
        lines = c['en'].split('\n') if '\n' in c['en'] else _wrap(c['en'], F_EN, size, 1700)
        for i, ln in enumerate(lines):
            x = shadowed(x, text_img(ln, F_EN, size, 0.0, WHITE), W / 2, H * 0.735 + i * size * 1.16 + (1 - u) * 12, a)
        return x
    size = 108 if st == 'line' else 76
    x = x * (1 - S['g'] * 0.70 * a)
    lines = _wrap(c['en'], F_EN, size, 1700 if st == 'line' else 1300)
    lh = size * 1.16
    base = H * 0.80 - (len(lines) - 1) * lh / 2
    for i, ln in enumerate(lines):
        im = text_img(ln, F_EN, size, 0.0 if st == 'line' else 0.06, WHITE)
        x = shadowed(x, im, W / 2, base + i * lh + (1 - u) * 14, a)
    return x


def end_card(x, t):
    t0 = MARK['endcard']
    if t < t0:
        return x
    e1 = smooth((t - t0) / 0.5)
    e2 = smooth((t - t0 - 0.35) / 0.5)
    e3 = smooth((t - t0 - 0.7) / 0.5)
    cy = 790
    x = shadowed(x, text_img('和の心、世界を守る', FONT_JP, 50, 0.22, GOLD), W / 2, cy, e1)
    x = rule(x, W / 2, cy + 44, 200 * e2, e2 * 0.8)
    x = shadowed(x, text_img('THE SPIRIT OF JAPAN, PROTECTING THE WORLD.', F_READ, 34, 0.16, WHITE), W / 2, cy + 88, e2)
    x = shadowed(x, text_img('CERTIFIED INSTALLER NETWORK   ·   takaifilms.jp', F_READ, 32, 0.10, (215, 215, 215)),
                 W / 2, cy + 150, e3)
    return x


# ---------------------------------------------------------------- plates
def cg_img(d, fi):
    files = sorted(glob.glob(d + '/f_*.jpg'))
    first = int(os.path.basename(files[0])[2:6]); last = int(os.path.basename(files[-1])[2:6])
    fi = max(first, min(int(fi), last))
    return cv2.cvtColor(cv2.imread(f'{d}/f_{fi:04d}.jpg'), cv2.COLOR_BGR2RGB)


def stream(path, ss, n_out, speed=1.0):
    """Like look.stream, but the decoder is always reaped when the generator is closed."""
    sw, sh, sfps, dur = probe(path)
    assert sw >= 1920 and sh >= 1080, (path, sw, sh)
    src_len = n_out / FPS * speed + 0.5
    vf = [f'scale={W}:{H}:flags=lanczos+accurate_rnd+full_chroma_int', f'setpts=PTS/{speed}', f'fps={FPS}']
    if speed < 0.99:
        vf[-1] = f"minterpolate=fps={FPS}:mi_mode=blend"
    cmd = ['ffmpeg', '-v', 'error', '-ss', f'{ss:.3f}', '-t', f'{src_len:.3f}', '-i', path,
           '-vf', ','.join(vf), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    nb = W * H * 3
    last = None
    try:
        for i in range(n_out):
            b = p.stdout.read(nb)
            if len(b) == nb:
                last = np.frombuffer(b, np.uint8).reshape(H, W, 3)
            yield last
    finally:
        p.stdout.close(); p.kill(); p.wait()


def one_frame(src, ss):
    sw, sh_, _, _ = probe(src)
    assert sw >= 1920 and sh_ >= 1080, src
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0.0, ss):.3f}', '-i', src, '-frames:v', '1', '-vf',
                          f'scale={W}:{H}:flags=lanczos+accurate_rnd+full_chroma_int', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw[:W * H * 3], np.uint8).reshape(H, W, 3)


def render(out, t_a=0.0, t_b=None, stills=None):
    t_b = END if t_b is None else t_b
    n0, n1 = int(round(t_a * FPS)), int(round(t_b * FPS))
    enc = None
    if not stills:
        enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                                '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
                                '-tune', 'film', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                                '-color_trc', 'bt709', out], stdin=subprocess.PIPE)
    want = None if not stills else set(int(round(s * FPS)) for s in stills)
    streams = {}
    for fi in range(n0, n1):
        t = fi / FPS
        if want is not None and fi not in want:
            continue
        x = np.zeros((H, W, 3), np.float32)
        for k, sh in enumerate(SHOTS):
            if not (sh['t0'] <= t < sh['t1']):
                continue
            if sh['kind'] == 'cg':
                img = cg_img(sh['dir'], (t - sh['t0']) * FPS * sh['speed'] + sh['f0'])
                if 'impact' in sh['dir']:
                    x = grade(img, cg=True, exp=0.0, sat=0.8, wb=(0.96, 0.99, 1.05))
                else:
                    x = grade(img, cg=True, exp=0.05 if 'heal' in sh['dir'] else 0.0, sat=1.0)
                if 'logo' in sh['dir']:
                    x = np.clip(x + 0.7 * (x - cv2.GaussianBlur(x, (0, 0), 1.1)), 0, None)
                continue
            tl = t - sh['t0']
            if want is None:
                if k not in streams:
                    nf = int(round((sh['t1'] - sh['t0']) * FPS)) + 2
                    for s in streams.values():
                        s.close()
                    streams = {k: stream(sh['src'], sh['ss'] + tl * sh['speed'], nf, sh['speed'])}
                img = next(streams[k])
            else:
                img = one_frame(sh['src'], sh['ss'] + tl * sh['speed'])
            u = tl / (sh['t1'] - sh['t0'])
            zz = sh['z'][0] + (sh['z'][1] - sh['z'][0]) * u
            cx = sh['cx'][0] + (sh['cx'][1] - sh['cx'][0]) * u
            cy = sh['cy'][0] + (sh['cy'][1] - sh['cy'][0]) * u
            g = sh['g']
            x = grade(frame_at(img, zz, cx, cy), exp=g.get('exp', 0.0), sat=g.get('sat', 0.9),
                      wb=g.get('wb', (1, 1, 1)), contrast=g.get('contrast', 1.12), black=0.004)
        # top darkening so the counter always reads
        a = track('a', t, 0.0) * (1 - smooth(track('m', t, 1.0)))
        if a > 0.003:
            x = x * (1 - scrim()['t'] * 0.55 * a)
        if MARK['dip'] - 0.45 <= t < MARK['logo']:
            x = x * (1 - smooth((t - (MARK['dip'] - 0.45)) / 0.4))
        if t >= END - 1.0:
            x = x * smooth((END - t) / 1.0)
        for c in CAPS:
            x = draw_caption(x, t, c)
        x = draw_counter(x, t)
        x = end_card(x, t)
        in_cg = t >= MARK['logo'] or MARK['heal'] <= t < MARK['heal'] + 6.5
        x = finish(x, fi, hal=0.12, grain_amt=0.010 if in_cg else 0.015, vig=0.22)
        u8 = to_u8(x)
        if enc:
            enc.stdin.write(u8.tobytes())
        else:
            cv2.imwrite(f'{out}_{t:06.2f}.jpg', cv2.cvtColor(u8, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 93])
        if fi % 60 == 0:
            print('frame', fi, '/', n1, flush=True)
    for s in streams.values():
        s.close()
    if enc:
        enc.stdin.close(); enc.wait()


def timeline_json(path):
    j = dict(end=END, beat=BEAT, marks=MARK, captions=CAPS, clicks=CLICKS, rolls=ROLLS,
             shots=[dict(kind=s['kind'], t0=s['t0'], t1=s['t1'], src=os.path.basename(s.get('src', s.get('dir', ''))))
                    for s in SHOTS])
    json.dump(j, open(path, 'w'), indent=1, default=float)


if __name__ == '__main__':
    if sys.argv[1] == 'timeline':
        timeline_json(sys.argv[2] if len(sys.argv) > 2 else V5 + '/timeline_b.json')
        for c in CAPS:
            print(f"{c['t0']:6.2f}-{c['t1']:6.2f} hold {c['hold']:.2f}  {c['en']}")
        for s in SHOTS:
            print(f"   shot {s['t0']:6.2f}-{s['t1']:6.2f} {os.path.basename(s.get('src', s.get('dir', '')))}")
        print('marks', {k: round(v, 2) for k, v in MARK.items()})
        print('clicks', CLICKS)
        sys.exit()
    st = os.environ.get('STILLS')
    if st:
        render(sys.argv[1], 0, END, [float(s) for s in st.split(',')])
    else:
        a = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        b = float(sys.argv[3]) if len(sys.argv) > 3 else END
        render(sys.argv[1], a, b)
