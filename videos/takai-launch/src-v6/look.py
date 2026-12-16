"""TAKAI v2 look: decode, premium grade, halation, fine grain, typography."""
import os, subprocess, json, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
WORK = '/home/user/tools/takai-work-v6'
FONT_JP = f'{WORK}/fonts/ShipporiMincho-500-v6.ttf'
FONT_JP_B = f'{WORK}/fonts/ShipporiMincho-600-v2.ttf'
IF = '/usr/share/fonts/opentype/inter/'
FONT_EN = IF + 'InterDisplay-Light.otf'
FONT_EN_XL = IF + 'InterDisplay-ExtraLight.otf'
FONT_EN_TH = IF + 'InterDisplay-Thin.otf'
FONT_EN_R = IF + 'InterDisplay-Regular.otf'
GOLD = (214, 178, 108)
WHITE = (238, 238, 236)


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'stream=width,height,r_frame_rate:format=duration', '-of', 'json', path],
                         capture_output=True, text=True).stdout
    j = json.loads(out); s = j['streams'][0]
    n, d = s['r_frame_rate'].split('/')
    return int(s['width']), int(s['height']), float(n) / float(d), float(j['format']['duration'])


def stream(path, ss, n_out, speed=1.0, dw=W, dh=H):
    """Yield n_out RGB uint8 frames at 30 fps from path starting at ss, played at `speed`.
    Source is resampled with lanczos straight to (dw, dh) (always a downscale or 1:1)."""
    sw, sh, sfps, dur = probe(path)
    assert sw >= 1920 and sh >= 1080, (path, sw, sh)
    src_len = n_out / FPS * speed + 0.5
    vf = [f'scale={dw}:{dh}:flags=lanczos+accurate_rnd+full_chroma_int',
          f'setpts=PTS/{speed}', f'fps={FPS}']
    if speed < 0.99:  # slow motion: motion-compensated would smear; blend neighbouring frames lightly
        vf[-1] = f"minterpolate=fps={FPS}:mi_mode=blend"
    cmd = ['ffmpeg', '-v', 'error', '-ss', f'{ss:.3f}', '-t', f'{src_len:.3f}', '-i', path,
           '-vf', ','.join(vf), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    nb = dw * dh * 3
    last = None
    for i in range(n_out):
        b = p.stdout.read(nb)
        if len(b) == nb:
            last = np.frombuffer(b, np.uint8).reshape(dh, dw, 3)
        yield last
    p.stdout.close(); p.kill(); p.wait()


def frame_at(img_u8, zoom=1.0, cx=0.5, cy=0.5):
    """Crop-zoom a frame (from a >=1920 wide decode) to 1920x1080."""
    h, w = img_u8.shape[:2]
    cw = w / zoom; ch = h / zoom
    x0 = (w - cw) * cx; y0 = (h - ch) * cy
    if abs(cw - W) < 0.5 and abs(ch - H) < 0.5 and x0 == int(x0) and y0 == int(y0):
        return img_u8[int(y0):int(y0) + H, int(x0):int(x0) + W]
    M = np.array([[W / cw, 0, -x0 * W / cw], [0, H / ch, -y0 * H / ch]], np.float32)
    interp = cv2.INTER_AREA if cw > W * 1.05 else cv2.INTER_CUBIC
    if interp == cv2.INTER_AREA:
        sub = img_u8[int(y0):int(math.ceil(y0 + ch)), int(x0):int(math.ceil(x0 + cw))]
        return cv2.resize(sub, (W, H), interpolation=cv2.INTER_AREA)
    return cv2.warpAffine(img_u8, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


# ------------------------------------------------------------------ grade
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def grade(u8, exp=0.0, sat=0.9, wb=(1, 1, 1), contrast=1.0, black=0.0, cg=False):
    x = u8.astype(np.float32) / 255.0
    x = np.power(x, 2.2)                                  # to ~linear
    x = x * np.float32(2.0 ** exp) * np.array(wb, np.float32)
    if black:
        x = np.clip(x - black, 0, None) / (1 - black)
    lum = x @ LUMA
    x = lum[..., None] + (x - lum[..., None]) * sat
    # filmic tone curve: deep toe (true blacks), soft shoulder for controlled highlights
    a = 0.22 * contrast
    x = np.clip(x, 0, None)
    x = x * (1 + x / 6.0) / (1 + x) * 1.12
    x = np.power(np.clip(x, 0, 1), 1 / 2.2)               # back to display
    x = np.clip((x - 0.5) * (1 + a) + 0.5 - a * 0.06, 0, 1) if contrast != 1.0 else x
    L = np.clip(x @ LUMA, 0, 1)[..., None]
    # split tone: navy/teal in the low mids, gold in the highlights; blacks stay black
    sh = (L * (1 - L) ** 3) * 4.0
    hi = np.clip((L - 0.55) / 0.45, 0, 1) ** 1.6
    x = x + sh * np.array([-0.030, 0.004, 0.050], np.float32) * (0.6 if cg else 1.0)
    x = x + hi * np.array([0.030, 0.010, -0.045], np.float32) * (0.6 if cg else 1.0)
    return np.clip(x, 0, 1)


def halation(x, amount=0.16, thresh=0.75):
    small = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    b = np.clip(small.max(2, keepdims=True) - thresh, 0, None) / (1 - thresh)
    b = b[..., 0]; b = cv2.GaussianBlur(b, (0, 0), 3.0) * 0.7 + cv2.GaussianBlur(b, (0, 0), 12) * 0.5
    b = cv2.resize(b, (W, H), interpolation=cv2.INTER_LINEAR)
    if b.ndim == 2:
        b = b[..., None]
    tint = np.array([1.0, 0.42, 0.18], np.float32)
    return x + b * tint * amount


_vig = None
def vignette(x, s=0.22):
    global _vig
    if _vig is None:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) / math.sqrt(2)
        _vig = (1 - s * np.clip((r - 0.45) / 0.55, 0, 1) ** 2)[..., None].astype(np.float32)
    return x * _vig


_gr = None
def grain(x, fi, amt=0.016):
    global _gr
    if _gr is None:
        rng = np.random.default_rng(11)
        _gr = [rng.normal(0, 1, (H, W)).astype(np.float32) for _ in range(6)]
        _gr = [cv2.GaussianBlur(g, (0, 0), 0.55) * 1.6 for g in _gr]
    g = _gr[fi % 6]
    if fi % 12 >= 6:
        g = g[::-1, ::-1]
    L = x @ LUMA
    k = amt * (0.35 + 2.2 * L * (1 - L))
    return x + (g * k)[..., None]


def finish(x, fi, hal=0.16, grain_amt=0.016, vig=0.22):
    x = halation(x, hal)
    x = vignette(x, vig)
    x = grain(x, fi, grain_amt)
    return x


def to_u8(x):
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)


# ------------------------------------------------------------------ type
_tcache = {}
def text_img(text, font, size, tracking=0.0, color=WHITE):
    key = (text, font, size, round(tracking, 3), color)
    if key in _tcache:
        return _tcache[key]
    f = ImageFont.truetype(font, size)
    tr = tracking * size
    widths = [f.getlength(c) for c in text]
    tw = int(sum(widths) + tr * max(0, len(text) - 1)) + 8
    asc, desc = f.getmetrics()
    im = Image.new('L', (tw, asc + desc + 8), 0)
    d = ImageDraw.Draw(im)
    xx = 4
    for c, cw in zip(text, widths):
        d.text((xx, 4), c, font=f, fill=255)
        xx += cw + tr
    a = np.asarray(im, np.float32) / 255
    rgba = np.zeros(a.shape + (4,), np.float32)
    rgba[..., :3] = np.array(color, np.float32) / 255
    rgba[..., 3] = a
    if len(_tcache) > 400:
        _tcache.clear()
    _tcache[key] = rgba
    return rgba


def over(x, rgba, cx, cy, alpha=1.0, blur=0.0, glow=0.0):
    if alpha <= 0.003:
        return x
    L = rgba
    if blur > 0.25:
        L = L.copy()
        L[..., 3] = cv2.GaussianBlur(L[..., 3], (0, 0), blur)
    h, w = L.shape[:2]
    x0 = int(round(cx - w / 2)); y0 = int(round(cy - h / 2))
    xs0, ys0 = max(0, -x0), max(0, -y0)
    xa, ya = max(0, x0), max(0, y0)
    xb, yb = min(W, x0 + w), min(H, y0 + h)
    if xb <= xa or yb <= ya:
        return x
    sub = L[ys0:ys0 + yb - ya, xs0:xs0 + xb - xa]
    a = sub[..., 3:4] * alpha
    reg = x[ya:yb, xa:xb]
    # soft dark bed for legibility
    bed = cv2.GaussianBlur(sub[..., 3], (0, 0), 14)[..., None] * 0.45 * alpha
    reg = reg * (1 - bed)
    if glow > 0:
        gl = cv2.GaussianBlur(sub[..., 3], (0, 0), 6)[..., None] * glow * alpha
        reg = reg + gl * sub[..., :3]
    x[ya:yb, xa:xb] = reg * (1 - a) + sub[..., :3] * a
    return x


def rule(x, cx, cy, w, alpha, color=GOLD, thick=1.6):
    if alpha <= 0.003 or w < 1:
        return x
    y0 = int(cy); x0 = int(cx - w / 2); x1 = int(cx + w / 2)
    c = np.array(color, np.float32) / 255
    a = alpha * min(1.0, thick)
    x[y0:y0 + 2, x0:x1] = x[y0:y0 + 2, x0:x1] * (1 - a) + c * a
    return x


def smooth(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def env(t, t0, t1, fin=0.5, fout=0.5):
    """0..1 envelope for an element living on [t0, t1]."""
    if t < t0 or t > t1:
        return 0.0
    return smooth((t - t0) / fin) * smooth((t1 - t) / fout)
