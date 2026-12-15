"""TAKAI launch film v2 — picture renderer (16:9, 1920x1080, 30 fps).

python3 film.py OUT.mp4            full render (pipes to x264 CRF 14)
STILLS=12.0,26.9 python3 film.py PREFIX   write graded stills only
"""
import os, sys, glob
import numpy as np, cv2, subprocess
sys.path.insert(0, os.path.dirname(__file__))
from look import *

V2 = WORK + '/v2'
MK, PX = WORK + '/clips/mk/', WORK + '/clips/px/'
C2 = V2 + '/clips/'
CG = V2 + '/cg/'

# Music-locked anchors (see notes/v2_music_map.md). Bars of the main groove: 26.95 + k*2.2756
END = 58.8

def S(t0, t1, src, ss, speed=1.0, z=(1.0, 1.0), cx=(0.5, 0.5), cy=(0.5, 0.5), **g):
    return dict(kind='v', t0=t0, t1=t1, src=src, ss=ss, speed=speed, z=z, cx=cx, cy=cy, g=g)

def CGS(t0, t1, d, f0, **g):
    return dict(kind='cg', t0=t0, t1=t1, dir=d, f0=f0, g=g)

SHOTS = [
    # I. restraint: the object of value
    S(1.87, 4.90, MK + '63.mp4', 0.2, 0.75, z=(1.0, 1.035), exp=-0.35, sat=0.95),
    S(4.90, 7.60, MK + '49.mp4', 4.3, 0.8, z=(1.035, 1.0), exp=-0.3, sat=0.95),
    S(7.60, 9.60, MK + '74.mp4', 0.4, 0.8, z=(1.0, 1.03), exp=-0.35, sat=0.9),
    S(9.60, 11.35, MK + '4331.mp4', 8.2, 0.8, z=(1.0, 1.03), exp=-0.25, sat=0.85),
    # II. the threat (build)
    S(11.35, 13.57, C2 + 'mk50989.mp4', 0.0, 1.0, z=(1.0, 1.12), exp=-0.15, sat=0.85),
    S(13.57, 15.40, C2 + 'mk40.mp4', 2.0, 1.0, z=(1.05, 1.15), exp=-0.1, sat=0.85),
    S(15.40, 17.35, C2 + 'mk3526.mp4', 0.0, 1.0, z=(1.0, 1.04), exp=-0.2, sat=0.7),
    S(17.35, 18.25, MK + '50990.mp4', 6.0, 1.0, z=(1.0, 1.03), exp=0.0, sat=0.85),
    S(18.25, 19.05, MK + '4331.mp4', 2.0, 1.0, z=(1.03, 1.0), exp=-0.2, sat=0.85),
    S(19.05, 19.85, C2 + 'mk50989.mp4', 8.0, 1.0, z=(1.0, 1.1), exp=-0.1, sat=0.85),
    S(19.85, 20.55, C2 + 'mk40.mp4', 9.0, 1.0, z=(1.1, 1.18), exp=-0.1, sat=0.85),
    S(20.55, 21.85, MK + '50990.mp4', 10.0, 1.0, z=(1.0, 1.04), exp=0.0, sat=0.85),
    S(21.85, 23.60, C2 + 'mk106.mp4', 0.6, 0.6, z=(1.0, 1.03), exp=-2.1, sat=0.3, wb=(0.9, 0.97, 1.12), contrast=1.35),
    S(23.60, 25.48, C2 + 'mk3526.mp4', 1.8, 0.6, z=(1.04, 1.0), exp=-0.5, sat=0.6),
    # III. the answer: CG impact (contact on the downbeat 26.95 = CG frame 45)
    CGS(25.48, 29.23, CG + 'impact', 1),
    # IV. proof: self-healing
    CGS(29.23, 33.78, CG + 'heal', 1),
    # V. Japanese craft
    S(33.78, 35.03, PX + 'px120496.mp4', 10.5, 0.8, z=(1.0, 1.03), exp=-0.2, sat=0.9),
    S(35.03, 36.05, C2 + 'mk3465.mp4', 6.0, 1.0, z=(1.0, 1.02), exp=0.1, sat=0.9),
    S(36.05, 37.20, PX + 'px75267.mp4', 2.4, 0.7, z=(1.0, 1.03), exp=-0.35, sat=0.6),
    S(37.20, 38.33, C2 + 'px36999.mp4', 3.0, 1.0, z=(1.0, 1.06), exp=0.15, sat=0.9),
    S(38.33, 39.47, MK + '4109.mp4', 10.0, 1.0, z=(1.0, 1.03), exp=-0.2, sat=0.9),
    S(39.47, 40.60, MK + '4404.mp4', 2.0, 1.0, z=(1.03, 1.0), exp=-0.3, sat=0.85),
    # VI. the city
    S(40.60, 41.74, PX + 'px181114.mp4', 2.0, 1.0, z=(1.66, 1.76), cx=(0.42, 0.44), cy=(1.0, 1.0), exp=-0.6, sat=0.8),
    S(41.74, 42.88, MK + '4447.mp4', 8.0, 1.0, z=(1.0, 1.03), exp=-0.4, sat=0.8),
    S(42.88, 44.00, PX + 'px110931.mp4', 1.0, 1.0, z=(1.0, 1.06), exp=-0.1, sat=0.9),
    S(44.00, 45.15, C2 + 'mk50989.mp4', 11.0, 1.0, z=(1.0, 1.1), exp=-0.15, sat=0.85),
    S(45.15, 46.30, C2 + 'mk4412.mp4', 0.3, 1.0, z=(1.0, 1.03), exp=-0.1, sat=0.85),
    S(46.30, 47.43, C2 + 'mk4383.mp4', 5.0, 1.0, z=(1.0, 1.03), exp=0.0, sat=0.9),
    S(47.43, 50.60, PX + 'px256109.mp4', 26.5, 1.0, z=(1.0, 1.10), cy=(0.6, 0.6), exp=-0.1, sat=0.9),
    # VII. the house: CG logo (sweep crosses on the final hit 52.90), then the end card
    CGS(51.60, END, CG + 'logo', 1),
]

TEXT = [
    # (t0, t1, jp, en, y, style)
    (2.25, 4.75, '守るべきものがある。', 'SOME THINGS ARE WORTH PROTECTING.', 0.80, 'line'),
    (11.75, 15.15, '道は、容赦しない。', 'THE ROAD SHOWS NO MERCY.', 0.80, 'line'),
    (27.75, 29.18, None, 'UNTOUCHABLE.', 0.50, 'hero'),
    (30.10, 33.55, '自己修復', 'SELF-HEALING FILM', 0.80, 'line'),
    (36.15, 39.35, '日本製', 'MADE IN JAPAN', 0.80, 'line'),
    (40.85, 42.80, '5年〜生涯保証', '5-YEAR TO LIFETIME WARRANTY', 0.80, 'line'),
    (43.05, 45.10, '認定施工ネットワーク', 'CERTIFIED INSTALLER NETWORK', 0.80, 'line'),
]


_SH = {}
def _shade():
    if 'g' not in _SH:
        y = np.linspace(0, 1, H, dtype=np.float32)
        g = np.clip((y - 0.55) / 0.30, 0, 1) ** 1.5
        _SH['g'] = g[:, None, None]
    return _SH['g']


def draw_line(x, t, t0, t1, jp, en, yfrac, style):
    e = env(t, t0, t1, 0.55, 0.45)
    if e <= 0:
        return x
    u = smooth((t - t0) / 1.2)
    if style == 'hero':
        tr = 0.30 + 0.10 * u
        im = text_img(en, FONT_EN, 120, tr, WHITE)
        x = over(x, im, W / 2, H * yfrac, e, blur=(1 - u) * 6, glow=0.35)
        return x
    cy = H * yfrac
    tr = 0.30 + 0.06 * u
    # lower-third shade: a soft gradient that keeps the type legible over busy plates
    g = _shade()
    x = x * (1 - g * 0.55 * e)
    if jp:
        jim = text_img(jp, FONT_JP, 40, 0.18, GOLD)
        x = over(x, jim, W / 2, cy - 34, e, blur=(1 - smooth((t - t0) / 0.8)) * 4)
    x = rule(x, W / 2, cy + 2, 120 * smooth((t - t0 - 0.15) / 0.7), e * 0.85)
    eim = text_img(en, FONT_EN, 26, tr, WHITE)
    x = over(x, eim, W / 2, cy + 34, e * smooth((t - t0 - 0.2) / 0.6), blur=(1 - smooth((t - t0 - 0.2) / 0.8)) * 3)
    return x


def end_card(x, t):
    """Luxury-house end card over the CG logo plate."""
    t0 = 54.0
    if t < t0:
        return x
    e1 = smooth((t - t0) / 0.9)
    e2 = smooth((t - t0 - 0.5) / 0.9)
    e3 = smooth((t - t0 - 1.3) / 0.9)
    cy = 812
    jim = text_img('和の心、世界を守る', FONT_JP, 46, 0.22, GOLD)
    x = over(x, jim, W / 2, cy, e1, blur=(1 - e1) * 5)
    x = rule(x, W / 2, cy + 42, 180 * e2, e2 * 0.8)
    eim = text_img('THE SPIRIT OF JAPAN, PROTECTING THE WORLD.', FONT_EN, 25, 0.34, WHITE)
    x = over(x, eim, W / 2, cy + 78, e2, blur=(1 - e2) * 3)
    uim = text_img('takaifilms.jp', FONT_EN_R, 24, 0.20, (200, 200, 200))
    x = over(x, uim, W / 2, cy + 136, e3 * 0.85)
    return x


def cg_frame(sh, t, cache={}):
    d = sh['dir']
    fi = int(round((t - sh['t0']) * FPS)) + sh['f0']
    files = sorted(glob.glob(d + '/f_*.jpg')) + sorted(glob.glob(d + '/f_*.png'))
    last = int(os.path.basename(files[-1])[2:6]) if files else 1
    fi = min(fi, last)
    for ext in ('jpg', 'png'):
        p = f'{d}/f_{fi:04d}.{ext}'
        if os.path.exists(p):
            im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
            if im.dtype != np.uint8:
                im = (im / 257).astype(np.uint8)
            return cv2.cvtColor(im, cv2.COLOR_BGR2RGB), fi, last
    return np.zeros((H, W, 3), np.uint8), fi, last


def render(out, stills=None):
    n = int(round(END * FPS))
    enc = None
    if not stills:
        enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                                '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
                                '-tune', 'film', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                                '-color_trc', 'bt709', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    want = None if not stills else set(int(round(s * FPS)) for s in stills)
    streams = {}
    for fi in range(n):
        t = fi / FPS
        if want is not None and fi not in want:
            # still mode: only decode what is needed
            continue
        x = np.zeros((H, W, 3), np.float32)
        for k, sh in enumerate(SHOTS):
            if not (sh['t0'] <= t < sh['t1']):
                continue
            g = dict(sh['g'])
            if sh['kind'] == 'cg':
                img, cfi, last = cg_frame(sh, t)
                x = grade(img, cg=True, exp=g.get('exp', 0.0), sat=g.get('sat', 1.0))
                if 'impact' in sh['dir'] and t > 27.5:
                    # rack-defocus the debris away so "UNTOUCHABLE." owns the frame
                    u = smooth((t - 27.5) / 0.55)
                    x = cv2.GaussianBlur(x, (0, 0), 0.5 + 13 * u) * (1 - 0.5 * u)
                if 'logo' in sh['dir'] and t > sh['t0'] + (last - 1) / FPS:
                    # hold the final plate with a very slow push for the end card
                    u = (t - sh['t0'] - (last - 1) / FPS)
                    zz = 1.0 + 0.006 * u
                    M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, zz)
                    x = cv2.warpAffine(x, M, (W, H), flags=cv2.INTER_CUBIC)
            else:
                sw_, sh_ = probe(sh['src'])[:2]
                dw, dh = (sw_, sh_) if sw_ > 1920 else (W, H)
                if want is None:
                    if k not in streams:
                        nf = int(round((sh['t1'] - sh['t0']) * FPS)) + 2
                        streams = {k: stream(sh['src'], sh['ss'], nf, sh['speed'], dw, dh)}
                    img = next(streams[k])
                else:
                    ss = sh['ss'] + (t - sh['t0']) * sh['speed']
                    img = next(stream(sh['src'], ss, 1, 1.0, dw, dh))
                u = (t - sh['t0']) / (sh['t1'] - sh['t0'])
                zz = sh['z'][0] + (sh['z'][1] - sh['z'][0]) * u
                cx = sh['cx'][0] + (sh['cx'][1] - sh['cx'][0]) * u
                cy = sh['cy'][0] + (sh['cy'][1] - sh['cy'][0]) * u
                fr = frame_at(img, zz, cx, cy)
                x = grade(fr, exp=g.get('exp', 0.0), sat=g.get('sat', 0.9), wb=g.get('wb', (1, 1, 1)),
                          contrast=g.get('contrast', 1.12), black=g.get('black', 0.004))
            # micro fades at cut points are not used: hard cuts on the music
        # dips to black
        for a, b in ((0.0, 1.87), (49.86, 51.6)):
            pass
        if 49.86 <= t < 51.6:
            x = x * (1 - smooth((t - 49.86) / 0.75))
        if t >= END - 1.3:
            x = x * smooth((END - t) / 1.3)
        for (t0, t1, jp, en, yf, st) in TEXT:
            x = draw_line(x, t, t0, t1, jp, en, yf, st)
        x = end_card(x, t)
        x = finish(x, fi, hal=0.14, grain_amt=0.014, vig=0.22)
        if t >= END - 1.3:
            x = x * smooth((END - t) / 1.3)
        u8 = to_u8(x)
        if enc:
            enc.stdin.write(u8.tobytes())
        else:
            cv2.imwrite(f'{out}_{t:06.2f}.jpg', cv2.cvtColor(u8, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 95])
        if fi % 60 == 0:
            print('frame', fi, '/', n, flush=True)
    if enc:
        enc.stdin.close(); enc.wait()


if __name__ == '__main__':
    st = os.environ.get('STILLS')
    render(sys.argv[1], [float(s) for s in st.split(',')] if st else None)
