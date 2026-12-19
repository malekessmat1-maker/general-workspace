"""TAKAI "Her voice": a 33 s Egyptian-Arabic car monologue film (16:9, letterboxed).

The car speaks to her owner in hand-lettered Arabic with English underneath.
Cuts follow the piano phrases of the music (onsets 0.7, 4.2, 7.8, 11.3, 14.0, 16.2, 18.4, 21.9, 25.4, 29.0).

    python3 poem.py OUT.mp4 [T0 T1]          render (video only)
    STILLS=3,9.5 python3 poem.py PREFIX      stills
"""
import os, sys, subprocess, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'src-v6'))
import look as L

W, H, FPS = 1920, 1080, 30
END = 33.0
BAR = 70                                  # letterbox, ~2.04:1 like the reference
FONTS = '/home/user/tools/takai-work-v7/fonts/'
AR = FONTS + 'ArefRuqaaInk-Bold.ttf'
ENI = FONTS + 'CG-500i.ttf'
INTER = '/usr/share/fonts/opentype/inter/InterDisplay-Light.otf'
LOGO = '/home/user/tools/takai-work-v6/brand/logo.png'
D = '/home/user/takai-poem/dl/'
C = '/home/user/tools/takai-work-v7/clips/'
INK = np.array([242, 236, 224], np.float32) / 255
GOLD = np.array([222, 188, 122], np.float32) / 255

# grades: (exp, sat, wb, contrast)
WARM = dict(exp=-0.10, sat=0.78, wb=(1.04, 1.0, 0.94), contrast=1.10)
NIGHT = dict(exp=-0.05, sat=0.80, wb=(0.96, 1.0, 1.06), contrast=1.12)
DESERT = dict(exp=-0.18, sat=0.80, wb=(1.05, 1.0, 0.92), contrast=1.12)
COOL = dict(exp=-0.25, sat=0.60, wb=(0.97, 1.0, 1.04), contrast=1.10)

# t0, t1, path, src_in, speed, zoom(from,to), cx, cy, grade
SHOTS = [
    (0.0, 4.2, C + 'cv_8893.mp4', 1.0, 0.85, (1.06, 1.12), 0.40, 0.5, WARM),
    (4.2, 7.8, D + 'px376370.mp4', 3.0, 0.80, (1.04, 1.10), 0.55, 0.6, WARM),
    (7.8, 11.3, D + 'mk64.mp4', 1.0, 1.00, (1.10, 1.16), 0.45, 0.5, NIGHT),
    (11.3, 14.0, D + 'mk2026.mp4', 7.0, 1.00, (1.02, 1.08), 0.5, 0.5, NIGHT),
    (14.0, 16.2, C + 'mk53.mp4', 3.6, 0.90, (1.04, 1.08), 0.5, 0.5, WARM),
    (16.2, 18.4, D + 'mk4149.mp4', 1.0, 1.00, (1.06, 1.14), 0.5, 0.5, DESERT),
    (18.4, 21.0, D + 'px197898.mp4', 8.6, 1.00, (1.00, 1.06), 0.5, 0.5, DESERT),
    (21.9, 25.4, D + 'mk18308.mp4', 0.8, 1.60, (1.04, 1.10), 0.5, 0.5, COOL),
    (25.4, 28.6, C + 'px181537.mp4', 3.0, 1.00, (1.00, 1.08), 0.5, 0.52, NIGHT),
]
XF = 0.20                                 # crossfade length into the next shot

CAPS = [
    (0.5, 3.95, 'كل يوم بتعدّي جنبي...', 'Every day, you walk right past me...'),
    (4.45, 7.65, 'بس أنا حافظة لمسة إيدك.', 'but I know your touch by heart.'),
    (8.0, 11.15, 'أول ما تقرّب... بصحى.', 'The moment you come near... I wake up.'),
    (11.5, 13.95, 'ومعاك... أروح لآخر الدنيا.', 'With you, I would go to the end of the world.'),
    (14.2, 16.1, 'الشمس بتكويني...', 'The sun burns me...'),
    (16.4, 18.3, 'والرمل بيجرحني...', 'the sand cuts into me...'),
    (18.7, 20.95, 'وأنا ساكتة.', 'and I say nothing.'),
    (21.25, 25.25, 'مش طالبة كتير...', 'I am not asking for much...'),
    (25.65, 28.5, 'بس احميني... زي ما بحميك.', 'Just protect me... the way I protect you.'),
]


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
    """width of the first k words (RTL, right-aligned) for k = 1..n"""
    f = ImageFont.truetype(font, size)
    ws = text.split(' ')
    return [f.getlength(' '.join(ws[:k]), direction='rtl') for k in range(1, len(ws) + 1)], len(ws)


def put(x, a, color, right=None, cx=None, cy=0, alpha=1.0, shadow=0.55, blur=0.0, glow=0.0):
    """composite an alpha mask (top-left anchored by right-edge or centre) in colour onto float frame x"""
    if alpha <= 0.002:
        return x
    if blur > 0.05:
        a = cv2.GaussianBlur(a, (0, 0), blur)
    h, w = a.shape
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


def caption(x, t, c):
    t0, t1, ar, en = c
    if t < t0 - 0.01 or t > t1:
        return x
    tl = t - t0
    out = smooth((t1 - t) / 0.40)
    size = 74
    a = text_alpha(ar, AR, size, rtl=True).copy()
    ws, n = word_widths(ar, AR, size)
    # words arrive one after another, typed in with a soft ink edge
    per = min(0.34, (t1 - t0) * 0.5 / n)
    k = tl / per
    i = int(min(n - 1, max(0, math.floor(k))))
    frac = ease_out(k - math.floor(k)) if k < n else 1.0
    prev = ws[i - 1] if i > 0 else 0.0
    rev = prev + (ws[i] - prev) * frac if k < n else ws[-1]
    pad = 40
    h, w = a.shape
    xs = np.arange(w, dtype=np.float32)
    edge = (w - pad) - rev                  # columns right of this are revealed
    m = np.clip((xs - edge + 26) / 26, 0, 1)
    a *= m[None, :]
    right = int(W * 0.915) + pad
    cy = int(H * 0.745)
    x = put(x, a, INK, right=right, cy=cy, alpha=out, shadow=0.6, blur=(1 - smooth(tl / 0.3)) * 2.0)
    # English line, a beat later
    e = text_alpha(en, ENI, 34)
    ea = smooth((tl - 0.35) / 0.5) * out * 0.88
    x = put(x, e, INK * 0.94, right=right, cy=cy + 62, alpha=ea, shadow=0.5)
    return x


# ------------------------------------------------------------------ end card
_logo = None
def logo():
    global _logo
    if _logo is None:
        im = Image.open(LOGO).convert('RGBA')
        w = 640
        im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
        _logo = np.asarray(im, np.float32) / 255
    return _logo


_dust = None
def end_card(t):
    global _dust
    x = np.zeros((H, W, 3), np.float32)
    # faint warm glow behind the mark
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    if _dust is None:
        rng = np.random.default_rng(3)
        _dust = (rng.uniform(0, W, 90), rng.uniform(0, H, 90), rng.uniform(0.6, 2.2, 90), rng.uniform(0, 6.28, 90))
    g = np.exp(-(((xx - W / 2) / 520) ** 2 + ((yy - H * 0.43) / 240) ** 2)) * 0.07 * smooth((t - 28.8) / 1.2)
    x += g[..., None] * GOLD
    for px, py, r, ph in zip(*_dust):
        yv = (py - (t - 28.6) * 14 * r) % H
        a = 0.22 * (0.5 + 0.5 * math.sin(ph + t * 1.3)) * smooth((t - 28.8) / 1.0)
        cv2.circle(x, (int(px), int(yv)), int(r), tuple(float(v) * a for v in GOLD), -1, cv2.LINE_AA)
    # logo: blur to sharp, settling scale, a gold glint
    lt = t - 29.0
    if lt > 0:
        lg = logo()
        s = 1.04 - 0.04 * ease_out(lt / 1.6)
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
            rgb = rgb + (np.exp(-(xs / 40) ** 2) * 0.55)[..., None]
        a = smooth(lt / 0.8)
        hh, ww = al.shape
        x0, y0 = W // 2 - ww // 2, int(H * 0.40) - hh // 2
        reg = x[y0:y0 + hh, x0:x0 + ww]
        m = (al * a)[..., None]
        reg[:] = reg * (1 - m) + np.clip(rgb, 0, 1.2) * m
    tt = t - 29.7
    x = put(x, text_alpha('TAKAI PAINT PROTECTION FILM', INTER, 24, track=0.55), GOLD, cx=W / 2, cy=H * 0.535,
            alpha=smooth(tt / 0.7), shadow=0)
    rw = 150 * ease_out((t - 30.0) / 0.8)
    if rw > 1:
        x = L.rule(x, W / 2, H * 0.575, rw, 0.8 * smooth((t - 30.0) / 0.4))
    x = put(x, text_alpha('اديها الحماية اللي تستاهلها.', AR, 60, rtl=True), INK, cx=W / 2, cy=H * 0.635,
            alpha=smooth((t - 30.3) / 0.7), shadow=0, blur=(1 - smooth((t - 30.3) / 0.5)) * 3)
    x = put(x, text_alpha('Up to a 15-year warranty   ·   takaifilms.jp', ENI, 32), INK * 0.85, cx=W / 2,
            cy=H * 0.70, alpha=smooth((t - 30.8) / 0.7) * 0.9, shadow=0)
    return x


# ------------------------------------------------------------------ picture
class Shot:
    def __init__(self, s):
        self.t0, self.t1, self.path, self.ss, self.speed, self.z, self.cx, self.cy, self.g = s
        self.gen = None

    def open(self, t):
        sw, sh, _, _ = L.probe(self.path)
        dw = 2560 if sw >= 2560 else 1920
        self.dw, self.dh = dw, dw * 9 // 16
        if sh * 16 != sw * 9:                           # non-16:9 sources: crop centre later
            self.dh = int(round(dw * sh / sw))
        n = int(round((self.t1 + XF - t) * FPS)) + 2
        self.gen = L.stream(self.path, self.ss + (t - self.t0) * self.speed, n, self.speed, self.dw, self.dh)

    def frame(self, t):
        if self.gen is None:
            self.open(t)
        f = next(self.gen)
        u = (t - self.t0) / (self.t1 - self.t0)
        z = self.z[0] + (self.z[1] - self.z[0]) * smooth(u * 0.9 + 0.05)
        if self.dh != self.dw * 9 // 16:
            y0 = (self.dh - self.dw * 9 // 16) // 2
            f = f[y0:y0 + self.dw * 9 // 16]
        f = L.frame_at(np.ascontiguousarray(f), z, self.cx, self.cy)
        return L.grade(f, **self.g)


def render_frame(t, fi, shots):
    frames = {}
    for s in shots:                                     # pull from every live shot so decoders stay in step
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
    # dips to black: before the confession, and into the end card
    dip = 1.0
    dip *= 1 - smooth((t - 20.55) / 0.45) * (1 - smooth((t - 21.9) / 0.35))
    dip *= 1 - smooth((t - 28.15) / 0.45)
    x = x * dip
    x = L.finish(x, fi, hal=0.12, grain_amt=0.020, vig=0.30)
    if t >= 28.15:
        x = x + end_card(t)
    for c in CAPS:
        x = caption(x, t, c)
    if t > END - 0.7:
        x = x * smooth((END - t) / 0.7)
    x[:BAR] = 0
    x[H - BAR:] = 0
    return L.to_u8(x)


def run(out, T0=0.0, T1=END, stills=None):
    shots = [Shot(s) for s in SHOTS]
    times = [round(s * 1000) / 1000 for s in stills] if stills else None
    if stills:
        for st in times:
            fi = int(round(st * FPS))
            sh = [Shot(s) for s in SHOTS]
            Image.fromarray(render_frame(fi / FPS, fi, sh)).save(f'{out}_{st:06.2f}.jpg', quality=92)
            for s in sh:
                if s.gen is not None:
                    s.gen.close()
        return
    f0, f1 = int(round(T0 * FPS)), int(round(T1 * FPS))
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                          '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
                          '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    # shots whose window overlaps the start must be opened at T0 (the generator starts at the right source time)
    for fi in range(f0, f1):
        t = fi / FPS
        p.stdin.write(render_frame(t, fi, shots).tobytes())
        if fi % 60 == 0:
            print(f'frame {fi} / {f1}', flush=True)
    p.stdin.close(); p.wait()


if __name__ == '__main__':
    st = os.environ.get('STILLS')
    if st:
        run(sys.argv[1], stills=[float(s) for s in st.split(',')])
    else:
        T0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        T1 = float(sys.argv[3]) if len(sys.argv) > 3 else END
        run(sys.argv[1], T0, T1)
