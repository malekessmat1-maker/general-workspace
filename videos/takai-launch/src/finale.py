"""Finale: "The Spirit of Japan, Protecting the World" - Tokyo itself gets protected.
A transparent protective film with a gold edge-light is laid across the night skyline (right to left), water beads and
rolls on its surface, a squeegee pass clears it to a glossy finish, and its gold edge-light then traces and resolves into
the TAKAI wordmark glowing in the sky, with bloom and a warm reflection on the city. Everything is procedural, built
in plate space on a locked-off real plate (Pixabay 256109, Tokyo Skytree night), so nothing can drift against the city.
The skyline and the Skytree stay in front of the wordmark through a per-column skyline matte computed from the plate."""
import math, subprocess
import numpy as np, cv2
from PIL import Image
from common import *

PLATE = WORK + '/clips/px/px256109.mp4'
PLATE_SS, PLATE_RATE = 23.5, 0.44          # source seconds per output second
LOGO_PNG = WORK + '/web/takai-logo-white-1.png'
# music-locked beats (output seconds)
T_SH0, T_SH1 = 44.30, 48.20                # film sheet laid across the city
T_SQ0, T_SQ1 = 48.90, 50.95                # squeegee pass clears the water
T_TR0, T_HIT = 50.85, 52.21                # gold edge-light traces the wordmark, ignition on the final taiko hit
T_CARD = 53.40


class Stream:
    """Sequential rawvideo reader."""
    def __init__(self, path, ss, rate, w, h, vf_pre=''):
        self.args = (path, ss, rate, w, h, vf_pre); self.p = None; self.k = -1; self.last = None

    def open(self, k0):
        path, ss, rate, w, h, vf_pre = self.args
        vf = (vf_pre + ',' if vf_pre else '') + f'setpts=(PTS-STARTPTS)/{rate},fps={FPS},scale={w}:{h}:flags=lanczos'
        cmd = ['ffmpeg', '-v', 'error', '-ss', f'{ss + k0 / FPS * rate:.3f}', '-i', path, '-vf', vf,
               '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
        self.p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL); self.k = k0 - 1

    def get(self, k):
        if self.p is None or k < self.k or k > self.k + 30:
            if self.p: self.p.kill()
            self.open(k)
        _, _, _, w, h, _ = self.args
        while self.k < k:
            b = self.p.stdout.read(w * h * 3)
            if len(b) < w * h * 3: break
            self.last = np.frombuffer(b, np.uint8).reshape(h, w, 3); self.k += 1
        return self.last.astype(np.float32) / 255


def skyline_mask(frames):
    """1 = sky, 0 = city in front. Per-column skyline from lit structure connected to the city."""
    g = np.max([cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in frames], axis=0)
    g = cv2.GaussianBlur(g, (0, 0), 1.5)
    H, W = g.shape
    th = g - cv2.GaussianBlur(g, (0, 0), 12)          # point lights / lit structures vs smooth sky haze
    lit = cv2.morphologyEx((th > 0.06).astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
    ld = cv2.dilate(lit.astype(np.uint8), np.ones((max(41, H // 25), 9), np.uint8))
    n, lab = cv2.connectedComponents(ld)
    keep = np.unique(lab[int(H * 0.75):]); keep = keep[keep > 0]
    lit = lit & np.isin(lab, keep)                    # drops stars / aircraft lights, keeps the Skytree
    top = np.argmax(lit, axis=0).astype(np.float32); top[~lit.any(axis=0)] = H
    k = max(3, W // 240)
    top = np.array([top[max(0, i - k):i + k + 1].min() for i in range(W)], np.float32)
    top = top - H * 0.012                            # a little above the first lights (unlit roofs)
    ys = np.arange(H, dtype=np.float32)[:, None]
    m = np.clip((top[None, :] - ys) / (H * 0.006), 0, 1)
    return cv2.GaussianBlur(m, (0, 0), 1.2), top


def smooth_noise(h, w, cell, seed):
    rng = np.random.default_rng(seed)
    n = rng.random((h // cell + 3, w // cell + 3)).astype(np.float32)
    return cv2.resize(n, (w + 3 * cell, h + 3 * cell), interpolation=cv2.INTER_CUBIC)[:h, :w]


_sprites = {}
def drop_sprite(r):
    """water bead on a film: refraction offsets (inverted lens), specular, rim shadow, alpha."""
    if r in _sprites: return _sprites[r]
    s = 2 * r + 3
    y, x = np.mgrid[0:s, 0:s].astype(np.float32)
    u, v = (x - s / 2 + 0.5) / r, (y - s / 2 + 0.5) / r
    d2 = u * u + v * v
    a = np.clip((1 - np.sqrt(d2)) * r * 0.9, 0, 1)                  # anti-aliased disc
    h = np.sqrt(np.clip(1 - d2, 0, 1))
    dx, dy = -u * r * 1.9 * a, -v * r * 1.9 * a                       # magnified, inverted image of what is behind
    spec = np.exp(-(((u + 0.36) ** 2 + (v + 0.40) ** 2) / 0.025)) * 0.55 + \
        np.exp(-(((u - 0.2) ** 2 + (v - 0.55) ** 2) / 0.03)) * 0.18 * (v > 0) + \
        np.exp(-((np.sqrt(d2) - 0.86) / 0.09) ** 2) * 0.07           # key glint + caustic + fresnel rim
    dark = (1 - h) ** 2 * 0.55 * a                                      # dark meniscus rim
    _sprites[r] = (a, dx, dy, spec * a, dark)
    return _sprites[r]


class Finale:
    def __init__(self, fmt, OW, OH, t0, tend):
        self.fmt, self.OW, self.OH, self.t0, self.tend = fmt, OW, OH, t0, tend
        self.ZMAX = 1.12
        PW, PH = int(OW * self.ZMAX / 2) * 2, int(OH * self.ZMAX / 2) * 2
        self.PW, self.PH = PW, PH
        cx0 = int(3840 * 0.56 - 608)
        crop = '' if fmt == 'h' else 'crop=1216:2160:%d:0' % cx0
        self.plate = Stream(PLATE, PLATE_SS, PLATE_RATE, PW, PH, crop)
        fr = [decode(PLATE, PLATE_SS + s, 0.04, PW, PH, crop=None if fmt == 'h' else (cx0, 0, 1216, 2160))[0].astype(np.float32) / 255
              for s in (0.2, 2.5, 5.0, 6.8)]
        self.sky, self.top = skyline_mask(fr)
        self.horizon = float(np.median(self.top))
        self.X, self.Y = np.meshgrid(np.arange(PW, dtype=np.float32), np.arange(PH, dtype=np.float32))
        self.xn, self.yn = self.X / PW, self.Y / PH
        # film refraction field (fixed to the film)
        n1 = smooth_noise(PH, PW, 160, 3) - 0.5; n2 = smooth_noise(PH, PW, 160, 4) - 0.5
        self.fdx, self.fdy = n1 * 7.0, n2 * 7.0
        # ---- water beads
        rng = np.random.default_rng(11)
        N = 520 if fmt == 'h' else 460
        self.dx0 = rng.random(N) * PW; self.dy0 = rng.random(N) ** 1.15 * PH
        self.dr = np.clip(rng.gamma(2.0, 3.6, N) + 4, 4, 26).astype(int)
        roll = rng.random(N) < 0.28
        self.dstart = np.where(roll, rng.uniform(0.3, 2.5, N), 1e9)     # seconds after the bead appears
        self.dacc = rng.uniform(120, 420, N) * (PH / 1210)               # px/s^2
        # ---- wordmark
        logo = Image.open(LOGO_PNG).convert('RGBA')
        lw = int(PW * (0.46 if fmt == 'h' else 0.62))
        logo = np.asarray(logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS), np.float32) / 255
        lh = logo.shape[0]
        lcx, lcy = (PW * 0.40, PH * 0.29) if fmt == 'h' else (PW * 0.43, PH * 0.27)
        self.lx0, self.ly0 = int(lcx - lw / 2), int(lcy - lh / 2)
        self.logo_rgb, self.logo_a = logo[..., :3], logo[..., 3]
        cs, _ = cv2.findContours((self.logo_a > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        self.contours = [c[:, 0, :] for c in cs if len(c) > 12]
        # end card
        G = (214, 178, 84)
        jp = 52 if fmt == 'h' else 50
        self.card = text_layer([dict(text='和の心、世界を守る。', font=FONT_JP, size=jp, color=(240, 238, 232), tracking=0.14),
                                dict(rule=True, w=110, h=2, color=G),
                                dict(text='THE SPIRIT OF JAPAN, PROTECTING THE WORLD.', font=FONT_EN_SB, size=20 if fmt == 'h' else 24,
                                     color=G, tracking=0.40 if fmt == 'h' else 0.18)], OW, gap=14)
        self.url = text_layer([dict(text='takaifilms.jp', font=FONT_EN, size=24 if fmt == 'h' else 30, color=(236, 234, 228), tracking=0.22)], OW)

    # ----------------------------------------------------------------- helpers
    def edge_x(self, t, t0, t1, rtl=True):
        """position (plate px, per row) of a sweeping edge with a slight bow"""
        u = min(max((t - t0) / (t1 - t0), 0.0), 1.0)
        e = ease(u)
        bow = ((self.yn[:, :1] - 0.45) ** 2) * self.PW * 0.10
        if rtl: return (1.10 - 1.25 * e) * self.PW + bow - self.yn[:, :1] * self.PW * 0.05
        return (-0.10 + 1.25 * e) * self.PW - bow + self.yn[:, :1] * self.PW * 0.05

    def wordmark(self, t):
        """emissive wordmark layer (logo-sized RGB): gold stroke trace, then fill ignition"""
        lh, lw = self.logo_a.shape
        p = (t - T_TR0) / (T_HIT - 0.06 - T_TR0)
        if p <= 0: return None
        p = min(p, 1.0)
        stroke = np.zeros((lh, lw), np.uint8); heads = np.zeros((lh, lw), np.float32)
        pe = ease_out(p, 2)
        for c in self.contours:
            n = max(2, int(len(c) * pe))
            cv2.polylines(stroke, [c[:n].reshape(-1, 1, 2)], False, 255, 2, cv2.LINE_AA)
            if p < 1: cv2.circle(heads, tuple(int(v) for v in c[n - 1]), 3, 1.0, -1, cv2.LINE_AA)
        stroke = stroke.astype(np.float32) / 255
        gold = np.array([1.0, 0.78, 0.36], np.float32)
        L = stroke[..., None] * gold * 1.6 + cv2.GaussianBlur(heads, (0, 0), 3)[..., None] * np.array([1.0, 0.9, 0.7], np.float32) * 3.0
        if t >= T_HIT - 0.04:
            k = t - T_HIT
            hit = math.exp(-max(k, 0) * 2.4)
            fill = min(1.0, max(0.0, (k + 0.04) / 0.10))
            breathe = 0.86 + 0.04 * math.sin(k * 2.0)
            emis = self.logo_rgb * np.array([1.0, 0.95, 0.86], np.float32) * self.logo_a[..., None]
            L = L * (0.55 + 0.45 * hit) + emis * fill * (breathe + 1.4 * hit)
            return L, hit
        return L, 0.0

    # ----------------------------------------------------------------- frame
    def frame(self, t):
        k = int(round((t - self.t0) * FPS))
        P = self.plate.get(k)
        P = look(wb_normalise(P, 0.3), sat=0.8, exposure=-0.05, warmth=-0.02)
        PH, PW = self.PH, self.PW
        DX = np.zeros((PH, PW), np.float32); DY = np.zeros((PH, PW), np.float32)
        SPEC = np.zeros((PH, PW), np.float32); DARK = np.zeros((PH, PW), np.float32)
        add = np.zeros((PH, PW, 3), np.float32)
        gold = np.array([1.0, 0.76, 0.32], np.float32)
        cover = None

        # --- the sheet: coverage, refraction, settling ripple near its edge, gold edge-light
        if t >= T_SH0:
            ex = self.edge_x(t, T_SH0, T_SH1, rtl=True)
            dist = self.X - ex                                        # >0 behind the edge (covered)
            cover = np.clip(dist / 3.0 + 0.5, 0, 1)
            settle = np.exp(-np.clip(dist, 0, None) / (PW * 0.08)) * cover  # freshly laid film still lifting
            amp = 1.0 + 4.0 * settle
            DX += self.fdx * amp * cover; DY += self.fdy * amp * cover
            SPEC += settle * 0.10                                     # sheen of the lifting film
            gb = (self.xn * 0.8 + self.yn * 0.35) - (1.35 - (t - T_SH0) * 0.16)
            SPEC += np.exp(-(gb / 0.07) ** 2) * 0.055 * cover         # slow travelling gloss band
            if t < T_SH1 + 0.25:
                fade_e = 1.0 if t < T_SH1 else 1 - (t - T_SH1) / 0.25
                line = np.exp(-(dist / 1.6) ** 2) + 0.35 * np.exp(-(dist / 14) ** 2)
                add += line[..., None] * gold * 1.3 * fade_e
                DARK += np.exp(-((dist + 10) / 10) ** 2) * 0.18 * fade_e   # soft shadow just ahead of the lifting edge

        # --- squeegee pass (left to right): bright blade highlight, clears the beads behind it
        sq = None
        if T_SQ0 <= t <= T_SQ1:
            sq = self.edge_x(t, T_SQ0, T_SQ1, rtl=False)
            d2 = sq - self.X                                          # >0: already squeegeed
            SPEC += np.exp(-((d2 - 18) / 22) ** 2) * 0.22
            add += (np.exp(-(d2 / 1.5) ** 2) + 0.3 * np.exp(-(d2 / 12) ** 2))[..., None] * gold * 1.1
            DX += np.exp(-((d2 + 6) / 8) ** 2) * 6.0                  # water pushed ahead of the blade

        # --- water beads (appear behind the sheet edge, some roll off, squeegee wipes them)
        if T_SH0 <= t <= T_SQ1:
            ex_c = self.edge_x(t, T_SH0, T_SH1, rtl=True)[:, 0]
            sq_c = sq[:, 0] if sq is not None else None
            for i in range(len(self.dr)):
                x0, y0, r = self.dx0[i], self.dy0[i], int(self.dr[i])
                if ex_c[int(min(PH - 1, y0))] > x0 - 4: continue           # sheet has not reached it yet
                # time the edge passed this bead
                ue = (1.10 - x0 / PW) / 1.25
                tp = T_SH0 + (T_SH1 - T_SH0) * min(1.0, max(0.0, ue)) * 0.8 + 0.10
                age = t - tp
                if age < 0: continue
                grow = min(1.0, age / 0.35)
                y = y0
                ta = age - self.dstart[i]
                if ta > 0:
                    y = y0 + 0.5 * self.dacc[i] * ta * ta
                    # wet trail left behind a rolling bead
                    tx0, tx1 = max(0, int(x0) - max(1, r // 4)), min(PW, int(x0) + max(1, r // 4) + 1)
                    ty0, ty1 = max(0, int(y0)), min(PH, int(y) - r)
                    if ty1 > ty0 + 2 and tx1 > tx0:
                        ramp = np.linspace(0.0, 1.0, ty1 - ty0, dtype=np.float32)[:, None] ** 1.5   # older end dries first
                        DX[ty0:ty1, tx0:tx1] += 2.0 * ramp; SPEC[ty0:ty1, tx0:tx1] += 0.025 * ramp
                if y > PH + 20: continue
                if sq_c is not None and sq_c[int(min(PH - 1, max(0, y)))] > x0: continue   # wiped
                rr = max(1, int(round(r * grow)))
                a, dx, dy, sp, dk = drop_sprite(rr)
                s = a.shape[0]; xi, yi = int(x0) - s // 2, int(y) - s // 2
                xa, ya = max(0, xi), max(0, yi); xb, yb = min(PW, xi + s), min(PH, yi + s)
                if xb <= xa or yb <= ya: continue
                sl = (slice(ya, yb), slice(xa, xb)); ss_ = (slice(ya - yi, yb - yi), slice(xa - xi, xb - xi))
                DX[sl] += dx[ss_]; DY[sl] += dy[ss_]; SPEC[sl] += sp[ss_] * 1.1; DARK[sl] = np.maximum(DARK[sl], dk[ss_])

        # --- refract the plate through film + beads
        if t >= T_SH0:
            P = cv2.remap(P, self.X + DX, self.Y + DY, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            P = P * (1 - DARK[..., None]) + SPEC[..., None] * np.array([0.95, 0.97, 1.0], np.float32)
            P = P * (1 - 0.04 * cover[..., None]) + cover[..., None] * np.array([0.004, 0.006, 0.012], np.float32)
        P = P + add

        # --- the wordmark in the sky (behind the skyline), bloom and reflection on the city
        Wm = self.wordmark(t)
        hit = 0.0
        if Wm is not None:
            L, hit = Wm
            layer = np.zeros_like(P); lh, lw = self.logo_a.shape
            layer[self.ly0:self.ly0 + lh, self.lx0:self.lx0 + lw] = L
            sky = self.sky[..., None]
            small = cv2.resize(layer, (PW // 4, PH // 4), interpolation=cv2.INTER_AREA)
            glow = cv2.resize(cv2.GaussianBlur(small, (0, 0), 3) * 0.5 + cv2.GaussianBlur(small, (0, 0), 14) * 0.7,
                              (PW, PH), interpolation=cv2.INTER_LINEAR) * np.array([1.0, 0.88, 0.66], np.float32)
            P = P + layer * sky + glow * (0.25 + 0.75 * sky)
            # reflection: mirrored wordmark glow picked up by the lit city below the horizon
            hz = int(self.horizon)
            src = cv2.resize(cv2.GaussianBlur(small, (0, 0), 6), (PW, PH), interpolation=cv2.INTER_LINEAR)
            refl = np.zeros_like(P)
            span = min(hz, PH - hz)
            refl[hz:hz + span] = src[hz - span:hz][::-1]
            lum = np.clip(cv2.cvtColor(P, cv2.COLOR_RGB2GRAY), 0, 1)[..., None]
            P = P + refl * (1 - sky) * (0.25 + 0.9 * lum) * 0.55 * np.array([1.0, 0.82, 0.55], np.float32)

        # --- synthetic push in plate space (everything above stays locked to the city)
        u = (t - self.t0) / (self.tend - self.t0)
        z = 1.05 + 0.07 * ease(u)
        sc = z / self.ZMAX
        vw, vh = self.OW / sc, self.OH / sc
        cx, cy = PW * 0.5, PH * (0.5 if self.fmt == 'h' else 0.48)
        M = np.array([[sc, 0, -(cx - vw / 2) * sc], [0, sc, -(cy - vh / 2) * sc]], np.float32)
        img = cv2.warpAffine(P, M, (self.OW, self.OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        if hit > 0: img = img + hit * 0.08 * np.array([1.0, 0.9, 0.7], np.float32)

        # --- end card: tagline + url under the wordmark
        c = ease((t - T_CARD) / 1.0)
        if c > 0:
            H, Wd = self.OH, self.OW
            yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
            g0 = 0.55 if self.fmt == 'h' else 0.62
            dark = np.clip((yy - g0) / 0.30, 0, 1) * 0.80 * c
            img = img * (1 - dark) + NAVY * 0.35 * dark
            cy1 = H * 0.80
            img = composite_text(img, self.card, Wd / 2, cy1, alpha=c, reveal=ease_out(c, 2), dy=(1 - ease_out(c)) * 8, shadow=0.45)
            c3 = ease((t - T_CARD - 0.9) / 0.8)
            img = composite_text(img, self.url, Wd / 2, cy1 + (98 if self.fmt == 'h' else 120), alpha=c3, shadow=0.4)
        fb = ease((self.tend - t) / 0.7)
        return img * fb
