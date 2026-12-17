"""TAKAI launch film v6 "EARNED". 16:9, 1920x1080, 30 fps.

Arc: sacrifice -> pride -> threat -> protection -> pride. Real people (Mixkit / Pixabay), the red roadster of the
Mixkit 49/50/63/64/66/74 shoot as the car that was earned, and our own Blender plates (impact / heal / logo).

python3 film6.py timeline [OUT.json]      write timeline.json for mix6.py, print the caption table
python3 film6.py OUT.mp4 [T0 T1]          render frames in [T0, T1) to x264 CRF 14
STILLS=12.0,26.9 python3 film6.py PREFIX  graded stills only

Every caption holds fully on screen for max(2.2 s, 0.8 s + 0.065 s per character), 0.25 s in and 0.25 s out,
one line at a time.
"""
import os, sys, glob, math, json
import numpy as np, cv2, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from look import *

FONT_JP = WORK + '/fonts/ShipporiMincho-500-v6.ttf'
IFD = '/usr/share/fonts/opentype/inter/'
F_EN = IFD + 'InterDisplay-SemiBold.otf'
F_READ = IFD + 'InterDisplay-Medium.otf'
F_BOLD = IFD + 'InterDisplay-Bold.otf'
# v6b sharpness pass: every clip is >=1080p and every CG plate is a native full-HD frame (no blending)
WORK_B = os.environ.get('WORK_B', '/home/user/tools/takai-work-v6b')
C = WORK_B + '/clips/'
CG = WORK_B + '/cg/'

GRIT = dict(wb=(1.10, 1.0, 0.86), sat=0.80, exp=-0.05, contrast=1.22)       # the grind: warm, gritty
DAWN = dict(wb=(0.92, 0.98, 1.10), sat=0.70, exp=-0.25, contrast=1.18)      # 4:47 AM
GOLDH = dict(wb=(1.10, 1.0, 0.86), sat=1.0, exp=0.0, contrast=1.10)         # pride / joy
NIGHT = dict(wb=(1.03, 1.0, 0.95), sat=0.95, exp=0.0, contrast=1.12)
COLD = dict(wb=(0.86, 0.97, 1.16), sat=0.40, exp=-0.15, contrast=1.25)      # the threat
FIN, FOUT = 0.25, 0.25
BEAT = 60 / 89.10                 # music tempo (Pixabay 633814)


def hold_for(text):
    return max(2.2, 0.8 + 0.065 * max(len(x) for x in text.split('\n')))


def fr(t):
    return round(t * FPS) / FPS


SHOTS, CAPS = [], []
MARK = {}


def shot(t0, t1, src, ss, speed=1.0, z=(1.0, 1.05), cx=(0.5, 0.5), cy=(0.5, 0.5), g=GRIT, **kw):
    d = dict(kind='v', t0=fr(t0), t1=fr(t1), src=C + src + '.mp4', ss=ss, speed=speed, z=z, cx=cx, cy=cy, g=dict(g))
    d['g'].update(kw)
    SHOTS.append(d)
    return fr(t1)


def cg(t0, t1, d, f0, speed):
    SHOTS.append(dict(kind='cg', t0=fr(t0), t1=fr(t1), dir=CG + d, f0=f0, speed=speed))
    return fr(t1)


def cap(t_in, en, style='line', hold=None):
    h = hold if hold is not None else hold_for(en)
    t_in = fr(t_in)
    t_out = fr(t_in + FIN + h + FOUT)
    CAPS.append(dict(t0=t_in, t1=t_out, en=en, style=style, hold=round(t_out - t_in - FIN - FOUT, 3)))
    return t_out


def build():
    B2 = 2 * BEAT
    # ---------------- 1. cold open: black, a phone alarm, 4:47 AM, a hand kills it
    MARK['alarm'] = 0.35
    cap(0.55, '4:47 AM', 'stamp', hold=1.6)
    t = shot(2.3, 4.6, 'mk39786', 4.3, z=(1.06, 1.12), cx=(0.6, 0.62), g=DAWN)
    MARK['alarm_off'] = fr(2.3 + (6.15 - 4.3))      # his hand reaches the phone
    # ---------------- 2. the grind: two-beat cuts, music building
    MARK['grind'] = t
    # v6b: one protagonist (the young man in the office-overtime series) threaded through anonymous working hands
    grind = [('mk39808', 1.2, dict(g=NIGHT, exp=-0.05)), ('mk39841', 0.6, dict(g=NIGHT)), ('mk4125', 3.0, {}),
             ('mk41937', 2.0, {}), ('mk4716', 2.0, {}),
             ('mk31267', 2.4, {}), ('mk39841', 7.4, dict(g=NIGHT)), ('mk41933', 12.5, {}),
             ('mk18263', 4.6, {}), ('mk39838', 8.6, dict(g=NIGHT))]
    tt = t
    for i, (src, ss, kw) in enumerate(grind):
        kw = dict(kw)
        g = kw.pop('g', GRIT)
        d = B2 * (1.5 if i == len(grind) - 1 else 1.0)
        shot(tt, tt + d, src, ss, z=(1.04, 1.11), g=g, **kw)
        tt += d
    c = cap(t + 0.35, 'Every early alarm.')
    c = cap(c + 0.65, 'Every double shift.')
    c = cap(c + 0.65, 'Every \u201cnot this month.\u201d')
    assert c <= tt + 0.05, (c, tt)
    t = fr(tt)
    # ---------------- 3. the moment: keys in a hand, the headlights wake, the reveal
    MARK['keys'] = t
    t = shot(t, t + 2.3, 'cv_8893', 1.2, speed=0.8, z=(1.04, 1.10), cx=(0.42, 0.45), g=GOLDH)
    MARK['key_touch'] = fr(MARK['keys'] + (2.4 - 1.2) / 0.8)     # the key meets the lock
    MARK['lights'] = t
    t = shot(t, t + 3.0, 'mk49', 1.6, z=(1.0, 1.06), g=NIGHT, exp=0.05)
    MARK['flare'] = fr(MARK['lights'] + (2.7 - 1.6))
    MARK['reveal'] = t
    t = shot(t, t + 4.4, 'mk66', 7.6, z=(1.12, 1.30), cx=(0.42, 0.40), cy=(0.62, 0.62), g=NIGHT, exp=0.12)
    cap(MARK['reveal'] + 0.4, 'You earned this.', 'hero', hold=3.2)
    t = shot(t, t + 1.5, 'mk42522', 7.4, z=(1.02, 1.07), g=NIGHT, exp=0.1)
    t = shot(t, t + 1.5, 'mk44545', 7.2, z=(1.05, 1.1), g=NIGHT, exp=0.05)
    # ---------------- 4. first drive: joy
    MARK['drive'] = t
    MARK['ignition'] = fr(t + 0.25)
    t = shot(t, t + 1.0, 'mk40036', 1.0, z=(1.02, 1.07), g=GOLDH)
    t = shot(t, t + 1.3, 'mk52427', 0.4, z=(1.0, 1.06), g=GOLDH)
    t = shot(t, t + 1.1, 'px35124', 2.0, z=(1.0, 1.06), g=GOLDH)
    t = shot(t, t + 1.4, 'mk41583', 12.3, z=(1.02, 1.07), g=GOLDH)
    t = shot(t, t + 1.2, 'mk41563', 4.0, z=(1.0, 1.06), g=GOLDH)
    t = shot(t, t + 1.1, 'mk63', 1.0, z=(1.02, 1.1), g=GOLDH)
    # ---------------- 5. the turn: music dead
    MARK['turn'] = t
    c = cap(t + 0.3, "The road doesn\u2019t care what it cost you.")
    t = shot(t, c + 0.15, 'px188178', 20.0, speed=0.6, z=(1.10, 1.22), cx=(0.5, 0.55), g=COLD)
    # ---------------- 6. sensational: slow motion, cold
    MARK['storm'] = t
    t = shot(t, t + 1.1, 'mk4069', 31.0, speed=0.5, z=(1.15, 1.25), cx=(0.62, 0.66), cy=(0.4, 0.4), g=COLD)
    MARK['hail'] = t
    t = shot(t, t + 1.0, 'px39332', 6.0, speed=0.5, z=(1.1, 1.18), g=COLD, sat=0.3)
    t = shot(t, t + 1.0, 'px45705', 12.0, z=(1.05, 1.12), g=COLD)
    t = shot(t, t + 0.8, 'px11579', 10.0, speed=0.5, z=(1.2, 1.3), g=COLD)
    MARK['impact_cg'] = t
    t = cg(t, t + 2.4, 'impact', 48, 1.0)      # rendered natively at half speed (Blender time remap 100->200)
    MARK['contact'] = fr(MARK['impact_cg'] + (88 - 48) / FPS)
    MARK['cut'] = t
    t_u = fr(t + 0.9)
    c = cap(t_u, 'UNTOUCHABLE.', 'title', hold=2.2)
    MARK['heal'] = t = fr(c + 0.1)
    heal_d = 5.6
    cap(t + 0.4, 'Self-healing. Made in Japan.')
    t = cg(t, t + heal_d, 'heal', 1, 1.0)       # 168 native frames (time remap 100->125)
    # ---------------- 7. resolution: night, the owner, the flawless car
    MARK['res'] = t
    c = cap(t + 0.3, 'You gave everything for it.')
    t = shot(t, c + 0.1, 'mk44554', 2.8, z=(1.04, 1.1), g=NIGHT, exp=0.05)
    c = cap(t + 0.3, 'We give everything to protect it.')
    t = shot(t, c + 0.1, 'mk74', 1.0, z=(1.0, 1.06), g=NIGHT, exp=0.08)
    # ---------------- 8. claims, 9. tagline
    MARK['claims'] = t
    c = cap(t + 0.25, 'TAKAI SELF-HEALING PAINT PROTECTION FILM\n5-YEAR TO LIFETIME WARRANTY \u00b7 CERTIFIED INSTALLERS',
            'claim2', hold=3.0)
    t = shot(t, c + 0.15, 'mk63', 6.5, speed=0.6, z=(1.05, 1.1), g=GOLDH, exp=-0.15)
    MARK['tag'] = t
    c = cap(t + 0.3, 'Protect what you earned.', 'hero', hold=2.6)
    t = shot(t, c + 0.25, 'mk66', 10.4, z=(1.22, 1.28), cx=(0.36, 0.36), cy=(0.62, 0.62), g=NIGHT, exp=0.12)
    MARK['dip'] = t
    # ---------------- 10. logo + end card
    t_logo = fr(t + 0.3)
    MARK['logo'] = t_logo
    L = float(os.environ.get('LOGO_LEN', '6.0'))
    end = cg(t_logo, t_logo + L, 'logo', 1, 1.0)
    MARK['endcard'] = fr(t_logo + 1.6)
    MARK['end'] = end


build()
END = MARK['end']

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
    if st == 'stamp':
        im = text_img(c['en'], F_READ, 46, 0.22, (226, 226, 222))
        return shadowed(x, im, W / 2, H * 0.5 + (1 - u) * 6, a)
    if st == 'title':
        im = text_img(c['en'], F_BOLD, 168, 0.10, WHITE)
        return shadowed(x, im, W / 2, H * 0.48 + (1 - u) * 10, a)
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
    x = shadowed(x, text_img('takaifilms.jp', F_READ, 32, 0.10, (215, 215, 215)),
                 W / 2, cy + 150, e3)
    return x


# ---------------------------------------------------------------- plates
_CGF = {}
def _cgread(d, i):
    im = cv2.imread(f'{d}/f_{i:04d}.jpg')
    if im.shape[1] != W:
        im = cv2.resize(im, (W, H), interpolation=cv2.INTER_LANCZOS4)
    return cv2.cvtColor(im, cv2.COLOR_BGR2RGB).astype(np.float32)


def cg_img(d, fi):
    """Plate frame at fractional index fi; frames that were not rendered (every-2nd-frame plates) are blended."""
    if d not in _CGF:
        _CGF[d] = sorted(int(os.path.basename(f)[2:6]) for f in glob.glob(d + '/f_*.jpg'))
    fr_ = _CGF[d]
    fi = max(fr_[0], min(float(fi), fr_[-1]))
    if abs(fi - round(fi)) < 1e-3:     # v6b plates are played at speed 1.0: always a native frame
        fi = round(fi)
    k = int(np.searchsorted(fr_, fi, side='right')) - 1
    a = fr_[k]
    if a == fi or k + 1 >= len(fr_):
        return np.clip(_cgread(d, a), 0, 255).astype(np.uint8)
    b = fr_[k + 1]
    w = (fi - a) / (b - a)
    return np.clip(_cgread(d, a) * (1 - w) + _cgread(d, b) * w, 0, 255).astype(np.uint8)


def stream(path, ss, n_out, speed=1.0):
    """Like look.stream, but the decoder is always reaped when the generator is closed."""
    sw, sh, sfps, dur = probe(path)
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
        lowres = False
        for k, sh in enumerate(SHOTS):
            if not (sh['t0'] <= t < sh['t1']):
                continue
            if sh['kind'] == 'cg':
                img = cg_img(sh['dir'], (t - sh['t0']) * FPS * sh['speed'] + sh['f0'])
                if 'impact' in sh['dir']:
                    x = grade(img, cg=True, exp=0.0, sat=0.8, wb=(0.96, 0.99, 1.05))
                else:
                    x = grade(img, cg=True, exp=0.05 if 'heal' in sh['dir'] else 0.0, sat=1.0)
                x = np.clip(x + 0.5 * (x - cv2.GaussianBlur(x, (0, 0), 1.2)), 0, None)   # CG plates are upscaled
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
            lowres = probe(sh['src'])[0] < 1900
            u = tl / (sh['t1'] - sh['t0'])
            zz = sh['z'][0] + (sh['z'][1] - sh['z'][0]) * u
            cx = sh['cx'][0] + (sh['cx'][1] - sh['cx'][0]) * u
            cy = sh['cy'][0] + (sh['cy'][1] - sh['cy'][0]) * u
            g = sh['g']
            x = grade(frame_at(img, zz, cx, cy), exp=g.get('exp', 0.0), sat=g.get('sat', 0.9),
                      wb=g.get('wb', (1, 1, 1)), contrast=g.get('contrast', 1.12), black=0.004)
            if lowres:      # 720p sources: restore a little edge after the upscale
                x = np.clip(x + 0.35 * (x - cv2.GaussianBlur(x, (0, 0), 1.4)), 0, None)
        if MARK['dip'] - 0.45 <= t < MARK['logo']:
            x = x * (1 - smooth((t - (MARK['dip'] - 0.45)) / 0.4))
        if t >= END - 1.0:
            x = x * smooth((END - t) / 1.0)
        for c in CAPS:
            x = draw_caption(x, t, c)
        x = end_card(x, t)
        in_cg = t >= MARK['logo'] or MARK['heal'] <= t < MARK['res'] or MARK['impact_cg'] <= t < MARK['cut']
        grit = MARK['grind'] <= t < MARK['keys'] or MARK['turn'] <= t < MARK['impact_cg']
        x = finish(x, fi, hal=0.12, grain_amt=0.010 if in_cg else (0.024 if grit else 0.016), vig=0.26)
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
    j = dict(end=END, beat=BEAT, marks=MARK, captions=CAPS,
             shots=[dict(kind=s['kind'], t0=s['t0'], t1=s['t1'], src=os.path.basename(s.get('src', s.get('dir', ''))))
                    for s in SHOTS])
    json.dump(j, open(path, 'w'), indent=1, default=float)


if __name__ == '__main__':
    if sys.argv[1] == 'timeline':
        timeline_json(sys.argv[2] if len(sys.argv) > 2 else WORK + '/timeline.json')
        for c in CAPS:
            print(f"{c['t0']:6.2f}-{c['t1']:6.2f} hold {c['hold']:.2f}  {c['en']!r}")
        for s in SHOTS:
            print(f"   shot {s['t0']:6.2f}-{s['t1']:6.2f} {os.path.basename(s.get('src', s.get('dir', '')))}")
        print('marks', {k: round(v, 2) for k, v in MARK.items()})
        sys.exit()
    st = os.environ.get('STILLS')
    if st:
        render(sys.argv[1], 0, END, [float(s) for s in st.split(',')])
    else:
        a = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
        b = float(sys.argv[3]) if len(sys.argv) > 3 else END
        render(sys.argv[1], a, b)
