"""SupaKoto film engine: shots, Ruqaa captions, the SupaKoto end card, run/stills.

A film script sets the module globals through `configure(...)` and calls `main()`.

    python3 film.py OUT.mp4 [T0 T1]          render (video only)
    STILLS=3,9.5 python3 film.py PREFIX      stills
"""
import os, sys, subprocess, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'takai-launch', 'src-v6'))
import look as L
_probe = L.probe
L.probe = lambda p: (lambda r: (max(r[0], 1920), max(r[1], 1080), r[2], r[3]))(_probe(p))

W, H, FPS = 1920, 1080, 30
BAR = 70
FONTS = '/home/user/tools/takai-work-v7/fonts/'
AR = FONTS + 'ArefRuqaaInk-Bold.ttf'
ENI = FONTS + 'CG-500i.ttf'
INTER = '/usr/share/fonts/opentype/inter/InterDisplay-Light.otf'
INTER_M = '/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'
INTER_T = '/usr/share/fonts/opentype/inter/InterDisplay-Thin.otf'
SKLOGO = '/home/user/supakoto/brand/sk_logo.png'
INK = np.array([245, 245, 244], np.float32) / 255
RED = np.array([191, 30, 46], np.float32) / 255
STAR = np.array([230, 180, 34], np.float32) / 255

WARM = dict(exp=-0.10, sat=0.78, wb=(1.04, 1.0, 0.94), contrast=1.10)
NIGHT = dict(exp=-0.05, sat=0.80, wb=(0.96, 1.0, 1.06), contrast=1.12)
COOL = dict(exp=-0.20, sat=0.62, wb=(0.96, 1.0, 1.05), contrast=1.10)
NEUTRAL = dict(exp=-0.08, sat=0.82, wb=(1.0, 1.0, 1.0), contrast=1.08)
HOT = dict(exp=0.02, sat=0.85, wb=(1.10, 1.0, 0.82), contrast=1.14)

XF = 0.20
CFG = dict(END=35.0, E0=30.4, SHOTS=[], CAPS=[], CTA_AR='', CTA_EN='', OVER=None, PRE=None,
           DIPS=(), FIN=dict(hal=0.12, grain_amt=0.020, vig=0.30), CAP_CY=0.775)


def configure(**k):
    CFG.update(k)


def smooth(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def ease_out(u):
    u = min(max(u, 0.0), 1.0)
    return 1 - (1 - u) ** 3


# ------------------------------------------------------------------ text
_T = {}
def text_alpha(text, font, size, rtl=False, track=0.0):
    key = (text, font, size, rtl, track)
    if key in _T:
        return _T[key]
    f = ImageFont.truetype(font, size)
    pad = 40
    if track:
        w = int(sum(f.getlength(c) for c in text) + track * size * (len(text) - 1)) + 2 * pad
    else:
        w = int(f.getlength(text, direction='rtl' if rtl else None)) + 2 * pad
    asc, desc = f.getmetrics()
    h = asc + desc + 2 * pad
    im = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(im)
    if track:
        x = pad
        for c in text:
            d.text((x, pad), c, font=f, fill=255)
            x += f.getlength(c) + track * size
    elif rtl:
        d.text((w - pad, pad), text, font=f, fill=255, anchor='ra', direction='rtl')
    else:
        d.text((pad, pad), text, font=f, fill=255)
    a = np.asarray(im, np.float32) / 255
    _T[key] = a
    return a


def word_widths(text, font, size):
    f = ImageFont.truetype(font, size)
    ws = text.split(' ')
    return [f.getlength(' '.join(ws[:k]), direction='rtl') for k in range(1, len(ws) + 1)], len(ws)


def put(x, a, color, right=None, cx=None, cy=0, alpha=1.0, shadow=0.55, blur=0.0, glow=0.0, left=None):
    if alpha <= 0.002:
        return x
    if blur > 0.05:
        a = cv2.GaussianBlur(a, (0, 0), blur)
    h, w = a.shape
    if left is not None:
        x0 = int(round(left))
    else:
        x0 = int(round((right - w) if right is not None else (cx - w / 2)))
    y0 = int(round(cy - h / 2))
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if xb <= xa or yb <= ya:
        return x
    m = a[ya - y0:yb - y0, xa - x0:xb - x0]
    reg = x[ya:yb, xa:xb]
    if shadow:
        s = cv2.GaussianBlur(m, (0, 0), 9) * shadow * alpha
        reg *= (1 - s[..., None])
    if glow:
        g = cv2.GaussianBlur(m, (0, 0), 14) * glow * alpha
        reg += g[..., None] * color * 0.6
    mm = (m * alpha)[..., None]
    reg[:] = reg * (1 - mm) + color * mm
    return x


def star_alpha(r, fill=1.0):
    """a five-point star mask of outer radius r, filled left-to-right by `fill`"""
    s = int(r * 2 + 8)
    im = Image.new('L', (s, s), 0)
    d = ImageDraw.Draw(im)
    pts = []
    for k in range(10):
        ang = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.42
        pts.append((s / 2 + rr * math.cos(ang), s / 2 + rr * math.sin(ang)))
    d.polygon(pts, fill=255)
    a = np.asarray(im, np.float32) / 255
    cols = np.clip((np.arange(s) - (s / 2 - r) - fill * 2 * r) * -0.5 + 0.5, 0, 1)
    return a, a * cols[None, :]


def stars(x, cx, cy, r, fill, alpha=1.0, n=5, gap=None):
    """a row of n stars; `fill` in stars (e.g. 4.8)"""
    gap = gap or r * 2.5
    for i in range(n):
        f = min(max(fill - i, 0.0), 1.0)
        full, part = star_alpha(r, f)
        px = cx + (i - (n - 1) / 2) * gap
        x = put(x, full, INK * 0.35, cx=px, cy=cy, alpha=alpha * 0.6, shadow=0)
        x = put(x, part, STAR, cx=px, cy=cy, alpha=alpha, shadow=0.3)
    return x


def caption(x, t, c):
    t0, t1, ar, en = c[:4]
    opt = c[4] if len(c) > 4 else {}
    if t < t0 - 0.01 or t > t1:
        return x
    tl = t - t0
    out = smooth((t1 - t) / 0.40)
    size = opt.get('size', 74)
    cy = int(H * opt.get('cy', CFG['CAP_CY']))
    if ar:
        a = text_alpha(ar, AR, size, rtl=True).copy()
        ws, n = word_widths(ar, AR, size)
        per = min(0.34, (t1 - t0) * 0.5 / n)
        k = tl / per
        i = int(min(n - 1, max(0, math.floor(k))))
        frac = ease_out(k - math.floor(k)) if k < n else 1.0
        prev = ws[i - 1] if i > 0 else 0.0
        rev = prev + (ws[i] - prev) * frac if k < n else ws[-1]
        pad = 40
        h, w = a.shape
        xs = np.arange(w, dtype=np.float32)
        edge = (w - pad) - rev
        m = np.clip((xs - edge + 26) / 26, 0, 1)
        a *= m[None, :]
        right = W // 2 + (w - 2 * pad) // 2 + pad
        x = put(x, a, opt.get('color', INK), right=right, cy=cy, alpha=out, shadow=0.6,
                blur=(1 - smooth(tl / 0.3)) * 2.0)
    if en:
        esz = opt.get('en_size', 34)
        e = text_alpha(en, ENI, esz)
        ea = smooth((tl - (0.35 if ar else 0.0)) / 0.5) * out * 0.9
        x = put(x, e, INK * 0.94, cx=W / 2, cy=cy + (size * 0.62 + esz * 0.55 if ar else 0), alpha=ea, shadow=0.5)
    if opt.get('by'):
        by = text_alpha(opt['by'], INTER, 22, track=0.30)
        ba = smooth((tl - 0.8) / 0.5) * out
        yb = cy + size * 0.62 + 34 * 0.55 + 52
        x = put(x, by, INK * 0.8, cx=W / 2, cy=yb, alpha=ba * 0.85, shadow=0.4)
        x = stars(x, W / 2, yb + 38, 11, 5.0 * smooth((tl - 0.9) / 0.6), alpha=ba)
    return x


# ------------------------------------------------------------------ end card
_logo = None
def logo(w=600):
    """emblem in SupaKoto red, wordmark in off-white, tagline in red"""
    global _logo
    if _logo is None:
        im = np.asarray(Image.open(SKLOGO).convert('RGBA'), np.float32) / 255
        rgb = np.zeros_like(im[..., :3]) + RED
        rgb[:800, 888:] = INK
        im = np.concatenate([rgb, im[..., 3:]], 2)
        h = int(im.shape[0] * w / im.shape[1])
        _logo = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    return _logo


_dust = None
def end_card(t):
    global _dust
    E0 = CFG['E0']
    x = np.zeros((H, W, 3), np.float32) + np.array([10, 10, 11], np.float32) / 255
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    if _dust is None:
        rng = np.random.default_rng(3)
        _dust = (rng.uniform(0, W, 70), rng.uniform(0, H, 70), rng.uniform(0.6, 2.0, 70), rng.uniform(0, 6.28, 70))
    g = np.exp(-(((xx - W / 2) / 560) ** 2 + ((yy - H * 0.42) / 260) ** 2)) * 0.10 * smooth((t - (E0 - 0.2)) / 1.2)
    x += g[..., None] * RED
    for px, py, r, ph in zip(*_dust):
        yv = (py - (t - (E0 - 0.4)) * 12 * r) % H
        a = 0.16 * (0.5 + 0.5 * math.sin(ph + t * 1.3)) * smooth((t - (E0 - 0.2)) / 1.0)
        cv2.circle(x, (int(px), int(yv)), int(r), tuple(float(v) * a for v in (RED * 0.5 + INK * 0.5)), -1, cv2.LINE_AA)
    lt = t - E0
    if lt > 0:
        lg = logo()
        s = 1.05 - 0.05 * ease_out(lt / 1.6)
        rgb, al = lg[..., :3], lg[..., 3]
        if abs(s - 1) > 1e-3:
            nw, nh = int(lg.shape[1] * s), int(lg.shape[0] * s)
            rgb = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_CUBIC)
            al = cv2.resize(al, (nw, nh), interpolation=cv2.INTER_CUBIC)
        b = (1 - smooth(lt / 0.9)) * 7
        if b > 0.05:
            al = cv2.GaussianBlur(al, (0, 0), b)
            rgb = cv2.GaussianBlur(rgb, (0, 0), b)
        gp = (lt - 0.9) / 0.9
        if 0 <= gp <= 1:
            hh, ww = al.shape
            xs = np.arange(ww)[None, :] - (gp * (ww + 300) - 150) + np.arange(hh)[:, None] * 0.5
            rgb = rgb + (np.exp(-(xs / 40) ** 2) * 0.5)[..., None]
        a = smooth(lt / 0.8)
        hh, ww = al.shape
        x0, y0 = W // 2 - ww // 2, int(H * 0.34) - hh // 2
        reg = x[y0:y0 + hh, x0:x0 + ww]
        m = (al * a)[..., None]
        reg[:] = reg * (1 - m) + np.clip(rgb, 0, 1.2) * m
    x = put(x, text_alpha('EXCLUSIVE TAKAI AGENT  ·  EGYPT & UAE', INTER, 22, track=0.45), INK * 0.75, cx=W / 2,
            cy=H * 0.535, alpha=smooth((t - (E0 + 0.7)) / 0.7), shadow=0)
    rw = 150 * ease_out((t - (E0 + 1.0)) / 0.8)
    if rw > 1:
        x = L.rule(x, W / 2, H * 0.575, rw, 0.9 * smooth((t - (E0 + 1.0)) / 0.4), color=RED)
    x = put(x, text_alpha(CFG['CTA_AR'], AR, 64, rtl=True), INK, cx=W / 2, cy=H * 0.64,
            alpha=smooth((t - (E0 + 1.3)) / 0.7), shadow=0, blur=(1 - smooth((t - (E0 + 1.3)) / 0.5)) * 3)
    x = put(x, text_alpha(CFG['CTA_EN'], ENI, 34), INK * 0.88, cx=W / 2, cy=H * 0.708,
            alpha=smooth((t - (E0 + 1.8)) / 0.7) * 0.92, shadow=0)
    x = put(x, text_alpha('supakoto.com', INTER_M, 24, track=0.25), RED * 1.25, cx=W / 2, cy=H * 0.78,
            alpha=smooth((t - (E0 + 2.2)) / 0.7), shadow=0)
    return x


# ------------------------------------------------------------------ picture
class Shot:
    """(t0, t1, src, ss, speed, (z0, z1), cx, cy, grade[, fx]).
    src: a video path, an image path (Ken Burns on a still) or a callable(t, u) -> float frame."""
    def __init__(self, s):
        self.t0, self.t1, self.path, self.ss, self.speed, self.z, self.cx, self.cy, self.g = s[:9]
        self.fx = s[9] if len(s) > 9 else None
        self.gen = None
        self.img = None

    def open(self, t):
        sw, sh, _, _ = L.probe(self.path)
        dw = 2560 if sw >= 2560 else 1920
        self.dw, self.dh = dw, dw * 9 // 16
        if sh * 16 != sw * 9:
            self.dh = int(round(dw * sh / sw))
        n = int(round((self.t1 + XF - t) * FPS)) + 2
        self.gen = L.stream(self.path, self.ss + (t - self.t0) * self.speed, n, self.speed, self.dw, self.dh)

    def raw(self, t, u):
        if callable(self.path):
            return self.path(t, u)
        if self.path.endswith(('.webp', '.jpg', '.png')):
            if self.img is None:
                im = Image.open(self.path).convert('RGB')
                sc = max(1920 / im.width, 1080 / im.height)
                im = im.resize((int(im.width * sc + 0.5), int(im.height * sc + 0.5)), Image.LANCZOS)
                l, tp = (im.width - 1920) // 2, int((im.height - 1080) * self.cy)
                self.img = np.ascontiguousarray(np.asarray(im)[tp:tp + 1080, l:l + 1920])
            f = self.img
        else:
            if self.gen is None:
                self.open(t)
            f = next(self.gen)
            if self.dh != self.dw * 9 // 16:
                y0 = (self.dh - self.dw * 9 // 16) // 2
                f = f[y0:y0 + self.dw * 9 // 16]
        z = self.z[0] + (self.z[1] - self.z[0]) * smooth(u * 0.9 + 0.05)
        f = L.frame_at(np.ascontiguousarray(f), z, self.cx, self.cy if self.img is None else 0.5)
        return L.grade(f, **self.g)

    def frame(self, t):
        u = (t - self.t0) / (self.t1 - self.t0)
        x = self.raw(t, u)
        if self.fx is not None:
            x = self.fx(x, t, u)
        return x


def render_frame(t, fi, shots):
    E0, END = CFG['E0'], CFG['END']
    frames = {}
    for s in shots:
        if s.t0 <= t < s.t1 + XF:
            frames[id(s)] = s.frame(t)
    cur = next((s for s in shots if s.t0 <= t < s.t1), None)
    prev = next((s for s in shots if cur is not None and abs(s.t1 - cur.t0) < 1e-6 and t < s.t1 + XF), None)
    if cur is None:
        x = np.zeros((H, W, 3), np.float32)
    else:
        x = frames[id(cur)]
        if prev is not None:
            a = smooth((t - cur.t0) / XF)
            x = frames[id(prev)] * (1 - a) + x * a
    if CFG['PRE']:
        x = CFG['PRE'](x, t)
    dip = 1 - smooth((t - (E0 - 1.0)) / 0.6)
    for d0, d1 in CFG['DIPS']:                 # brief dips to black
        dip *= 1 - math.sin(math.pi * min(max((t - d0) / (d1 - d0), 0), 1))
    x = x * dip
    x = L.finish(x, fi, **CFG['FIN'])
    if t >= E0 - 1.0:
        x = x + end_card(t) * smooth((t - (E0 - 1.0)) / 0.6)
    if CFG['OVER']:
        x = CFG['OVER'](x, t)
    for c in CFG['CAPS']:
        x = caption(x, t, c)
    if t > END - 0.7:
        x = x * smooth((END - t) / 0.7)
    x[:BAR] = 0
    x[H - BAR:] = 0
    if CFG.get('BARS'):
        x = CFG['BARS'](x, t)
    return L.to_u8(x)


def run(out, T0=0.0, T1=None, stills=None):
    SHOTS = CFG['SHOTS']
    T1 = CFG['END'] if T1 is None else T1
    if stills:
        for st in stills:
            fi = int(round(st * FPS))
            sh = [Shot(s) for s in SHOTS]
            Image.fromarray(render_frame(fi / FPS, fi, sh)).save(f'{out}_{st:06.2f}.jpg', quality=92)
            for s in sh:
                if s.gen is not None:
                    s.gen.close()
        return
    shots = [Shot(s) for s in SHOTS]
    f0, f1 = int(round(T0 * FPS)), int(round(T1 * FPS))
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                          '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
                          '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    for fi in range(f0, f1):
        t = fi / FPS
        p.stdin.write(render_frame(t, fi, shots).tobytes())
        if fi % 60 == 0:
            print(f'frame {fi} / {f1}', flush=True)
    p.stdin.close(); p.wait()


def main():
    st = os.environ.get('STILLS')
    if st:
        run(sys.argv[1], stills=[float(s) for s in st.split(',')])
    else:
        T0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        T1 = float(sys.argv[3]) if len(sys.argv) > 3 else None
        run(sys.argv[1], T0, T1)


# ------------------------------------------------------------------ shared effects
def tag(x, text, cx, cy, color=INK, alpha=1.0, size=20, track=0.4, font=INTER):
    return put(x, text_alpha(text, font, size, track=track), color, cx=cx, cy=cy, alpha=alpha, shadow=0)


def shimmer(x, t, amt=3.0, scale=60.0):
    """heat haze: a rising, wobbling displacement"""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dx = amt * np.sin(yy / scale * 2.1 + t * 9.0) * np.sin(xx / (scale * 3.1) + t * 2.3)
    dy = amt * 0.6 * np.sin(xx / scale * 1.7 - t * 7.0)
    return cv2.remap(x, xx + dx, yy + dy + 0.0, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def thermal(x, amt):
    """an inferno-palette thermal camera look, mixed in by amt"""
    if amt <= 0.001:
        return x
    lum = cv2.cvtColor(np.clip(x, 0, 1).astype(np.float32), cv2.COLOR_RGB2GRAY)
    lum = cv2.GaussianBlur(lum, (0, 0), 3)
    lum = np.clip((lum - 0.05) / 0.85, 0, 1) ** 0.8
    th = cv2.applyColorMap((lum * 255).astype(np.uint8), cv2.COLORMAP_INFERNO)[..., ::-1].astype(np.float32) / 255
    return x * (1 - amt) + th * amt


def rolling_number(x, value, cx, cy, size, font=INTER_T, color=INK, alpha=1.0, digits=None, comma=False):
    """an odometer: each digit scrolls; value may be fractional"""
    v = max(value, 0.0)
    n = digits or len(str(int(v)))
    f = ImageFont.truetype(font, size)
    dw = f.getlength('0') * 1.02
    slots = []
    for k in range(n):
        p = 10 ** (n - 1 - k)
        d = (v / p) % 10
        # lower digits roll continuously, higher ones only while the one below rolls over 9→0
        if k < n - 1:
            below = v % p
            frac = max(0.0, (below - (p - 1)) / 1.0) if p > 1 else 0
            d = math.floor(v / p) % 10 + min(frac, 1.0)
        slots.append(d)
    if comma and n > 3:
        slots.insert(n - 3, ',')
    total = sum(dw * (0.45 if s == ',' else 1) for s in slots)
    xl = cx - total / 2
    for s in slots:
        if s == ',':
            x = put(x, text_alpha(',', font, size), color, cx=xl + dw * 0.22, cy=cy, alpha=alpha, shadow=0.3)
            xl += dw * 0.45
            continue
        lo = int(math.floor(s)) % 10
        fr = s - math.floor(s)
        for dig, off in ((lo, -fr), ((lo + 1) % 10, 1 - fr)):
            if abs(off) >= 1:
                continue
            a = text_alpha(str(dig), font, size)
            x = put(x, a, color, cx=xl + dw / 2, cy=cy + off * size * 1.05, alpha=alpha * (1 - abs(off)) ** 1.5,
                    shadow=0.3)
        xl += dw
    return x


_streak = {}
def rain_streaks(x, t, amt=0.5, seed=1, n=420, slant=0.18, speed=2600.0, length=70):
    """falling rain in front of the lens: thin bright slanted streaks"""
    if amt <= 0.002:
        return x
    if seed not in _streak:
        r = np.random.default_rng(seed)
        _streak[seed] = (r.uniform(0, W, n), r.uniform(0, H, n), r.uniform(0.6, 1.4, n), r.uniform(0.3, 1.0, n))
    px, py, sp, br = _streak[seed]
    m = np.zeros((H, W), np.float32)
    for X, Y, s, b in zip(px, py, sp, br):
        y = (Y + t * speed * s) % (H + length) - length
        xx = (X + slant * (y - Y)) % W
        cv2.line(m, (int(xx), int(y)), (int(xx + slant * length * s), int(y + length * s)), float(b), 1, cv2.LINE_AA)
    m = cv2.GaussianBlur(m, (0, 0), 0.8)
    return x + m[..., None] * amt * 0.35


def contact(path, times, out, cols=4, w=480):
    """a QC sheet of frames from a rendered film"""
    ims = []
    for t in times:
        b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', path, '-frames:v', '1', '-vf',
                            f'scale={w}:{w * 9 // 16}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'],
                           capture_output=True).stdout
        im = np.frombuffer(b, np.uint8).reshape(w * 9 // 16, w, 3).copy()
        cv2.putText(im, str(t), (6, w * 9 // 16 - 8), 0, 0.6, (0, 255, 255), 1)
        ims.append(im)
    while len(ims) % cols:
        ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]))
