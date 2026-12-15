"""Shared helpers for the TAKAI launch film renderer (decode, grade, text, effects)."""
import os, subprocess, json, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

WORK = os.environ.get('TAKAI_WORK', '/home/user/tools/takai-work')
FPS = 30
FONT_JP = f'{WORK}/fonts/ShipporiMincho-500.ttf'
FONT_JP_B = f'{WORK}/fonts/ShipporiMincho-800.ttf'
FONT_EN = '/usr/share/fonts/opentype/inter/Inter-Medium.otf'
FONT_EN_L = '/usr/share/fonts/opentype/inter/Inter-Light.otf'
FONT_EN_SB = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
GOLD = np.array([0.79, 0.64, 0.17], np.float32)      # #C9A227 (takaifilms.jp accent)
NAVY = np.array([0.04, 0.10, 0.19], np.float32)      # #0A1930 (takaifilms.jp header)


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'stream=width,height,r_frame_rate:format=duration', '-of', 'json', path],
                         capture_output=True, text=True).stdout
    j = json.loads(out); s = j['streams'][0]
    n, d = s['r_frame_rate'].split('/')
    return int(s['width']), int(s['height']), float(n) / float(d), float(j['format']['duration'])


def decode(path, ss, dur, w, h, crop=None):
    """Decode [ss, ss+dur] at native fps, optional source crop (x,y,cw,ch) then scale to (w,h). Returns list of uint8 RGB."""
    vf = []
    if crop: vf.append('crop=%d:%d:%d:%d' % (crop[2], crop[3], crop[0], crop[1]))
    vf.append(f'scale={w}:{h}:flags=lanczos')
    cmd = ['ffmpeg', '-v', 'error', '-ss', f'{ss:.3f}', '-t', f'{dur:.3f}', '-i', path,
           '-vf', ','.join(vf), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    frames = []; n = w * h * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        frames.append(np.frombuffer(b, np.uint8).reshape(h, w, 3))
    p.wait()
    return frames


def ease(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def ease_out(u, p=3):
    u = min(max(u, 0.0), 1.0)
    return 1 - (1 - u) ** p


# ---------------------------------------------------------------- grade
def srgb_to_lin(x): return np.power(np.clip(x, 0, 1), 2.2)


def wb_normalise(img, strength):
    """Pull the mid-tone average toward neutral so clips from different cameras sit together."""
    if strength <= 0: return img
    small = cv2.resize(img, (64, 36), interpolation=cv2.INTER_AREA)
    l = small.mean(2, keepdims=True)
    m = ((l > 0.08) & (l < 0.8)).astype(np.float32)
    if m.sum() < 20: return img
    avg = (small * m).sum((0, 1)) / m.sum()
    g = avg.mean() / np.maximum(avg, 1e-3)
    g = 1 + (g - 1) * strength
    return img * g.astype(np.float32)


def look(img, sat=0.85, contrast=1.08, exposure=0.0, warmth=0.0):
    """TAKAI look: navy shadows, warm-gold highlights, restrained saturation, soft filmic roll-off."""
    img = img * (2.0 ** exposure)
    if warmth: img = img * np.array([1 + warmth, 1, 1 - warmth], np.float32)
    lum = img @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    img = lum[..., None] + (img - lum[..., None]) * sat
    # filmic contrast around 0.42
    img = 0.42 + (img - 0.42) * contrast
    img = np.clip(img, 0, None)
    img = img / (1 + 0.18 * img)  * 1.18          # gentle highlight shoulder
    lum = np.clip(img @ np.array([0.2126, 0.7152, 0.0722], np.float32), 0, 1)[..., None]
    sh = (1 - lum) ** 3; hi = lum ** 2.5
    img = img + sh * np.array([-0.012, 0.004, 0.030], np.float32) + hi * np.array([0.030, 0.012, -0.030], np.float32)
    img = 0.015 + img * 0.985                      # lifted, slightly milky blacks
    return img


def bloom(img, thresh=0.72, amount=0.35, radius=18, tint=(1.0, 0.86, 0.62)):
    h, w = img.shape[:2]
    s = cv2.resize(img, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    b = np.clip(s - thresh, 0, None)
    b = cv2.GaussianBlur(b, (0, 0), radius / 4) + cv2.GaussianBlur(b, (0, 0), radius) * 0.6
    b = cv2.resize(b, (w, h), interpolation=cv2.INTER_LINEAR)
    return img + b * amount * np.array(tint, np.float32)


_vig = {}
def vignette(img, strength=0.32):
    h, w = img.shape[:2]
    if (h, w) not in _vig:
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        r = np.sqrt(((x - w / 2) / (w / 2)) ** 2 * 0.8 + ((y - h / 2) / (h / 2)) ** 2 * 0.8)
        _vig[(h, w)] = np.clip(1 - strength * np.clip(r - 0.35, 0, None) ** 1.6, 0, 1)[..., None].astype(np.float32)
    return img * _vig[(h, w)]


_grain = {}
def grain(img, fi, amount=0.028):
    h, w = img.shape[:2]
    key = (h, w)
    if key not in _grain:
        rng = np.random.default_rng(7)
        _grain[key] = [cv2.resize(cv2.GaussianBlur(rng.normal(0, 1, (h // 2, w // 2)).astype(np.float32), (0, 0), 0.6),
                                  (w, h), interpolation=cv2.INTER_LINEAR) for _ in range(12)]
    g = _grain[key][fi % 12]
    lum = np.clip(img.mean(2), 0, 1)
    k = amount * (0.5 + 1.2 * lum * (1 - lum))      # grain lives in the mids
    return img + (g * k)[..., None]


def to_u8(img):
    return (np.clip(img, 0, 1) ** (1 / 1.0) * 255 + 0.5).astype(np.uint8)


# ---------------------------------------------------------------- text
def text_layer(lines, width, align='center', gap=14):
    """lines: list of dicts {text, font, size, color(rgb 0-255), tracking(em), alpha}. Returns RGBA float32 image."""
    rendered = []
    for L in lines:
        if L.get('rule'):
            rendered.append(('rule', L)); continue
        f = ImageFont.truetype(L['font'], L['size'])
        tr = L.get('tracking', 0) * L['size']
        chars = list(L['text'])
        widths = [f.getlength(c) for c in chars]
        tw = int(sum(widths) + tr * (len(chars) - 1)) + 4
        asc, desc = f.getmetrics()
        im = Image.new('L', (max(tw, 1), asc + desc + 8), 0); d = ImageDraw.Draw(im)
        x = 2
        for c, cw in zip(chars, widths):
            d.text((x, 4), c, font=f, fill=255); x += cw + tr
        if im.width > width - 40:   # never overflow the frame: shrink the line
            k = (width - 40) / im.width; im = im.resize((int(im.width * k), max(1, int(im.height * k))), Image.LANCZOS)
        rendered.append((im, L))
    H = sum((r[0].height if r[0] != 'rule' else r[1].get('h', 2) + 10) for r in rendered) + gap * (len(rendered) - 1) + 20
    out = np.zeros((H, width, 4), np.float32)
    y = 10
    for im, L in rendered:
        if im == 'rule':
            rw = L['w']; x0 = (width - rw) // 2 if align == 'center' else 0
            out[y + 5:y + 5 + L.get('h', 2), x0:x0 + rw, :3] = np.array(L['color'], np.float32) / 255
            out[y + 5:y + 5 + L.get('h', 2), x0:x0 + rw, 3] = L.get('alpha', 1)
            y += L.get('h', 2) + 10 + gap; continue
        a = np.asarray(im, np.float32) / 255 * L.get('alpha', 1.0)
        x0 = (width - im.width) // 2 if align == 'center' else 0
        x1 = min(width, x0 + im.width)
        out[y:y + im.height, x0:x1, 3] = a[:, :x1 - x0]
        out[y:y + im.height, x0:x1, :3] = np.array(L['color'], np.float32) / 255
        y += im.height + gap
    return out


def composite_text(img, layer, cx, cy, alpha=1.0, reveal=1.0, blur=0.0, dy=0.0, shadow=0.55):
    """Alpha-over a text layer centred at (cx, cy) px. reveal = left-to-right wipe progress (soft edge)."""
    if alpha <= 0.002: return img
    L = layer
    if blur > 0.3:
        L = cv2.GaussianBlur(L, (0, 0), blur)
    h, w = L.shape[:2]
    a = L[..., 3] * alpha
    if reveal < 1:
        xs = np.linspace(0, 1, w, dtype=np.float32)
        edge = 0.12
        a = a * np.clip((reveal * (1 + edge) - xs) / edge, 0, 1)[None, :]
    x0 = int(round(cx - w / 2)); y0 = int(round(cy - h / 2 + dy))
    H, W = img.shape[:2]
    sx0, sy0 = max(0, -x0), max(0, -y0); x0c, y0c = max(0, x0), max(0, y0)
    x1c, y1c = min(W, x0 + w), min(H, y0 + h)
    if x1c <= x0c or y1c <= y0c: return img
    a = a[sy0:sy0 + y1c - y0c, sx0:sx0 + x1c - x0c][..., None]
    col = L[sy0:sy0 + y1c - y0c, sx0:sx0 + x1c - x0c, :3]
    reg = img[y0c:y1c, x0c:x1c]
    if shadow > 0:   # soft dark halo for legibility on busy footage
        sh = cv2.GaussianBlur(a[..., 0], (0, 0), 9)[..., None] * shadow
        reg = reg * (1 - sh)
    img[y0c:y1c, x0c:x1c] = reg * (1 - a) + col * a
    return img


# ---------------------------------------------------------------- effects
def motion_blur_h(img, k):
    k = int(k)
    if k < 3: return img
    ker = np.ones((1, k), np.float32) / k
    return cv2.filter2D(img, -1, ker)


def light_leak(h, w, t, seed=0, hue=(1.0, 0.55, 0.18)):
    """Procedural warm light leak (soft moving blobs), returns float RGB to be screen-blended."""
    rng = np.random.default_rng(seed)
    sw, sh = w // 8, h // 8
    y, x = np.mgrid[0:sh, 0:sw].astype(np.float32)
    acc = np.zeros((sh, sw), np.float32)
    for i in range(4):
        cx = rng.uniform(-0.2, 1.2) * sw + math.sin(t * 1.7 + i) * sw * 0.25
        cy = rng.uniform(0, 1) * sh + math.cos(t * 1.3 + i * 2) * sh * 0.2
        r = rng.uniform(0.25, 0.6) * sw
        acc += np.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (r * r))) * rng.uniform(0.5, 1.0)
    acc = cv2.resize(acc, (w, h), interpolation=cv2.INTER_CUBIC)
    return acc[..., None] * np.array(hue, np.float32)


def screen(a, b):
    return 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))
