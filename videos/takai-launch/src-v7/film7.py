"""TAKAI launch film v7 "EARNED, rich edition". 16:9, 1920x1080, 30 fps.

Same picture timeline and music as v6b (imports film6), with a new typography and finishing layer:
  * bilingual supers: Shippori Mincho (JP, gold) over Cormorant Garamond (EN), per-character reveal
    (rise + blur-to-sharp + stagger), a hairline gold rule drawn from the centre, a light glint across the type
  * metallic gold heroes and title, breathing tracking
  * the warranty moment: a gold numeral counting 5 -> 15, "warranty from 5 up to 15 years"
  * 2.2:1 letterbox, drifting gold dust on the hero beats, richer end card

python3 film7.py OUT.mp4 [T0 T1]        render
STILLS=26,67.5 python3 film7.py PREFIX  stills
"""
import os, sys, math
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'src-v6'))
os.environ.setdefault('WORK_B', '/home/user/tools/takai-work-v7')
import film6 as F
from look import W, H, FPS, smooth
from PIL import Image, ImageDraw, ImageFont

FD = os.environ.get('FONTS7', '/home/user/tools/takai-work-v7/fonts/')
JP = FD + 'SM-700.ttf'
JP_X = FD + 'SM-800.ttf'
SER = FD + 'CG-600.ttf'
SER_B = FD + 'CG-700.ttf'
SER_I = FD + 'CG-600i.ttf'
SANS = '/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'
SANS_L = '/usr/share/fonts/opentype/inter/InterDisplay-Light.otf'
BAR = 103                                   # 2.2:1 letterbox

# ------------------------------------------------------------------ v7: the red roadster is replaced
# (src, occurrence) -> new source, start, zoom, cx, cy, exposure. Durations / timing are unchanged.
SWAP = {
    ('mk49', 0): ('px181536', 0.55, (1.00, 1.08), 0.05),      # headlights wake out of black
    ('mk66', 0): ('px181537', 2.0, (1.00, 1.14), 0.10),       # the reveal under "You earned this."
    ('mk44545', 0): ('px181533', 6.0, (1.02, 1.08), 0.05),    # pride: the car lit, head-on
    ('mk52427', 0): ('mk53', 1.0, (1.00, 1.06), 0.0),         # first drive: black hood in the sun
    ('mk63', 0): ('mk44651', 4.0, (1.00, 1.05), 0.0),         # the open road
    ('mk74', 0): ('px181533', 8.5, (1.00, 1.07), 0.08),       # flawless, under the lights
    ('mk63', 1): ('px181533', 0.4, (1.04, 1.10), 0.10),       # paint macro behind the warranty
    ('mk66', 1): ('px181536', 3.6, (1.00, 1.07), 0.08),       # "Protect what you earned."
    ('mk44554', 0): ('mk42522', 9.2, (1.04, 1.10), 0.05),     # the owner at night (no red car)
}
_seen = {}
for sh in F.SHOTS:
    if sh['kind'] != 'v':
        continue
    b = os.path.basename(sh['src'])[:-4]
    k = (b, _seen.get(b, 0)); _seen[b] = k[1] + 1
    if k in SWAP:
        src, ss, z, ex = SWAP[k]
        sh.update(src=F.C + src + '.mp4', ss=ss, z=z, cx=(0.5, 0.5), cy=(0.5, 0.5))
        sh['g'] = dict(F.NIGHT if (src.startswith('px18') or src == 'mk42522') else F.GOLDH); sh['g']['exp'] = ex
missing = [k for k in SWAP if k[1] >= _seen.get(k[0], 0)]
assert not missing, missing

# ------------------------------------------------------------------ captions (same timing as v6b)
T = [(c['t0'], c['t1']) for c in F.CAPS]
NEW = [
    dict(style='stamp', en='4:47 AM', jp='午前四時四十七分'),
    dict(style='line', en='Every alarm before sunrise.', jp='夜明け前の、目覚まし。'),
    dict(style='line', en='Every double shift.', jp='休みなく、重ねた日々。'),
    dict(style='line', en='Every \u201cnot this month.\u201d', jp='「今月は、我慢。」'),
    dict(style='hero', en='You earned this.', jp='あなたが、勝ち取ったもの。'),
    dict(style='line', en='The road doesn\u2019t care what it cost you.', jp='道は、その重みを知らない。', cold=True),
    dict(style='title', en='UNTOUCHABLE', jp='傷ひとつ、許さない。'),
    dict(style='line', en='Scratches fade. Pride stays.', jp='傷は消える。誇りは残る。'),
    dict(style='line', en='You gave everything for it.', jp='すべてを懸けて、手にした。'),
    dict(style='line', en='We give everything to protect it.', jp='だから、すべてを懸けて守る。'),
    dict(style='warranty', en='', jp='最長15年保証'),
    dict(style='hero', en='Protect what you earned.', jp='勝ち取ったものを、守り抜く。'),
]
assert len(NEW) == len(T)
CAPS7 = [dict(n, t0=a, t1=b) for n, (a, b) in zip(NEW, T)]

# ------------------------------------------------------------------ glyph layout
_LAY = {}
def layout(text, font, size, track=0.0):
    key = (text, font, size, track)
    if key in _LAY:
        return _LAY[key]
    f = ImageFont.truetype(font, size)
    asc, desc = f.getmetrics()
    pad = 30
    h = asc + desc + 2 * pad
    chars = []
    for i, ch in enumerate(text):
        x = f.getlength(text[:i]) + i * track * size
        if ch.strip():
            w = int(f.getlength(ch) + size * 0.4) + 2 * pad
            im = Image.new('L', (w, h), 0)
            ImageDraw.Draw(im).text((pad, pad), ch, font=f, fill=255)
            chars.append((x - pad, np.asarray(im, np.float32) / 255.0))
    total = f.getlength(text) + max(0, len(text) - 1) * track * size
    L = dict(chars=chars, w=int(total + 2 * pad + size * 0.4), h=h, pad=pad, asc=asc)
    _LAY[key] = L
    return L


_BL = {}
def blurred(m, lvl):
    if lvl <= 0:
        return m
    k = (id(m), lvl)
    if k not in _BL:
        if len(_BL) > 4000:
            _BL.clear()
        _BL[k] = cv2.GaussianBlur(m, (0, 0), lvl * 1.5)
    return _BL[k]


def ease_out(u):
    u = min(max(u, 0.0), 1.0)
    return 1 - (1 - u) ** 3


def reveal(L, tl, stagger=0.03, dur=0.55, rise=22, bmax=5, out=None):
    """alpha canvas of a laid-out line, characters revealed one after another. out=(t_from_end) for the exit."""
    cv = np.zeros((L['h'] + rise + 4, L['w']), np.float32)
    n = len(L['chars'])
    for i, (x0, m) in enumerate(L['chars']):
        p = (tl - i * stagger) / dur
        if p <= 0:
            continue
        e = ease_out(p)
        a = smooth(p * 1.4)
        lvl = int(round((1 - e) * bmax))
        dy = int(round((1 - e) * rise))
        mm = blurred(m, lvl) * a
        xi = int(round(x0)) + L['pad'] // 2
        h, w = mm.shape
        xa, xb = max(0, xi), min(cv.shape[1], xi + w)
        if xb <= xa:
            continue
        cv[dy:dy + h, xa:xb] = np.maximum(cv[dy:dy + h, xa:xb], mm[:, xa - xi:xb - xi])
    return cv[:L['h']] if rise == 0 else cv[:L['h']]


def full(L):
    return reveal(L, 99.0, rise=0, bmax=0)


# ------------------------------------------------------------------ colour fills
def grad_gold(h):
    y = np.linspace(0, 1, h, dtype=np.float32)
    stops = [(0.0, (255, 241, 205)), (0.38, (232, 196, 124)), (0.55, (190, 145, 70)), (0.72, (226, 186, 112)),
             (1.0, (150, 108, 48))]
    out = np.zeros((h, 3), np.float32)
    for c in range(3):
        out[:, c] = np.interp(y, [s[0] for s in stops], [s[1][c] for s in stops])
    return out[:, None, :] / 255.0


def fill(alpha, kind='white', glint=None, top=None, bottom=None):
    h, w = alpha.shape
    if kind == 'gold':
        # gradient only across the glyph body (top..bottom = cap region) so every size reads as metal
        g = grad_gold(h)
        rgb = np.broadcast_to(g, (h, w, 3)).copy()
    elif kind == 'cold':
        rgb = np.ones((h, w, 3), np.float32) * np.array([0.90, 0.94, 0.98], np.float32)
    else:
        rgb = np.ones((h, w, 3), np.float32) * np.array([0.965, 0.945, 0.905], np.float32)
    if glint is not None:
        xx = np.arange(w, dtype=np.float32)[None, :]
        yy = np.arange(h, dtype=np.float32)[:, None]
        d = (xx + yy * 0.45) - glint * (w + h)
        g = np.exp(-(d / (0.035 * w + 14)) ** 2)
        rgb = rgb + g[..., None] * np.array([1.0, 0.95, 0.85], np.float32) * 0.85
    rgba = np.concatenate([np.clip(rgb, 0, 1.6), alpha[..., None]], 2)
    return rgba


def comp(x, rgba, cx, cy, a=1.0, glow=0.0, glow_col=(1.0, 0.78, 0.42), shadow=0.75):
    if a <= 0.003:
        return x
    h, w = rgba.shape[:2]
    x0 = int(round(cx - w / 2)); y0 = int(round(cy - h / 2))
    xa, ya = max(0, x0), max(0, y0)
    xb, yb = min(W, x0 + w), min(H, y0 + h)
    if xb <= xa or yb <= ya:
        return x
    sub = rgba[ya - y0:yb - y0, xa - x0:xb - x0]
    al = sub[..., 3]
    reg = x[ya:yb, xa:xb]
    if shadow:
        s = cv2.GaussianBlur(al, (0, 0), 9)
        s2 = np.zeros_like(s); s2[5:] = s[:-5]
        reg = reg * (1 - (s2 * shadow * a)[..., None])
    if glow:
        gl = cv2.GaussianBlur(al, (0, 0), 16) * glow * a
        reg = reg + gl[..., None] * np.array(glow_col, np.float32)
    A = (al * a)[..., None]
    x[ya:yb, xa:xb] = reg * (1 - A) + sub[..., :3] * A
    return x


def hairline(x, cx, cy, half_w, a, col=(0.84, 0.70, 0.43)):
    if a <= 0.003 or half_w < 1:
        return x
    xs = np.arange(int(cx - half_w), int(cx + half_w))
    if len(xs) == 0:
        return x
    fade = 1 - np.abs((xs - cx) / half_w) ** 3
    y = int(cy)
    c = np.array(col, np.float32)
    al = (fade * a)[:, None]
    x[y, xs] = x[y, xs] * (1 - al) + c * al
    al2 = al * 0.35
    x[y + 1, xs] = x[y + 1, xs] * (1 - al2) + c * al2
    return x


# ------------------------------------------------------------------ scrims, dust
_S = {}
def bottom_scrim():
    if 'b' not in _S:
        y = np.linspace(0, 1, H, dtype=np.float32)
        _S['b'] = (np.clip((y - 0.42) / 0.40, 0, 1) ** 1.25)[:, None, None]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.45)) ** 2 + ((yy - H * 0.33) / (H * 0.26)) ** 2)
        _S['c'] = (np.clip(1.15 - r, 0, 1) ** 1.3)[..., None]
        r2 = np.sqrt(((xx - W / 2) / (W * 0.48)) ** 2 + ((yy - H / 2) / (H * 0.42)) ** 2)
        _S['m'] = (np.clip(1.2 - r2, 0, 1) ** 1.1)[..., None]
    return _S


_RNG = np.random.default_rng(47)
DUST = dict(x=_RNG.uniform(0, 1, 90), y=_RNG.uniform(0, 1, 90), s=_RNG.uniform(0.6, 2.6, 90) ** 1.6,
            vx=_RNG.uniform(-0.006, 0.010, 90), vy=_RNG.uniform(-0.018, -0.004, 90), ph=_RNG.uniform(0, 6.28, 90))
def dust(x, t, a):
    if a <= 0.003:
        return x
    sw, sh = W // 4, H // 4
    cv = np.zeros((sh, sw), np.float32)
    for i in range(90):
        px = ((DUST['x'][i] + DUST['vx'][i] * t) % 1.0) * sw
        py = ((DUST['y'][i] + DUST['vy'][i] * t) % 1.0) * sh
        tw = 0.55 + 0.45 * math.sin(t * 1.7 + DUST['ph'][i])
        cv2.circle(cv, (int(px), int(py)), max(1, int(DUST['s'][i] * 0.6)), float(tw), -1, cv2.LINE_AA)
    cv = cv2.GaussianBlur(cv, (0, 0), 1.0)
    big = cv2.resize(cv, (W, H), interpolation=cv2.INTER_LINEAR)
    big = big + cv2.GaussianBlur(big, (0, 0), 6) * 0.8
    return x + (big * a * 0.22)[..., None] * np.array([1.0, 0.80, 0.48], np.float32)


# ------------------------------------------------------------------ styles
FIN7, FOUT7 = 0.25, 0.45

def exit_env(t, c):
    """1 -> 0 over the last FOUT7 s, with a small upward drift and blur."""
    r = (c['t1'] - t) / FOUT7
    return smooth(r)


def jp_en(x, t, c, cy_en, en_font=SER, en_size=96, jp_size=40, en_kind='white', jp_kind='gold', glint=True):
    tl = t - c['t0']
    ex = exit_env(t, c)
    drift = (1 - ex) * -14
    Le = layout(c['en'], en_font, en_size, 0.01)
    Lj = layout(c['jp'], JP, jp_size, 0.28)
    # JP first, then the rule, then EN
    aj = reveal(Lj, tl, stagger=0.045, dur=0.6, rise=14, bmax=4)
    ae = reveal(Le, tl - 0.25, stagger=0.022, dur=0.6, rise=24, bmax=6)
    if ex < 1:
        k = int(round((1 - ex) * 4))
        aj = cv2.GaussianBlur(aj, (0, 0), k * 1.5) if k else aj
        ae = cv2.GaussianBlur(ae, (0, 0), k * 1.5) if k else ae
    gp = (tl - 0.95) / 1.1
    g = gp if (glint and 0 <= gp <= 1) else None
    x = comp(x, fill(aj, jp_kind), W / 2, cy_en - en_size * 0.98 + drift, ex, glow=0.10)
    rw = min(1.0, max(0.0, (tl - 0.15) / 0.7))
    x = hairline(x, W / 2, cy_en - en_size * 0.60 + drift, 220 * ease_out(rw), 0.85 * ex)
    x = comp(x, fill(ae, en_kind, glint=g), W / 2, cy_en + drift, ex, glow=0.06 if en_kind != 'cold' else 0.0)
    return x


def draw7(x, t, c):
    if t < c['t0'] or t >= c['t1']:
        return x
    st = c['style']
    S = bottom_scrim()
    a_in = smooth((t - c['t0']) / 0.4)
    ex = exit_env(t, c)
    if st == 'line':
        x = x * (1 - S['b'] * 0.72 * a_in * ex)
        return jp_en(x, t, c, H * 0.765, en_kind='cold' if c.get('cold') else 'white')
    if st == 'stamp':
        tl = t - c['t0']
        L = layout(c['en'], SANS_L, 54, 0.32)
        a = reveal(L, tl, stagger=0.09, dur=0.25, rise=0, bmax=2)
        x = comp(x, fill(a, 'white'), W / 2, H * 0.47, ex, shadow=0)
        Lj = layout(c['jp'], JP, 26, 0.5)
        aj = reveal(Lj, tl - 0.5, stagger=0.04, dur=0.5, rise=8, bmax=3)
        x = hairline(x, W / 2, H * 0.47 + 46, 90 * ease_out((tl - 0.35) / 0.6), 0.8 * ex)
        return comp(x, fill(aj, 'gold'), W / 2, H * 0.47 + 84, ex * 0.9, shadow=0)
    if st == 'hero':
        tl = t - c['t0']
        x = x * (1 - S['c'] * 0.50 * a_in * ex)
        x = dust(x, t, 0.9 * a_in * ex)
        tr = 0.012 + 0.05 * (1 - ease_out(tl / 1.6))           # tracking settles in
        L = layout(c['en'], SER_I, 150, round(tr, 3))
        a = reveal(L, tl - 0.35, stagger=0.045, dur=0.8, rise=30, bmax=8)
        gp = (tl - 1.3) / 1.0
        rg = fill(a, 'gold', glint=gp if 0 <= gp <= 1 else None)
        cy = H * 0.29
        x = comp(x, rg, W / 2, cy + (1 - ex) * -16, ex, glow=0.30)
        Lj = layout(c['jp'], JP, 36, 0.32)
        aj = reveal(Lj, tl, stagger=0.05, dur=0.6, rise=10, bmax=4)
        x = hairline(x, W / 2, cy - 104, 170 * ease_out(tl / 0.8), 0.8 * ex)
        return comp(x, fill(aj, 'white'), W / 2, cy - 140 + (1 - ex) * -16, ex * 0.92)
    if st == 'title':
        tl = t - c['t0']
        x = dust(x, t, 0.8 * a_in * ex)
        tr = 0.20 + 0.06 * min(1.0, tl / 2.7)                   # breathing outward
        L = layout(c['en'], SER_B, 176, round(tr, 3))
        a = reveal(L, tl, stagger=0.05, dur=0.7, rise=0, bmax=10)
        gp = (tl - 0.9) / 1.1
        x = comp(x, fill(a, 'gold', glint=gp if 0 <= gp <= 1 else None), W / 2, H * 0.46, ex, glow=0.45)
        Lj = layout(c['jp'], JP, 40, 0.45)
        aj = reveal(Lj, tl - 0.7, stagger=0.06, dur=0.6, rise=10, bmax=4)
        x = hairline(x, W / 2, H * 0.46 + 112, 300 * ease_out((tl - 0.5) / 0.9), 0.9 * ex)
        return comp(x, fill(aj, 'white'), W / 2, H * 0.46 + 170, ex * 0.9)
    if st == 'warranty':
        return warranty(x, t, c)
    return x


def warranty(x, t, c):
    tl = t - c['t0']
    ex = exit_env(t, c)
    a_in = smooth(tl / 0.45)
    S = bottom_scrim()
    x = x * (1 - 0.62 * a_in * ex) * (1 - S['m'] * 0.0)
    x = dust(x, t, 0.6 * a_in * ex)
    cy = H * 0.47
    # count 5 -> 15
    p = ease_out((tl - 0.35) / 1.25)
    n = int(round(5 + 10 * p)) if tl > 0.35 else 5
    landed = tl - 1.6
    L = layout(str(n), JP_X, 250, 0.02)
    a = full(L)
    pop = 1.0
    if 0 <= landed < 0.35:
        pop = 1.0 + 0.06 * math.sin(math.pi * landed / 0.35)
    if pop != 1.0:
        a = cv2.resize(a, None, fx=pop, fy=pop, interpolation=cv2.INTER_LINEAR)
    gp = (landed - 0.1) / 1.0
    num_a = a_in * ex
    x = comp(x, fill(a, 'gold', glint=gp if 0 <= gp <= 1 else None), W / 2, cy - 30, num_a,
             glow=0.35 + (0.6 * math.exp(-max(0, landed) * 3.0) if landed >= 0 else 0))
    # JP above, labels below
    Lj = layout(c['jp'], JP_X, 44, 0.42)
    aj = reveal(Lj, tl - 0.1, stagger=0.05, dur=0.6, rise=10, bmax=4)
    x = comp(x, fill(aj, 'gold'), W / 2, cy - 235, ex, glow=0.12)
    Ly = layout('YEAR WARRANTY', SANS, 40, 0.46)
    ay = reveal(Ly, tl - 0.55, stagger=0.025, dur=0.5, rise=12, bmax=3)
    x = comp(x, fill(ay, 'white'), W / 2, cy + 175, ex)
    x = hairline(x, W / 2, cy + 218, 260 * ease_out((tl - 0.9) / 0.8), 0.9 * ex)
    Lf = layout('from 5 up to 15 years', SER_I, 46, 0.02)
    af = reveal(Lf, tl - 1.0, stagger=0.02, dur=0.5, rise=10, bmax=4)
    x = comp(x, fill(af, 'gold'), W / 2, cy + 262, ex)
    Lr = layout('SELF-HEALING   \u00b7   MADE IN JAPAN   \u00b7   CERTIFIED INSTALLERS', SANS_L, 25, 0.34)
    ar = reveal(Lr, tl - 1.65, stagger=0.008, dur=0.5, rise=6, bmax=2)
    return comp(x, fill(ar, 'white'), W / 2, cy + 330, ex * 0.92, shadow=0.5)


def end_card7(x, t):
    t0 = F.MARK['endcard']
    if t < t0:
        return x
    tl = t - t0
    x = dust(x, t, 0.5 * smooth(tl / 1.0))
    cy = 780
    Lj = layout('和の心、世界を守る', JP_X, 62, 0.30)
    aj = reveal(Lj, tl, stagger=0.09, dur=0.8, rise=16, bmax=6)
    gp = (tl - 1.4) / 1.2
    x = comp(x, fill(aj, 'gold', glint=gp if 0 <= gp <= 1 else None), W / 2, cy, 1.0, glow=0.25)
    x = hairline(x, W / 2, cy + 56, 240 * ease_out((tl - 0.6) / 0.9), 0.85)
    Le = layout('The Spirit of Japan, Protecting the World.', SER_I, 44, 0.02)
    ae = reveal(Le, tl - 0.8, stagger=0.015, dur=0.6, rise=10, bmax=4)
    x = comp(x, fill(ae, 'white'), W / 2, cy + 104, 1.0)
    Lu = layout('takaifilms.jp', SANS_L, 26, 0.30)
    au = reveal(Lu, tl - 1.5, stagger=0.02, dur=0.5, rise=6, bmax=2)
    return comp(x, fill(au, 'white'), W / 2, cy + 168, 0.8, shadow=0)


# ------------------------------------------------------------------ hook into film6.render
_orig_finish = F.finish
def finish7(x, fi, **kw):
    x = _orig_finish(x, fi, **kw)
    x[:BAR] = 0.0
    x[H - BAR:] = 0.0
    return x


def draw_all(x, t, c):
    # film6.render calls draw_caption once per v6 caption; we draw all v7 layers on the first call
    if c is F.CAPS[0]:
        for c7 in CAPS7:
            x = draw7(x, t, c7)
    return x


F.draw_caption = draw_all
F.end_card = end_card7
F.finish = finish7

if __name__ == '__main__':
    st = os.environ.get('STILLS')
    if st:
        F.render(sys.argv[1], 0, F.END, [float(s) for s in st.split(',')])
    else:
        a = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        b = float(sys.argv[3]) if len(sys.argv) > 3 else F.END
        F.render(sys.argv[1], a, b)
