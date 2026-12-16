"""TAKAI launch film v3 "THE OWNER'S MIND": picture renderer (16:9, 1920x1080, 30 fps).

python3 film3.py OUT.mp4 [T0 T1]       render frames in [T0, T1) to x264 CRF 14 (chunks are concatenated)
STILLS=12.0,26.9 python3 film3.py PREFIX   write graded stills only

Reuses the v2 grade/type toolkit (src-v2/look.py) and the v2 Blender plates (impact / heal / logo).
"""
import os, sys, glob, math
import numpy as np, cv2, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'src-v2'))
from look import *

FONT_JP = WORK + '/fonts/ShipporiMincho-500-v3.ttf'   # v3 subset (every glyph used in this film)
V2 = WORK + '/v2'
V3 = WORK + '/v3'
MK = V3 + '/clips/mk'
PX = V3 + '/clips/px/'
CG = V2 + '/cg/'
END = 58.0

COLD = dict(wb=(0.92, 0.98, 1.10), sat=0.62, exp=-0.25, contrast=1.16)
WARM = dict(wb=(1.07, 1.0, 0.90), sat=0.98, exp=0.0, contrast=1.10)


def S(t0, t1, src, ss, speed=1.0, z=(1.0, 1.04), cx=(0.5, 0.5), cy=(0.5, 0.5), g=COLD, **kw):
    d = dict(kind='v', t0=t0, t1=t1, src=src, ss=ss, speed=speed, z=z, cx=cx, cy=cy, g=dict(g))
    d['g'].update(kw)
    return d


def SCAN(t0, t1, src, ss, hold, ring, label, speed=1.0, g=COLD, z=(1.0, 1.0)):
    """Moving plate that freezes at t0+hold: the mind locks onto the threat (ring = cx, cy, r in px)."""
    d = S(t0, t1, src, ss, speed, z=z, g=g)
    d.update(kind='scan', hold=hold, ring=ring, label=label)
    return d


def CGS(t0, t1, d, f0, speed=1.0, g=None):
    return dict(kind='cg', t0=t0, t1=t1, dir=d, f0=f0, speed=speed, g=g or {})


SHOTS = [
    # ---------------- ACT 1: the obsessions (cold, clinical)
    S(0.90, 3.10, MK + '4257.mp4', 0.60, 0.8, z=(1.0, 1.06)),
    S(3.10, 5.90, MK + '66.mp4', 1.0, 1.0, z=(1.0, 1.16), cx=(0.5, 0.56), cy=(0.5, 0.58), exp=0.35),
    S(5.90, 8.60, MK + '41571.mp4', 5.2, 1.0, z=(1.0, 1.04)),
    S(8.60, 11.20, MK + '1919.mp4', 2.0, 1.0, z=(1.0, 1.04)),
    S(11.20, 13.70, PX + 'carwash114686.mp4', 2.0, 1.0, z=(1.0, 1.04)),
    S(13.70, 16.20, PX + 'polish.mp4', 4.0, 1.0, z=(1.0, 1.04)),
    S(16.20, 18.60, MK + '63.mp4', 4.0, 0.7, z=(1.04, 1.10)),
    S(18.60, 20.40, MK + '2450.mp4', 3.0, 1.0, z=(1.0, 1.03)),
    # ---------------- ACT 2: the intrusive thought (scan + freeze)
    SCAN(20.40, 21.60, PX + 'door.mp4', 12.0, 0.45, (1090, 560, 170), 'THE DOOR'),
    SCAN(21.60, 22.80, PX + 'cart.mp4', 2.0, 0.45, (800, 520, 220), 'THE TROLLEY'),
    SCAN(22.80, 24.00, PX + 'dirt58111.mp4', 23.0, 0.45, (920, 560, 150), 'THE GRAVEL'),
    SCAN(24.00, 25.20, MK + '1919.mp4', 6.0, 0.45, (1560, 850, 150), 'THE TRUCK'),
    SCAN(25.20, 26.40, PX + 'carwash3555.mp4', 10.8, 0.45, (1000, 500, 190), 'THE BRUSH'),
    # faster: the mind loops
    S(26.40, 26.90, MK + '49682.mp4', 1.0, 1.0, z=(1.15, 1.2)),
    SCAN(26.90, 27.40, PX + 'door.mp4', 12.3, 0.20, (1090, 560, 150), 'AGAIN'),
    S(27.40, 27.80, MK + '4257.mp4', 2.6, 1.0, z=(1.3, 1.4)),
    SCAN(27.80, 28.30, PX + 'carwash3555.mp4', 11.3, 0.20, (1000, 500, 170), 'AGAIN'),
    S(28.30, 28.65, MK + '43185.mp4', 3.0, 1.0, z=(1.0, 1.05)),
    SCAN(28.65, 29.05, PX + 'dirt58111.mp4', 23.4, 0.15, (920, 560, 130), 'AGAIN'),
    # 29.05 hard cut to black + silence: "We know."
    # ---------------- ACT 3: the release (warm, open)
    CGS(33.20, 37.60, CG + 'heal', 1, speed=1.02),
    S(37.60, 40.00, MK + '41563.mp4', 2.0, 1.0, z=(1.0, 1.04), g=WARM),
    S(40.00, 42.40, PX + 'dirt58111.mp4', 8.0, 1.0, z=(1.0, 1.04), g=WARM),
    S(42.40, 44.60, MK + '4331.mp4', 3.0, 1.0, z=(1.0, 1.04), g=WARM, exp=-0.1),
    S(44.60, 47.00, MK + '52450.mp4', 3.0, 1.0, z=(1.0, 1.04), g=WARM),
    S(47.00, 49.40, MK + '41583.mp4', 9.0, 1.0, z=(1.0, 1.04), g=WARM),
    S(49.40, 52.20, MK + '52452.mp4', 14.0, 1.0, z=(1.0, 1.05), g=WARM),
    CGS(52.20, END, CG + 'logo', 1),
]

# intrusive flash-forwards: (t, n_frames, cg dir, frame). Spaced >= 0.9 s apart (< 3 flashes / s).
FLASHES = [
    (21.43, 4, 'impact', 44),
    (22.63, 4, 'heal', 1),
    (23.83, 4, 'impact', 48),
    (25.03, 4, 'heal', 20),
    (26.23, 5, 'impact', 46),
]

# (t0, t1, jp, en, y, style)
TEXT = [
    (3.35, 5.80, 'いつも、いちばん遠くに停める。', 'You park at the far end.', 0.80, 'line'),
    (6.15, 8.50, '小石の音が、全部聞こえる。', 'You hear every pebble.', 0.80, 'line'),
    (8.85, 11.10, 'トラックの後ろには、つかない。', 'You leave a gap behind every truck.', 0.80, 'line'),
    (11.45, 13.60, '洗車機は、信用しない。', "You don't trust the brushes.", 0.80, 'line'),
    (13.95, 16.10, '誰にも見えない傷まで、磨く。', 'You polish out marks no one else can see.', 0.80, 'line'),
    (16.45, 18.50, 'その跡、今日もう三回見た。', "You've checked that mark three times today.", 0.80, 'line'),
    (18.80, 20.35, '隣の車のドアが、気になる。', 'You notice the door next to yours.', 0.80, 'line'),
    (29.45, 31.05, None, 'We know.', 0.50, 'hero'),
    (31.35, 33.05, None, 'We think about it too.', 0.50, 'hero'),
    (34.00, 35.55, '自己修復', 'It heals.', 0.50, 'hero'),
    (35.75, 37.50, 'だから、もう気にしなくていい。', "So you don't have to.", 0.80, 'line'),
    (38.00, 39.90, None, 'Breathe.', 0.50, 'hero'),
    (40.25, 42.30, '避けてきた道を、走ろう。', 'Drive the road you avoided.', 0.80, 'line'),
    (42.65, 44.50, 'どこにでも、停めよう。', 'Park anywhere.', 0.80, 'line'),
    (44.85, 46.90, '自己修復フィルム ・ 日本製', 'SELF-HEALING FILM.  MADE IN JAPAN.', 0.80, 'claim'),
    (47.25, 49.30, '5年〜生涯保証 ・ 認定施工ネットワーク', '5-YEAR TO LIFETIME WARRANTY.  CERTIFIED INSTALLERS.', 0.80, 'claim'),
    (49.70, 51.70, '恐れずに、愛そう。', 'Love it without the fear.', 0.78, 'hero'),
]

CYAN = (196, 226, 236)
RED = (226, 74, 58)

_SH = {}
def _shade():
    if 'g' not in _SH:
        y = np.linspace(0, 1, H, dtype=np.float32)
        g = np.clip((y - 0.52) / 0.33, 0, 1) ** 1.4
        _SH['g'] = g[:, None, None]
    return _SH['g']


def draw_line(x, t, t0, t1, jp, en, yfrac, style):
    e = env(t, t0, t1, 0.30, 0.30)
    if e <= 0:
        return x
    u = smooth((t - t0) / 0.6)
    if style == 'hero':
        if yfrac > 0.6:
            x = x * (1 - _shade() * 0.7 * e)
        im = text_img(en, FONT_EN, 96, 0.02 + 0.03 * u, WHITE)
        cy = H * yfrac
        if jp:
            jim = text_img(jp, FONT_JP, 40, 0.20, GOLD)
            x = over(x, jim, W / 2, cy - 82, e, blur=(1 - u) * 4)
        x = over(x, im, W / 2, cy, e, blur=(1 - u) * 5, glow=0.25)
        return x
    cy = H * yfrac
    g = _shade()
    x = x * (1 - g * (0.62 if style == 'line' else 0.78) * e)
    size = 64 if style == 'line' else 40
    tr = 0.01 + 0.02 * u if style == 'line' else 0.16 + 0.04 * u
    if jp:
        jim = text_img(jp, FONT_JP, 36, 0.16, GOLD)
        x = over(x, jim, W / 2, cy - 58, e, blur=(1 - u) * 3)
    eim = text_img(en, FONT_EN if style == 'line' else FONT_EN_R, size, tr, WHITE)
    x = over(x, eim, W / 2, cy + 6, e * smooth((t - t0 - 0.08) / 0.4), blur=(1 - smooth((t - t0) / 0.5)) * 3)
    return x


def end_card(x, t):
    t0 = 54.6
    if t < t0:
        return x
    e1 = smooth((t - t0) / 0.9)
    e2 = smooth((t - t0 - 0.5) / 0.9)
    e3 = smooth((t - t0 - 1.1) / 0.9)
    cy = 812
    jim = text_img('和の心、世界を守る', FONT_JP, 46, 0.22, GOLD)
    x = over(x, jim, W / 2, cy, e1, blur=(1 - e1) * 5)
    x = rule(x, W / 2, cy + 42, 180 * e2, e2 * 0.8)
    eim = text_img('THE SPIRIT OF JAPAN, PROTECTING THE WORLD.', FONT_EN, 25, 0.34, WHITE)
    x = over(x, eim, W / 2, cy + 78, e2, blur=(1 - e2) * 3)
    uim = text_img('takaifilms.jp', FONT_EN_R, 26, 0.20, (210, 210, 210))
    x = over(x, uim, W / 2, cy + 136, e3 * 0.9)
    return x


def cg_img(d, fi):
    files = sorted(glob.glob(d + '/f_*.jpg'))
    last = int(os.path.basename(files[-1])[2:6])
    first = int(os.path.basename(files[0])[2:6])
    fi = max(first, min(fi, last))
    im = cv2.imread(f'{d}/f_{fi:04d}.jpg')
    return cv2.cvtColor(im, cv2.COLOR_BGR2RGB)


_ring_mask = {}
def scan_fx(x, t, sh):
    """Freeze-frame annotation: the brain locks onto the threat."""
    tf = sh['t0'] + sh['hold']
    if t < tf:
        return x
    k = t - tf
    rx, ry, rr = sh['ring']
    key = (rx, ry, rr)
    if key not in _ring_mask:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        d = np.sqrt((xx - rx) ** 2 + (yy - ry) ** 2)
        _ring_mask[key] = np.clip((d - rr * 0.92) / (rr * 0.5), 0, 1)[..., None]
    m = _ring_mask[key]
    a = smooth(k / 0.12)
    # outside the ring: drained and darkened; inside: the threat keeps its colour
    L = (x @ LUMA)[..., None]
    out = L * 0.55 + x * 0.0
    x = x * (1 - m * a) + out * m * a
    u8 = np.zeros((H, W, 3), np.uint8)
    p = smooth(k / 0.28)
    ov = np.zeros((H, W), np.uint8)
    col = (255, 255, 255)
    cv2.ellipse(ov, (int(rx * 4), int(ry * 4)), (int(rr * 4), int(rr * 4)), -90, 0, 360 * p, 255, 3, cv2.LINE_AA, 2)
    # tick marks (crosshair) appear after the ring closes
    q = smooth((k - 0.2) / 0.15)
    if q > 0:
        for ang in (0, 90, 180, 270):
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            p0 = (int((rx + ca * (rr + 10)) * 4), int((ry + sa * (rr + 10)) * 4))
            p1 = (int((rx + ca * (rr + 10 + 26 * q)) * 4), int((ry + sa * (rr + 10 + 26 * q)) * 4))
            cv2.line(ov, p0, p1, 255, 3, cv2.LINE_AA, 2)
        # leader line to the label
        sd = -1 if rx > 1300 else 1
        lx0, ly0 = rx + sd * rr * 0.707, ry - rr * 0.707
        lx1, ly1 = lx0 + sd * 60 * q, ly0 - 60 * q
        lx2 = lx1 + sd * 110 * q
        cv2.line(ov, (int(lx0 * 4), int(ly0 * 4)), (int(lx1 * 4), int(ly1 * 4)), 255, 2, cv2.LINE_AA, 2)
        cv2.line(ov, (int(lx1 * 4), int(ly1 * 4)), (int(lx2 * 4), int(ly1 * 4)), 255, 2, cv2.LINE_AA, 2)
    ovf = ov.astype(np.float32)[..., None] / 255 * 0.92
    c = np.array(RED, np.float32) / 255 if sh['label'] == 'AGAIN' else np.array(CYAN, np.float32) / 255
    x = x * (1 - ovf) + c * ovf
    if q > 0:
        lim = text_img(sh['label'], FONT_EN_R, 30, 0.30, tuple(int(v) for v in (c * 255)))
        sd = -1 if rx > 1300 else 1
        lx1 = rx + sd * (rr * 0.707 + 60)
        ly1 = ry - rr * 0.707 - 60
        x = over(x, lim, lx1 + sd * (10 + lim.shape[1] / 2), ly1 - 26, q)
    return x


def render(out, t_a=0.0, t_b=END, stills=None):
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
                cfi = int(round((t - sh['t0']) * FPS * sh['speed'])) + sh['f0']
                img = cg_img(sh['dir'], cfi)
                if 'logo' in sh['dir']:
                    x = grade(img, cg=True)
                    x = np.clip(x + 0.7 * (x - cv2.GaussianBlur(x, (0, 0), 1.1)), 0, None)
                else:
                    x = grade(img, cg=True, exp=0.05, sat=1.0)
                continue
            tl = t - sh['t0']
            if sh['kind'] == 'scan' and tl >= sh['hold']:
                tl_src = sh['hold']  # frozen
            else:
                tl_src = tl
            if want is None:
                if k not in streams:
                    nf = int(round((sh['t1'] - sh['t0']) * FPS)) + 2
                    streams = {k: stream(sh['src'], sh['ss'] + (t - sh['t0']) * sh['speed'], nf, sh['speed'])}
                    held = {}
                if sh['kind'] == 'scan' and tl >= sh['hold'] and 'img' in held:
                    img = held['img']
                else:
                    img = next(streams[k]); held['img'] = img
            else:
                img = next(stream(sh['src'], sh['ss'] + tl_src * sh['speed'], 1, 1.0))
            u = (t - sh['t0']) / (sh['t1'] - sh['t0'])
            zz = sh['z'][0] + (sh['z'][1] - sh['z'][0]) * u
            if sh['kind'] == 'scan' and tl >= sh['hold']:
                zz = 1.0 + 0.035 * smooth((tl - sh['hold']) / 0.6)   # the mind leans in
            cx = sh['cx'][0] + (sh['cx'][1] - sh['cx'][0]) * u
            cy = sh['cy'][0] + (sh['cy'][1] - sh['cy'][0]) * u
            fr = frame_at(img, zz, cx, cy)
            x = grade(fr, exp=g.get('exp', 0.0), sat=g.get('sat', 0.9), wb=g.get('wb', (1, 1, 1)),
                      contrast=g.get('contrast', 1.12), black=0.004)
            if sh['kind'] == 'scan':
                x = scan_fx(x, t, sh)
        # intrusive flash-forwards (cold, hard, very short)
        for (ft, nfr, d, cf) in FLASHES:
            if ft <= t < ft + nfr / FPS:
                j = int(round((t - ft) * FPS))
                img = cg_img(CG + d, cf + j)
                y = grade(img, cg=True, exp=-0.2, sat=0.25, wb=(0.9, 0.98, 1.12))
                x = y * 0.85
        # dips
        if 51.55 <= t < 52.2:
            x = x * (1 - smooth((t - 51.55) / 0.6))
        if 52.2 <= t < 52.8:
            x = x * smooth((t - 52.2) / 0.6)
        if t >= END - 1.2:
            x = x * smooth((END - t) / 1.2)
        for (t0, t1, jp, en, yf, st) in TEXT:
            x = draw_line(x, t, t0, t1, jp, en, yf, st)
        x = end_card(x, t)
        in_cg = t >= 52.2 or 33.2 <= t < 37.6
        x = finish(x, fi, hal=0.10 if t < 33.2 else 0.15, grain_amt=0.010 if in_cg else 0.016, vig=0.24)
        u8 = to_u8(x)
        if enc:
            enc.stdin.write(u8.tobytes())
        else:
            cv2.imwrite(f'{out}_{t:06.2f}.jpg', cv2.cvtColor(u8, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 93])
        if fi % 60 == 0:
            print('frame', fi, '/', n1, flush=True)
    if enc:
        enc.stdin.close(); enc.wait()


if __name__ == '__main__':
    st = os.environ.get('STILLS')
    if st:
        render(sys.argv[1], 0, END, [float(s) for s in st.split(',')])
    else:
        a = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        b = float(sys.argv[3]) if len(sys.argv) > 3 else END
        render(sys.argv[1], a, b)
