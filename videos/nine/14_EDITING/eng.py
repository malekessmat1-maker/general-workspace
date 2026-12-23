"""Nine films: the shared finishing engine. Any frame size, so 9:16 and 16:9 come from one edit.
A film gives draw(t) -> float RGB frame, DUR and sound(mix), then calls mk(...)."""
import os, sys, math, json, subprocess, glob
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'supakoto', 'src'))
from sfx import Mix, sub, noise, norm, bp, verb, load, fade, SR
FPS = 30
ASP = os.environ.get('ASP', 'v'); V = ASP == 'v'
W, H = (1080, 1920) if V else (1920, 1080)
RAW = '/home/user/nine/raw/'; VO = '/home/user/nine/vo/'; FIN = '/home/user/nine/fin/'
F = '/home/user/tools/takai-work-v7/fonts/'
RUQ = F + 'ArefRuqaaInk-Bold.ttf'; CG = F + 'CG-500i.ttf'
IL = '/usr/share/fonts/opentype/inter/InterDisplay-Light.otf'; IM = '/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'
MIN = '/home/user/supakoto/r4/font/package/500Medium/ShipporiMinchoB1_500Medium.ttf'
INK = np.array([245, 244, 240], np.float32) / 255
GOLD = np.array([226, 176, 92], np.float32) / 255
RED = np.array([200, 34, 50], np.float32) / 255
AR = os.environ.get('ARFONT', '/home/user/nine/font/ar.ttf')          # the plain Arabic caption face
ARB = '/home/user/nine/font/arb.ttf'


def sm(u): u = min(max(u, 0.), 1.); return u * u * (3 - 2 * u)
def eo(u): u = min(max(u, 0.), 1.); return 1 - (1 - u) ** 3
def lerp(a, b, u): return a + (b - a) * u
def win(t, a, b, i=.3, o=.3): return sm((t - a) / i) * sm((b - t) / o)
def isar(s): return any('\u0600' <= c <= '\u06ff' for c in s)


_T = {}
def txt(s, font, size, track=0):
    k = (s, font, size, track)
    if k not in _T:
        f = ImageFont.truetype(font, size); p = max(30, int(size * .36)); asc, des = f.getmetrics(); h = asc + des + 2 * p; ar = isar(s)
        w = int(sum(f.getlength(c) for c in s) + track * size * (len(s) - 1) if track else f.getlength(s, direction='rtl' if ar else None)) + 2 * p
        im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
        if track:
            x = p
            for c in s: d.text((x, p), c, font=f, fill=255); x += f.getlength(c) + track * size
        elif ar: d.text((w - p, p), s, font=f, fill=255, anchor='ra', direction='rtl', language='ar')
        else: d.text((p, p), s, font=f, fill=255)
        _T[k] = np.asarray(im, np.float32) / 255
    return _T[k]


def put(x, a, col, cx, cy, al=1., sh=.5, blur=0, anchor='c'):
    """anchor: c centre, r = cx is the right edge of the ink, l = the left edge"""
    if al <= .003: return x
    if blur > .05: a = cv2.GaussianBlur(a, (0, 0), blur)
    h, w = a.shape
    x0 = int(round(cx - w / 2 if anchor == 'c' else cx - w + 30 if anchor == 'r' else cx - 30)); y0 = int(round(cy - h / 2))
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if xb <= xa or yb <= ya: return x
    m = a[ya - y0:yb - y0, xa - x0:xb - x0]; r = x[ya:yb, xa:xb]
    if sh: r *= 1 - (cv2.GaussianBlur(m, (0, 0), 8) * sh * al)[..., None]
    m = (m * al)[..., None]; r[:] = r * (1 - m) + np.asarray(col, np.float32) * m
    return x


def fit(s, font, size, mw):
    w = ImageFont.truetype(font, size).getlength(s, direction='rtl' if isar(s) else None)
    return size if w <= mw else int(size * mw / w)


def spoken(x, t, L, font=None, size=66, cy=None, col=INK, sh=.6, hold=.25):
    """captions, one short line at a time, shown while it is said: L = [(t0, t1, arabic, english)]"""
    if os.environ.get('CLEAN'): return x
    font = font or ARB; cy = cy or (H * .76 if V else H * .84)
    for i, (a, b, ar, e) in enumerate(L):
        z = min([b + hold] + [q[0] for q in L[i + 1:i + 2]]); k = win(t, a, z, .14, .2 if z == b + hold else .1)      # the old line is gone before the next one appears
        if k > 0:
            s = fit(ar, font, size if V else int(size * .86), W * .86); x = put(x, txt(ar, font, s), col, W / 2, cy, k, sh)
            if e: es = fit(e, IM, 30 if V else 27, W * .84); x = put(x, txt(e, IM, es), INK * .82, W / 2, cy + s * .98, k * .9, sh)
    return x


def words(n): return json.load(open(VO + n + '.json'))['words']


_lv = {}
def level(f, target=-19.5):
    """gain that brings the spoken parts of a take to one loudness, whatever level the voice was recorded at"""
    if f not in _lv:
        y = load(f, 0, None).mean(1); w = int(.05 * SR); r = np.sqrt((y[:len(y) // w * w].reshape(-1, w) ** 2).mean(1)); on = r > r.max() * .12; _lv[f] = 10 ** (target / 20) / np.sqrt((r[on] ** 2).mean())
    return _lv[f]
def say(m, t, y, g, **k):
    """a spoken line: into the mix, and on its own track for the dialogue stem"""
    m.add(t, y, g, a=.01, b=.06, peak=False, **k); b0 = m.b; m.b = m.__dict__.setdefault('v', np.zeros_like(b0)); m.add(t, y, g, a=.01, b=.06, peak=False, **k); m.b = b0
def tidy(n, segs):
    """never start a cut inside a word: walk back (up to .4 s) to the silence before it, and forward (.35 s) to the silence after it. The words stay where they were on the film's clock"""
    y = load(VO + n + '.mp3', 0, None).mean(1); w = int(.01 * SR); r = 20 * np.log10(np.sqrt((y[:len(y) // w * w].reshape(-1, w) ** 2).mean(1)) + 1e-6); fl = np.percentile(r, 95) - 36; q = lambda i, j: r[max(0, i):max(1, j)].max() < fl; out = []
    for k, (t, a, b) in enumerate(segs):
        i = i0 = int((a - .03) * 100); lo = max(0, int((a - .4) * 100), int(segs[k - 1][2] * 100) - 4 if k and segs[k - 1][2] <= a + .02 else 0)
        while i > lo and not q(i - 4, i): i -= 1
        i = i if (i > lo or lo == 0) and i0 > 0 else i0; a2 = max(0., i / 100 + .02) if i < i0 else a
        j = j0 = int((b + .11) * 100); hi = min(len(r) - 5, j0 + 35, int(segs[k + 1][1] * 100) if k + 1 < len(segs) and segs[k + 1][1] >= b - .02 else 10 ** 9)
        while j < hi and not q(j, j + 4): j += 1
        b2 = j / 100 - .09 if j0 < j < hi else b
        if a2 != a or b2 != b: print(f'  {n} {t:.2f}: take {a:.2f}-{b:.2f} -> {a2:.2f}-{b2:.2f}')
        out.append((t - (a - a2), a2, b2))
    return out
def even(y, target=-20., most=14., keep=.25):
    """soft lines stay softer, but not lost: closes three quarters of the gap between a line and the target"""
    m = y.mean(1) if y.ndim > 1 else y; w = int(.03 * SR); r = np.sqrt((m[:len(m) // w * w].reshape(-1, w) ** 2).mean(1)); on = r > r.max() * .15; d = target - 20 * np.log10(np.sqrt((r[on] ** 2).mean()) + 1e-9); g = 10 ** (np.clip(d * (1 - keep), -5, most) / 20); z = y * g; p = np.abs(z).max()
    return z if p < .7 else np.tanh(z / .8) * .8
class Voice:
    """a recorded take, cut at its silences and laid on the film's own clock: segs = [(film time, take start, take end)]"""
    def __init__(s, name, segs): s.n = name; s.raw = segs; s._s = None
    @property
    def s(s):
        if s._s is None: s._s = tidy(s.n, s.raw) if sys.argv[1:2] and sys.argv[1] in ('sound', 'stems', 'voice') else s.raw
        return s._s
    def lay(s, m, g=1., post=None):
        G = level(VO + s.n + '.mp3')
        for t, a, b in s.s:
            y = load(VO + s.n + '.mp3', max(0, a - .03), b - a + .14) * G
            if post: y = post(y)
            y = even(y)
            say(m, t, y, g)


_dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
class Clip:
    """rendered frames NAME_0000.jpg (30 fps numbering) -> any moment; in-betweens by two-way optical flow"""
    def __init__(s, film, name):
        s.p = f'{RAW}{film}{"" if V else "_h"}/{name}_'; s.i = sorted(int(p[-8:-4]) for p in glob.glob(s.p + '[0-9]*.jpg')); s.c = {}; s.f = {}
    def img(s, i):
        if i not in s.c:
            a = cv2.imread(f'{s.p}{i:04d}.jpg')
            if a.shape[:2] != (H, W):
                a = cv2.resize(a, (W, H), interpolation=cv2.INTER_LANCZOS4); a = cv2.addWeighted(a, 1.4, cv2.GaussianBlur(a, (0, 0), 1.4), -.4, 0)
            if len(s.c) > 3: s.c.pop(min(s.c))
            s.c[i] = a
        return s.c[i]
    def __call__(s, t):
        f = max(s.i[0], min(s.i[-1], t * 30)); i = max(q for q in s.i if q <= f + 1e-6); N = [q for q in s.i if q > f + 1e-6]; a = s.img(i)
        if N and f - i > .02:
            j = N[0]; k = (f - i) / (j - i); b = s.img(j)
            if (i, j) not in s.f:
                g = [cv2.cvtColor(cv2.resize(q, (W // 2, H // 2)), cv2.COLOR_BGR2GRAY) for q in (a, b)]
                s.f = {(i, j): [cv2.resize(_dis.calc(p, q, None), (W, H)) * 2 for p, q in (g, g[::-1])]}
            A, B = s.f[(i, j)]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
            wa = cv2.remap(a, xx - A[..., 0] * k, yy - A[..., 1] * k, 1, borderMode=cv2.BORDER_REPLICATE)
            wb = cv2.remap(b, xx - B[..., 0] * (1 - k), yy - B[..., 1] * (1 - k), 1, borderMode=cv2.BORDER_REPLICATE)
            a = cv2.addWeighted(wa, 1 - k, wb, k, 0)
        return a[..., ::-1].astype(np.float32) / 255


_g = {}
def finish(x, t, grain=.013, vig=.22, hal=.08):
    if 'v' not in _g:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); _g['v'] = np.clip(((xx - W / 2) / (W * .72)) ** 2 + ((yy - H / 2) / (H * .72)) ** 2, 0, 1.6)[..., None]
        _g['n'] = [np.random.default_rng(i).normal(0, 1, (H // 2, W // 2)).astype(np.float32) for i in range(6)]
    if hal:
        b = cv2.resize(np.clip(x - .72, 0, 1), (W // 8, H // 8), interpolation=cv2.INTER_AREA)
        x = x + cv2.resize(cv2.GaussianBlur(b, (0, 0), 7), (W, H)) * np.array([1, .72, .5], np.float32) * hal * 3
    x = x * (1 - _g['v'] * vig)
    return np.clip(x + cv2.resize(_g['n'][int(t * 30) % 6], (W, H))[..., None] * grain, 0, 1)


_L = {}
def paste(x, im, cx, cy, al):
    h, w = im.shape[:2]; x0, y0 = int(cx - w / 2), int(cy - h / 2); m = im[..., 3:] * al; r = x[y0:y0 + h, x0:x0 + w]
    r[:] = r * (1 - m) + im[..., :3] * m; return x
def rgba(p, w):
    im = Image.open(p).convert('RGBA'); return np.asarray(im.resize((w, int(im.height * w / im.width)), Image.LANCZOS), np.float32) / 255
def pool(k, cy):
    if k not in _L:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); _L[k] = np.exp(-(((xx - W / 2) / (W * .5)) ** 2 + ((yy - H * cy) / (H * .2)) ** 2))[..., None]
    return _L[k]


def takai_end(t, line, en):
    """t = seconds since the card began"""
    x = np.zeros((H, W, 3), np.float32) + np.array([5, 7, 12], np.float32) / 255; x += pool('tg', .43) * GOLD * .07 * sm(t / 1.2)
    if 'tk' not in _L: _L['tk'] = rgba('/home/user/tools/takai-work-v6/brand/logo.png', 640 if V else 600)
    x = paste(x, _L['tk'], W / 2, H * .42 if V else H * .36, sm((t - .1) / .8))
    x = put(x, txt('和の心、世界を守る。', MIN, 36), GOLD, W / 2, H * .505 if V else H * .53, sm((t - .7) / .7), 0)
    s = fit(line, ARB, 64, W * .84); y = H * .60 if V else H * .66
    x = put(x, txt(line, ARB, s), INK, W / 2, y, sm((t - 1.1) / .5), 0); x = put(x, txt(en, IL, 32), INK * .8, W / 2, y + 80, sm((t - 1.5) / .5), 0)
    return put(x, txt('takaifilms.jp', IM, 28, track=.18), GOLD, W / 2, H * .72 if V else H * .85, sm((t - 1.9) / .5), 0)


def sk_end(t, line, en):
    x = np.zeros((H, W, 3), np.float32) + np.array([12, 11, 12], np.float32) / 255; x += pool('sg', .40) * RED * .12 * sm(t / 1.)
    if 'sk' not in _L:
        im = np.asarray(Image.open('/home/user/supakoto/brand/sk_logo.png').convert('RGBA'), np.float32) / 255
        rgb = np.zeros_like(im[..., :3]) + RED; rgb[:800, 888:] = INK; w = 700 if V else 620
        _L['sk'] = cv2.resize(np.concatenate([rgb, im[..., 3:]], 2), (w, int(im.shape[0] * w / im.shape[1])), interpolation=cv2.INTER_AREA)
    x = paste(x, _L['sk'], W / 2, H * .40 if V else H * .33, sm((t - .05) / .6)); y = H * .555 if V else H * .61
    s = fit(line, RUQ, 78 if V else 72, W * .86); x = put(x, txt(line, RUQ, s), INK, W / 2, y, sm((t - .7) / .5), 0)
    x = put(x, txt(en, IL, 32), INK * .8, W / 2, y + 92, sm((t - 1.1) / .5), 0)
    x = put(x, txt('الوكيل الحصري لأفلام تاكاي في مصر والإمارات', AR, 31), INK * .75, W / 2, H * .675 if V else H * .79, sm((t - 1.5) / .5), 0)
    return put(x, txt('supakoto.com', IM, 28, track=.18), RED * 1.25, W / 2, H * .72 if V else H * .87, sm((t - 1.8) / .5), 0)


def loud(x):
    """integrated loudness (ITU-R BS.1770) of a stereo array"""
    p = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float([l.split()[1] for l in p.split('\n') if l.strip().startswith('I:')][-1])
def clear_voice(m, want=8.5, most=4.5):
    """while somebody speaks, music and effects step back just enough for the voice to sit `want` LU above them (never more than `most` dB, or you would hear it pump)"""
    v = m.__dict__.get('v')
    if v is None or not np.abs(v).any(): return
    w = int(.05 * SR); n = len(v) // w; r = np.sqrt((v[:n * w].reshape(n, -1) ** 2).mean(1)); on = r > r.max() * .06; k = np.repeat(on, w)
    gap = lambda: loud(v[:n * w][k]) - loud(((m.b - v) + m.m * m.duck[:, None])[:n * w][k]); g0 = gap(); d = min(most, want - g0)
    if d > .2:
        e = np.convolve(np.convolve(on, np.ones(13), 'same') > 0, np.hanning(11) / np.hanning(11).sum(), 'same'); e = np.interp(np.arange(len(v)), (np.arange(n) + .5) * w, e); g = (10 ** (-d * e / 20))[:, None]; m.m = m.m * g; m.b = v + (m.b - v) * g
    print('voice above the rest: %.1f LU -> %.1f LU' % (g0, gap()))


def mk(name, draw, DUR, sound, lufs=-15, fin={}):
    """film.py still 1,5,9 | pic A B out.mp4 | sound out.wav | dur"""
    m = sys.argv[1]
    if m == 'dur': print(DUR)
    elif m == 'still':
        for t in map(float, sys.argv[2].split(',')):
            cv2.imwrite(f'{FIN}st_{name}_{ASP}_{int(t * 100):05d}.jpg', (finish(draw(t), t, **fin)[..., ::-1] * 255).astype(np.uint8))
    elif m == 'pic':
        a, b = float(sys.argv[2]), float(sys.argv[3])
        p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264',
                              '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', sys.argv[4]], stdin=subprocess.PIPE)
        for i in range(round(a * 30), round(b * 30)): p.stdin.write((finish(draw(i / 30), i / 30, **fin) * 255 + .5).astype(np.uint8).tobytes())
        p.stdin.close(); sys.exit(p.wait())
    elif m in ('sound', 'stems'):
        x = Mix(DUR); sound(x); clear_voice(x)
        if m == 'sound': x.save(sys.argv[2], lufs); return
        import scipy.io.wavfile as wf
        d = sys.argv[2]; os.makedirs(d, exist_ok=True); v = x.__dict__.get('v', np.zeros_like(x.b))      # three tracks that add up to the mix before the final level
        S = (('dialogue', v), ('effects', x.b - v), ('music', x.m * x.duck[:, None])); g = min(1., .94 / max(np.abs(b).max() for _, b in S))      # one gain for all three, so they still balance
        for n, b in S: wf.write(f'{d}/{name}_{n}.wav', SR, (b * g * 32767).astype(np.int16)); print(name, n, round(float(np.abs(b * g).max()), 3))
