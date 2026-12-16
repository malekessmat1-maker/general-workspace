"""TAKAI launch film v4 "THE OWNER'S MIND" (readability pass + pushed mind device). 16:9, 1920x1080, 30 fps.

python3 film4.py timeline                 write timeline.json (shots, captions, locks, heartbeats) for mix4.py
python3 film4.py OUT.mp4 [T0 T1]          render frames in [T0, T1) to x264 CRF 14
STILLS=12.0,26.9 python3 film4.py PREFIX  graded stills only

The timeline is BUILT from reading time: every caption holds fully on screen for
max(2.4 s, 0.9 s + 0.12 s per character of the English line), with 0.25 s in and 0.25 s out.
Reuses src-v2/look.py (grade, grain, type) and the v2 Blender plates (impact / heal / logo).
"""
import os, sys, glob, math, json
import numpy as np, cv2, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src-v2'))
from look import *

FONT_JP = WORK + '/fonts/ShipporiMincho-500-v3.ttf'
IFD = '/usr/share/fonts/opentype/inter/'
F_EN = IFD + 'InterDisplay-SemiBold.otf'
F_HERO = IFD + 'InterDisplay-Medium.otf'
F_LAB = IFD + 'InterDisplay-Bold.otf'
F_READ = IFD + 'InterDisplay-Medium.otf'
V2, V3, V4 = WORK + '/v2', WORK + '/v3', WORK + '/v4'
MK = V3 + '/clips/mk'
PX = V3 + '/clips/px/'
PX4 = V4 + '/clips/'
CG = V2 + '/cg/'

COLD = dict(wb=(0.92, 0.98, 1.10), sat=0.62, exp=-0.15, contrast=1.16)
WARM = dict(wb=(1.07, 1.0, 0.90), sat=0.98, exp=0.0, contrast=1.10)
CYAN = (196, 226, 236)
RED = (232, 70, 52)
FIN, FOUT = 0.25, 0.25


def hold_for(text):
    return max(2.4, 0.9 + 0.12 * len(text))


def fr(t):  # snap to frame
    return round(t * FPS) / FPS


# ---------------------------------------------------------------- timeline builder
SHOTS, CAPS, LOCKS, FLASHES, HEART = [], [], [], [], []
MARK = {}


def shot(t0, t1, src, ss, speed=1.0, z=(1.0, 1.05), cx=(0.5, 0.5), cy=(0.5, 0.5), g=COLD, **kw):
    d = dict(kind='v', t0=fr(t0), t1=fr(t1), src=src, ss=ss, speed=speed, z=z, cx=cx, cy=cy, g=dict(g))
    d['g'].update(kw)
    SHOTS.append(d)
    return d


def cap(t_in, jp, en, style='line'):
    h = hold_for(en)
    t_in = fr(t_in)
    t_out = fr(t_in + FIN + h + FOUT)
    CAPS.append(dict(t0=t_in, t1=t_out, jp=jp, en=en, style=style, hold=round(t_out - t_in - FIN - FOUT, 3)))
    return t_out


def beat(t, src, ss, jp, en, style='line', pre=0.15, post=0.2, **kw):
    """One shot carrying one caption. Returns the shot end time."""
    t_out = cap(t + pre, jp, en, style)
    end = fr(t_out + post)
    shot(t, end, src, ss, **kw)
    return end


def scan(t, src, ss, rings, move=0.4, g=COLD, speed=1.0):
    """Plate moves for `move` s then freezes. Each ring: (dt_lock, cx, cy, r, label, readout).
    Each ring's label stays fully on for its reading time, then the scan ends."""
    t = fr(t)
    tf = fr(t + move)
    end = tf
    rr = []
    for (dt, cx, cy, r, lab, ro) in rings:
        tl = fr(tf + dt)
        txt = f'{lab} — {ro}'
        full = fr(tl + 0.35)                  # ring drawn + label in
        e = fr(full + hold_for(txt) + 0.15)
        end = max(end, e)
        rr.append(dict(t=tl, cx=cx, cy=cy, r=r, label=lab, readout=ro, hold=round(hold_for(txt), 2)))
        LOCKS.append(tl)
    d = shot(t, end, src, ss, speed=speed, z=(1.0, 1.0), g=g)
    d.update(kind='scan', tf=tf, rings=rr)
    return end


def build():
    t = 0.7
    # ---------------- ACT 1: the obsessions
    shot(0.7, 2.7, MK + '4257.mp4', 0.60, 0.8, z=(1.0, 1.06))
    t = 2.7
    t = beat(t, MK + '66.mp4', 8.6, 'いつも、いちばん遠くに停める。', 'You park at the far end.', z=(1.0, 1.08), exp=0.1)
    t = beat(t, MK + '41571.mp4', 4.6, '小石の音が、全部聞こえる。', 'You hear every pebble.', z=(1.0, 1.05))
    MARK['pebble'] = t
    MARK['wash'] = t
    t = beat(t, MK + '63.mp4', 3.0, 'その跡、今日もう三回見た。', "You've checked that mark three times today.",
             speed=0.7, z=(1.03, 1.12))
    MARK['act2'] = t
    # ---------------- ACT 2: the mind scans
    t = scan(t, PX + 'door.mp4', 12.0, [(0.0, 1090, 560, 160, 'THE DOOR', '34 CM AWAY')])
    FLASHES.append((t + 0.05, 4, 'impact', 44))
    t = scan(t, MK + '1919.mp4', 6.0, [(0.0, 1560, 850, 140, 'THE TRUCK', '18 M AHEAD'),
                                        (0.3, 520, 930, 95, 'THE GRAVEL', '112 KM/H')])
    FLASHES.append((t + 0.05, 4, 'heal', 1))
    t = scan(t, PX4 + 'wash30421.mp4', 40.2, [(0.0, 700, 520, 170, 'THE BRUSH', '1,200 RPM'),
                                              (0.3, 1250, 540, 150, 'THE GRIT', '0.1 MM')])
    FLASHES.append((t + 0.05, 5, 'impact', 47))
    # the obsessive rewind
    MARK['again'] = t
    t_again = cap(t + 0.2, None, 'Again.', 'hero')
    end = fr(max(t_again + 0.25, t + 3.4))
    SHOTS.append(dict(kind='rewind', t0=t, t1=end, g=dict(COLD)))
    t = end
    MARK['cut'] = t
    # ---------------- SILENCE
    t2 = cap(t + 0.7, None, 'We know.', 'hero')
    # "We know." gets a longer hold than the minimum: breathing room
    CAPS[-1]['t1'] = fr(CAPS[-1]['t1'] + 0.6); CAPS[-1]['hold'] = round(CAPS[-1]['hold'] + 0.6, 3); t2 = CAPS[-1]['t1']
    t3 = cap(t2 + 1.1, None, 'We think about it too.', 'hero')
    CAPS[-1]['t1'] = fr(CAPS[-1]['t1'] + 0.5); CAPS[-1]['hold'] = round(CAPS[-1]['hold'] + 0.5, 3); t3 = CAPS[-1]['t1']
    t = fr(t3 + 0.6)
    MARK['turn'] = t
    # ---------------- THE TURN: one last lock, then the mind lets go
    tl = scan(t, MK + '63.mp4', 0.6, [(0.0, 1000, 470, 150, 'THE MARK', '0.2 MM')], move=0.6, speed=0.7)
    SHOTS[-1]['release'] = fr(tl)            # ring breaks, colour floods back
    SHOTS[-1]['t1'] = fr(tl + 1.0)
    t = SHOTS[-1]['t1']
    MARK['heal'] = t
    # ---------------- ACT 3: the release
    t_c = cap(t + 0.4, '自己修復', "It heals. So you don't have to.", 'line')
    heal_end = fr(t_c + 0.3)
    SHOTS.append(dict(kind='cg', t0=t, t1=heal_end, dir=CG + 'heal', f0=1, speed=134 / ((heal_end - t) * FPS), g={}))
    t = heal_end
    MARK['breathe'] = t          # music downbeat lands here
    t = beat(t, MK + '41563.mp4', 2.0, None, 'Breathe.', 'hero', g=WARM, z=(1.0, 1.05))
    t = beat(t, PX + 'dirt58111.mp4', 7.0, '避けてきた道を、走ろう。', 'Drive the road you avoided.', g=WARM, z=(1.0, 1.05))
    t = beat(t, MK + '52450.mp4', 3.0, '自己修復フィルム ・ 日本製', 'SELF-HEALING FILM. MADE IN JAPAN.', 'claim', g=WARM)
    t = beat(t, MK + '41583.mp4', 8.0, '5年〜生涯保証', '5-YEAR TO LIFETIME WARRANTY.', 'claim', g=WARM)
    t = beat(t, MK + '52452.mp4', 13.0, '恐れずに、愛そう。', 'Love it without the fear.', 'line', g=WARM, z=(1.0, 1.06))
    MARK['dip'] = t
    t_logo = fr(t + 0.5)
    MARK['logo'] = t_logo
    end = fr(t_logo + 7.3)
    SHOTS.append(dict(kind='cg', t0=t_logo, t1=end, dir=CG + 'logo', f0=1, speed=1.0, g={}))
    MARK['endcard'] = fr(t_logo + 1.3)
    MARK['end'] = end
    # heartbeats: calm in act 1 (64 bpm), accelerating through act 2 (84 -> 150 bpm), none in silence,
    # slow again in the turn (60 bpm) until release
    tb = 0.35
    while tb < MARK['act2']:
        HEART.append(round(tb, 3)); tb += 60 / 64
    tb = MARK['act2'] + 0.05
    span = MARK['cut'] - MARK['act2']
    while tb < MARK['cut'] - 0.1:
        u = (tb - MARK['act2']) / span
        HEART.append(round(tb, 3)); tb += 60 / (84 + 66 * u ** 1.3)
    tb = MARK['turn'] + 0.3
    while tb < SHOTS[[s.get('release') is not None for s in SHOTS].index(True)]['release']:
        HEART.append(round(tb, 3)); tb += 60 / 60


build()
END = MARK['end']


# ---------------------------------------------------------------- type
def _wrap(text, font, size, maxw=1640):
    f = ImageFont.truetype(font, size)
    if f.getlength(text) <= maxw:
        return [text]
    words = text.split(' ')
    best = None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        w = max(f.getlength(a), f.getlength(b))
        if best is None or w < best[0]:
            best = (w, [a, b])
    return best[1]


_SH = {}
def scrim(strength):
    if 'g' not in _SH:
        y = np.linspace(0, 1, H, dtype=np.float32)
        _SH['g'] = (np.clip((y - 0.45) / 0.40, 0, 1) ** 1.3)[:, None, None]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.42)) ** 2 + ((yy - H / 2) / (H * 0.30)) ** 2)
        _SH['c'] = np.clip(1.2 - r, 0, 1)[..., None] ** 1.2
    return _SH


def shadowed(x, rgba, cx, cy, a, blur=0.0):
    """Text with a soft drop shadow (no glow): readable on bright plates."""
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
    if blur > 0.25:
        L = L.copy(); L[..., 3] = cv2.GaussianBlur(L[..., 3], (0, 0), blur)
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
    a = smooth((t - c['t0']) / FIN) * smooth((c['t1'] - t) / FOUT)
    u = smooth((t - c['t0']) / FIN)
    return a, u


def draw_caption(x, t, c):
    a, u = caption_env(t, c)
    if a <= 0:
        return x
    S = scrim(0)
    if c['style'] == 'hero':
        size = 150
        x = x * (1 - S['c'] * 0.45 * a)
        lines = _wrap(c['en'], F_HERO, size, 1700)
        cy0 = H / 2 - (len(lines) - 1) * size * 0.6
        for i, ln in enumerate(lines):
            im = text_img(ln, F_HERO, size, 0.0, WHITE)
            x = shadowed(x, im, W / 2, cy0 + i * size * 1.2 + (1 - u) * 12, a)
        if c['jp']:
            x = shadowed(x, text_img(c['jp'], FONT_JP, 36, 0.18, GOLD), W / 2, cy0 - 120, a)
        return x
    size = 108 if c['style'] == 'line' else 84
    font = F_EN
    x = x * (1 - S['g'] * 0.70 * a)
    lines = _wrap(c['en'], font, size, 1680)
    lh = size * 1.16
    base = H * 0.80 - (len(lines) - 1) * lh / 2
    for i, ln in enumerate(lines):
        im = text_img(ln, font, size, 0.0 if c['style'] == 'line' else 0.04, WHITE)
        x = shadowed(x, im, W / 2, base + i * lh + (1 - u) * 14, a)
    if c['jp']:
        x = shadowed(x, text_img(c['jp'], FONT_JP, 34, 0.18, GOLD), W / 2, base - size * 0.82, a)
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


def one_frame(src, ss):
    """Single decoded frame (own process, always reaped: no leaked decoders)."""
    sw, sh_, _, _ = probe(src)
    assert sw >= 1920 and sh_ >= 1080, src
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0.0, ss):.3f}', '-i', src, '-frames:v', '1', '-vf',
                          f'scale={W}:{H}:flags=lanczos+accurate_rnd+full_chroma_int', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw[:W * H * 3], np.uint8).reshape(H, W, 3)


# rewind: (src, ss_end, n_frames_back, step) chunks played backwards with a stutter
REWIND = [(PX + 'door.mp4', 12.5, 'door'), (MK + '1919.mp4', 6.5, 'truck'), (PX4 + 'wash30421.mp4', 40.7, 'brush'),
          (MK + '4257.mp4', 3.2, 'eye')]


def rewind_frame(t, sh):
    """Obsessive rewind: each plate plays backwards at 2x in 0.85 s chunks; every 5th frame repeats twice (stutter)."""
    tl = t - sh['t0']
    k = int(tl / 0.85) % len(REWIND)
    src, ss_end, name = REWIND[k]
    j = int(round((tl - k * 0.85) * FPS))
    j = j - (j // 5)           # stutter: hold a frame every 5
    return one_frame(src, ss_end - j * 2 / FPS), name


def ring_overlay(ov, cx, cy, r, p, q, lab_side):
    cv2.ellipse(ov, (int(cx * 4), int(cy * 4)), (int(r * 4), int(r * 4)), -90, 0, 360 * p, 255, 3, cv2.LINE_AA, 2)
    if q > 0:
        for ang in (0, 90, 180, 270):
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            p0 = (int((cx + ca * (r + 10)) * 4), int((cy + sa * (r + 10)) * 4))
            p1 = (int((cx + ca * (r + 10 + 28 * q)) * 4), int((cy + sa * (r + 10 + 28 * q)) * 4))
            cv2.line(ov, p0, p1, 255, 3, cv2.LINE_AA, 2)
        sd = lab_side
        lx0, ly0 = cx + sd * r * 0.707, cy - r * 0.707
        lx1, ly1 = lx0 + sd * 55 * q, ly0 - 55 * q
        lx2 = lx1 + sd * 300 * q
        cv2.line(ov, (int(lx0 * 4), int(ly0 * 4)), (int(lx1 * 4), int(ly1 * 4)), 255, 2, cv2.LINE_AA, 2)
        cv2.line(ov, (int(lx1 * 4), int(ly1 * 4)), (int(lx2 * 4), int(ly1 * 4)), 255, 2, cv2.LINE_AA, 2)
        return lx1, ly1
    return None


def scan_fx(x, t, sh):
    if t < sh['tf']:
        return x
    rel = sh.get('release')
    br = smooth((t - rel) / 0.9) if rel is not None and t >= rel else 0.0     # 0..1 the mind lets go
    # mask: union of rings (inside keeps colour)
    yy, xx = _grid()
    m = np.ones((H, W), np.float32)
    for rg in sh['rings']:
        if t < rg['t']:
            continue
        a = smooth((t - rg['t']) / 0.12)
        rad = rg['r'] * (1 + br * 8)
        d = np.sqrt((xx - rg['cx']) ** 2 + (yy - rg['cy']) ** 2)
        m = np.minimum(m, 1 - a * (1 - np.clip((d - rad * 0.92) / (rad * 0.5), 0, 1)))
    lock_any = any(t >= rg['t'] for rg in sh['rings'])
    if lock_any:
        drain = 1.0 - br
        L = (x @ LUMA)[..., None]
        grey = L * 0.55
        mm = (1 - m)[..., None]           # 1 inside rings
        x = x * (mm + (1 - mm) * (1 - drain)) + grey * (1 - mm) * drain
    ov = np.zeros((H, W), np.uint8)
    labels = []
    for rg in sh['rings']:
        if t < rg['t']:
            continue
        k = t - rg['t']
        p = smooth(k / 0.25)
        q = smooth((k - 0.2) / 0.15)
        side = -1 if rg['cx'] > 1250 else 1
        if br > 0:
            # ring breaks: 12 arcs fly outward and fade
            for s in range(12):
                a0 = s * 30 + 4
                rr = rg['r'] * (1 + 0.9 * br) + 40 * br * ((s * 7) % 5)
                cv2.ellipse(ov, (int(rg['cx'] * 4), int(rg['cy'] * 4)), (int(rr * 4), int(rr * 4)),
                            -90 + 25 * br * (1 if s % 2 else -1), a0, a0 + 22 * (1 - 0.6 * br),
                            int(255 * (1 - br)), 3, cv2.LINE_AA, 2)
            continue
        res = ring_overlay(ov, rg['cx'], rg['cy'], rg['r'], p, q, side)
        if res:
            labels.append((res, side, q, rg))
    ovf = ov.astype(np.float32)[..., None] / 255 * 0.95
    c = np.array(CYAN, np.float32) / 255
    x = x * (1 - ovf) + c * ovf
    for (lx1, ly1), side, q, rg in labels:
        lim = text_img(rg['label'], F_LAB, 40, 0.16, CYAN)
        rim = text_img(rg['readout'], F_READ, 34, 0.12, (235, 235, 235))
        ax = lx1 + side * 12
        lw = max(lim.shape[1], rim.shape[1])
        cxl = ax + side * lim.shape[1] / 2
        cxr = ax + side * rim.shape[1] / 2
        x = shadowed(x, lim, cxl, ly1 - 30, q)
        x = shadowed(x, rim, cxr, ly1 + 28, q)
    return x


_G = {}
def _grid():
    if 'g' not in _G:
        _G['g'] = np.mgrid[0:H, 0:W].astype(np.float32)
    return _G['g']


_V = {}
def pulse_vignette(x, t):
    """Heartbeat-synced squeeze of the frame edges (acts 2 and the turn)."""
    if not (MARK['act2'] <= t < MARK['cut'] or MARK['turn'] <= t < MARK['heal']):
        return x
    k = 0.0
    for hb in HEART:
        if hb <= t < hb + 0.5:
            k = max(k, math.exp(-(t - hb) / 0.11))
    if k < 0.01:
        return x
    if 'v' not in _V:
        yy, xx = _grid()
        r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) / math.sqrt(2)
        _V['v'] = (np.clip((r - 0.35) / 0.65, 0, 1) ** 1.5)[..., None]
    return x * (1 - 0.42 * k * _V['v'])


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
    streams, held = {}, {}
    for fi in range(n0, n1):
        t = fi / FPS
        if want is not None and fi not in want:
            continue
        x = np.zeros((H, W, 3), np.float32)
        for k, sh in enumerate(SHOTS):
            if not (sh['t0'] <= t < sh['t1']):
                continue
            g = sh['g']
            if sh['kind'] == 'cg':
                img = cg_img(sh['dir'], (t - sh['t0']) * FPS * sh['speed'] + sh['f0'])
                x = grade(img, cg=True, exp=0.05 if 'heal' in sh['dir'] else 0.0, sat=1.0)
                if 'logo' in sh['dir']:
                    x = np.clip(x + 0.7 * (x - cv2.GaussianBlur(x, (0, 0), 1.1)), 0, None)
                continue
            if sh['kind'] == 'rewind':
                img, name = rewind_frame(t, sh)
                x = grade(frame_at(img, 1.06, 0.5, 0.5), exp=-0.1, sat=0.35, wb=COLD['wb'], contrast=1.2, black=0.004)
                continue
            tl = t - sh['t0']
            frozen = sh['kind'] == 'scan' and t >= sh['tf']
            if want is None:
                if k not in streams:
                    nf = int(round((sh['t1'] - sh['t0']) * FPS)) + 2
                    tst = min(tl, sh['tf'] - sh['t0']) if sh['kind'] == 'scan' else tl
                    streams = {k: stream(sh['src'], sh['ss'] + tst * sh['speed'], nf, sh['speed'])}
                    held = {}
                if frozen and 'img' in held:
                    img = held['img']
                else:
                    img = next(streams[k]); held['img'] = img
            else:
                tsrc = (sh['tf'] - sh['t0']) if frozen else tl
                img = one_frame(sh['src'], sh['ss'] + tsrc * sh['speed'])
            u = tl / (sh['t1'] - sh['t0'])
            zz = sh['z'][0] + (sh['z'][1] - sh['z'][0]) * u
            if frozen:
                zz = 1.0 + 0.03 * smooth((t - sh['tf']) / 0.8)
            cx = sh['cx'][0] + (sh['cx'][1] - sh['cx'][0]) * u
            cy = sh['cy'][0] + (sh['cy'][1] - sh['cy'][0]) * u
            gg = dict(g)
            if sh.get('release') is not None and t >= sh['release']:
                b = smooth((t - sh['release']) / 0.9)       # colour floods back, warm
                gg['sat'] = g['sat'] + (1.0 - g['sat']) * b
                gg['wb'] = tuple(a + (c - a) * b for a, c in zip(g['wb'], WARM['wb']))
                gg['exp'] = g['exp'] + 0.25 * b
            x = grade(frame_at(img, zz, cx, cy), exp=gg.get('exp', 0.0), sat=gg.get('sat', 0.9),
                      wb=gg.get('wb', (1, 1, 1)), contrast=gg.get('contrast', 1.12), black=0.004)
            if sh['kind'] == 'scan':
                x = scan_fx(x, t, sh)
        for (ft, nfr, d, cf) in FLASHES:
            if ft <= t < ft + nfr / FPS:
                j = int(round((t - ft) * FPS))
                x = grade(cg_img(CG + d, cf + j), cg=True, exp=-0.2, sat=0.25, wb=(0.9, 0.98, 1.12)) * 0.85
        x = pulse_vignette(x, t)
        if MARK['dip'] - 0.55 <= t < MARK['logo']:
            x = x * (1 - smooth((t - (MARK['dip'] - 0.55)) / 0.5))
        if MARK['logo'] <= t < MARK['logo'] + 0.5:
            x = x * smooth((t - MARK['logo']) / 0.5)
        if t >= END - 1.0:
            x = x * smooth((END - t) / 1.0)
        for c in CAPS:
            x = draw_caption(x, t, c)
        x = end_card(x, t)
        in_cg = t >= MARK['logo'] or MARK['heal'] <= t < MARK['breathe']
        x = finish(x, fi, hal=0.10 if t < MARK['heal'] else 0.14, grain_amt=0.010 if in_cg else 0.015, vig=0.24)
        u8 = to_u8(x)
        if enc:
            enc.stdin.write(u8.tobytes())
        else:
            cv2.imwrite(f'{out}_{t:06.2f}.jpg', cv2.cvtColor(u8, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 93])
        if fi % 60 == 0:
            print('frame', fi, '/', n1, flush=True)
    if enc:
        enc.stdin.close(); enc.wait()


def timeline_json(path):
    j = dict(end=END, marks=MARK, captions=CAPS, locks=LOCKS, heart=HEART,
             flashes=[f[0] for f in FLASHES],
             shots=[dict(kind=s['kind'], t0=s['t0'], t1=s['t1'], src=os.path.basename(s.get('src', s.get('dir', '')))) for s in SHOTS])
    json.dump(j, open(path, 'w'), indent=1, default=float)


if __name__ == '__main__':
    if sys.argv[1] == 'timeline':
        timeline_json(sys.argv[2] if len(sys.argv) > 2 else V4 + '/timeline.json')
        for c in CAPS:
            print(f"{c['t0']:6.2f}-{c['t1']:6.2f} hold {c['hold']:.2f}  {c['en']}")
        print('marks', {k: round(v, 2) for k, v in MARK.items()})
        sys.exit()
    st = os.environ.get('STILLS')
    if st:
        render(sys.argv[1], 0, END, [float(s) for s in st.split(',')])
    else:
        a = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        b = float(sys.argv[3]) if len(sys.argv) > 3 else END
        render(sys.argv[1], a, b)
