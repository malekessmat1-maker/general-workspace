"""Render the TAKAI launch film (picture only). Usage: python3 render.py h|v out.mp4 [t_from t_to]
h = 16:9 1920x1080, v = 9:16 1080x1920. All finishing (grade, bloom, grain, light, type, protective-film finale) is procedural."""
import sys, os, math, subprocess
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from common import *
import timeline as TL
import finale as FIN

FMT = sys.argv[1]; OUT = sys.argv[2]
T_FROM = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
T_TO = float(sys.argv[4]) if len(sys.argv) > 4 else TL.END
OW, OH = (1920, 1080) if FMT == 'h' else (1080, 1920)
WIN = (1080, 1350)      # 9:16 window for landscape sources
NF = int(round(TL.END * FPS))

shots = TL.SHOTS
for i, s in enumerate(shots):
    s['t1'] = shots[i + 1]['t'] if i + 1 < len(shots) else TL.END


def spec(s):
    """Resolve per-format parameters."""
    if FMT == 'h':
        return dict(src=s['src'], ss=s.get('ss', 0), sp=s.get('sp', 1.0), z=s.get('z', (1, 1)), c=s.get('c', (.5, .5, .5, .5)),
                    mode='full', g=s.get('g', {}))
    v = s.get('v', {})
    return dict(src=v.get('src', s['src']), ss=v.get('ss', s.get('ss', 0)), sp=v.get('sp', s.get('sp', 1.0)),
                z=v.get('z', s.get('z', (1, 1))), c=v.get('c', s.get('c')), mode=v.get('mode', 'win'), g=s.get('g', {}))


def speed_at(sp, u):
    if isinstance(sp, (int, float)): return float(sp)
    for (u0, s0), (u1, s1) in zip(sp[:-1], sp[1:]):
        if u0 <= u <= u1: return s0 + (s1 - s0) * ease((u - u0) / max(u1 - u0, 1e-6))
    return sp[-1][1]


def src_offsets(sp, dur, n):
    """cumulative source-time offset for each output frame of a shot"""
    offs = []; acc = 0.0; dt = 1.0 / FPS
    for k in range(n):
        offs.append(acc)
        acc += speed_at(sp, (k + 0.5) / max(n, 1)) * dt
    return offs, acc


class ShotSource:
    def __init__(self, s, extra=0.0):
        p = spec(s); self.p = p
        self.dur = s['t1'] - s['t'] + extra
        self.n = int(math.ceil(self.dur * FPS)) + 2
        self.offs, total = src_offsets(p['sp'], self.dur, self.n)
        tw, th = (OW, OH) if p['mode'] == 'full' else WIN
        self.tw, self.th = tw, th
        zmax = max(p['z'])
        self.zmax = zmax
        path = p['src']
        if path.endswith(('.webp', '.png', '.jpg')):
            im = Image.open(path).convert('RGB'); sw, sh = im.size
            S = max(tw / sw, th / sh) * zmax
            dw, dh = int(sw * S + 0.5), int(sh * S + 0.5)
            self.frames = [np.asarray(im.resize((dw, dh), Image.LANCZOS))]; self.sfps = 1.0; self.still = True
        else:
            sw, sh, sfps, sdur = probe(path)
            S = max(tw / sw, th / sh) * zmax
            dw, dh = int(sw * S / 2 + 0.5) * 2, int(sh * S / 2 + 0.5) * 2
            ss = p['ss']; need = total + 0.15
            if ss + need > sdur: ss = max(0, sdur - need - 0.05)
            self.frames = decode(path, ss, need, dw, dh); self.sfps = sfps; self.still = False
            if not self.frames: raise RuntimeError(f'no frames {path}')
        self.dw, self.dh = dw, dh

    def frame(self, k):
        p = self.p; n = self.n
        u = k / max(n - 3, 1)
        if self.still: img = self.frames[0].astype(np.float32) / 255
        else:
            fi = self.offs[min(k, n - 1)] * self.sfps
            i0 = int(fi); a = fi - i0
            i0 = min(i0, len(self.frames) - 1); i1 = min(i0 + 1, len(self.frames) - 1)
            img = self.frames[i0].astype(np.float32) / 255
            if a > 0.05 and i1 != i0: img = img * (1 - a) + self.frames[i1].astype(np.float32) / 255 * a
        e = ease(u)
        z = p['z'][0] + (p['z'][1] - p['z'][0]) * e
        c = p['c']; cx = (c[0] + (c[2] - c[0]) * e) * self.dw; cy = (c[1] + (c[3] - c[1]) * e) * self.dh
        sc = z / self.zmax
        vw, vh = self.tw / sc, self.th / sc
        cx = min(max(cx, vw / 2), self.dw - vw / 2); cy = min(max(cy, vh / 2), self.dh - vh / 2)
        M = np.array([[sc, 0, -(cx - vw / 2) * sc], [0, sc, -(cy - vh / 2) * sc]], np.float32)
        out = cv2.warpAffine(img, M, (self.tw, self.th), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        g = p['g']
        out = wb_normalise(out, g.get('wb', 0.45))
        out = look(out, sat=g.get('sat', 0.85), exposure=g.get('exp', 0.0), warmth=g.get('warm', 0.0))
        return out


def place(canvas_img, mode):
    if mode == 'full': return canvas_img
    c = np.zeros((OH, OW, 3), np.float32)
    y0 = (OH - WIN[1]) // 2
    c[y0:y0 + WIN[1]] = canvas_img
    # hairline gold frame edges for the window
    c[y0:y0 + 2, 60:OW - 60] = GOLD * 0.55; c[y0 + WIN[1] - 2:y0 + WIN[1], 60:OW - 60] = GOLD * 0.55
    return c


# ------------------------------------------------------------------ supers
GOLD255 = (214, 178, 84); WHITE = (238, 236, 230)
_layers = {}
def super_layer(S):
    key = (S['jp'], S['style'])
    if key in _layers: return _layers[key]
    h = FMT == 'h'; w = OW
    st = S['style']
    if st == 'title':
        L = [dict(text=S['jp'], font=FONT_JP, size=66 if h else 58, color=WHITE, tracking=0.12 if h else 0.06),
             dict(rule=True, w=90, h=2, color=GOLD255, alpha=0.9),
             dict(text=S['en'], font=FONT_EN, size=22 if h else 22, color=GOLD255, tracking=0.42 if h else 0.22)]
    elif st == 'word':
        L = [dict(text=S['jp'], font=FONT_JP_B, size=96 if h else 120, color=WHITE, tracking=0.08),
             dict(text=S['en'], font=FONT_EN_SB, size=22 if h else 28, color=GOLD255, tracking=0.55)]
    else:  # claim
        L = [dict(text=S['jp'], font=FONT_JP_B, size=84 if h else 70, color=WHITE, tracking=0.10 if h else 0.05),
             dict(rule=True, w=140, h=2, color=GOLD255),
             dict(text=S['en'], font=FONT_EN_SB, size=26 if h else 24, color=GOLD255, tracking=0.38 if h else 0.24)]
    _layers[key] = text_layer(L, w, gap=12)
    return _layers[key]


def draw_supers(img, t):
    for S in TL.SUPERS:
        if not (S['t0'] - 0.05 <= t <= S['t1'] + 0.05): continue
        L = super_layer(S)
        u_in = (t - S['t0']) / 0.35; u_out = (S['t1'] - t) / 0.22
        a = ease(min(u_in, u_out, 1.0))
        st = S['style']
        if st in ('claim', 'title'):           # soft dark grad behind lower supers for legibility
            if 'grad' not in _layers:
                yy = np.linspace(0, 1, OH, dtype=np.float32)[:, None, None]
                g0 = 0.55 if FMT == 'h' else 0.70
                _layers['grad'] = np.clip((yy - g0) / (1 - g0), 0, 1) ** 1.2
            img = img * (1 - 0.55 * a * _layers['grad'])
        if FMT == 'h':
            cy = {'title': OH * 0.80, 'word': OH * 0.5, 'claim': OH * 0.78}[st]
        else:
            cy = {'title': OH * 0.865, 'word': OH * 0.5, 'claim': OH * 0.86}[st]
        if st == 'word':
            sc_blur = (1 - ease_out(u_in)) * 6
            img = composite_text(img, L, OW / 2, cy, alpha=a, blur=sc_blur, dy=(1 - ease_out(min(u_in, 1))) * 14, shadow=0.7)
        else:
            img = composite_text(img, L, OW / 2, cy, alpha=a, reveal=ease_out(min(u_in * 0.8, 1), 2),
                                 dy=(1 - ease_out(min(u_in, 1))) * 10, shadow=0.6)
    return img


# ------------------------------------------------------------------ main loop
STATE = dict(cache={}, fin=None)

def frame_at(fi):
    t = fi / FPS
    cache = STATE['cache']
    idx = max(i for i, s in enumerate(shots) if s['t'] <= t + 1e-6)
    s = shots[idx]
    for k in list(cache):
        if k < idx - 1 or k > idx: del cache[k]
    if s.get('finale'):
        if STATE['fin'] is None: STATE['fin'] = FIN.Finale(FMT, OW, OH, s['t'], TL.END)
        img = STATE['fin'].frame(t)
        if t - s['t'] < 0.6:                       # dissolve from previous shot
            prev = shots[idx - 1]
            if idx - 1 not in cache: cache[idx - 1] = ShotSource(prev, extra=0.7)
            k = int(round((t - prev['t']) * FPS))
            pimg = place(cache[idx - 1].frame(k), spec(prev)['mode'])
            a = ease((t - s['t']) / 0.6)
            img = pimg * (1 - a) + img * a
    else:
        if idx not in cache:
            print(f'shot {idx} @ {s["t"]:.2f}', flush=True)
            cache[idx] = ShotSource(s, extra=0.75 if idx + 1 < len(shots) and shots[idx + 1].get('finale') else 0.0)
        k = int(round((t - s['t']) * FPS))
        img = place(cache[idx].frame(k), spec(s)['mode'])
        tin = t - s['t']; tout = s['t1'] - t
        tr = s.get('tr', 'cut')
        if tr == 'black' and tin < 0.4: img *= ease(tin / 0.4)
        if tr == 'whip' and tin < 3 / FPS: img = motion_blur_h(img, 90 * (1 - tin * FPS / 3) + 4)
        nxt = shots[idx + 1] if idx + 1 < len(shots) else None
        if nxt is not None and nxt.get('tr') == 'whip' and tout < 2.5 / FPS: img = motion_blur_h(img, 70 * (1 - tout * FPS / 2.5) + 4)
        if s.get('fadeout') and tout < s['fadeout']: img *= 0.15 + 0.85 * ease(tout / s['fadeout'])
        if tr == 'flash' and tin < 6 / FPS:
            fl = math.exp(-tin * FPS / 1.6)
            img = img + fl * 0.9 * np.array([1.0, 0.93, 0.8], np.float32)
        if tr == 'flash' and tin < 0.5:
            leak = light_leak(OH, OW, t, seed=idx)
            img = screen(img, leak * 0.55 * (1 - tin / 0.5))
    img = bloom(img, thresh=0.75, amount=0.28)
    img = vignette(img, 0.30)
    img = draw_supers(img, t)
    img = grain(img, fi, 0.026)
    return to_u8(img)


def main():
    if os.environ.get('STILLS'):
        for tt in os.environ['STILLS'].split(','):
            fi = int(round(float(tt) * FPS))
            STATE['cache'].clear()
            Image.fromarray(frame_at(fi)).save(f'{OUT}_{FMT}_{float(tt):05.2f}.jpg', quality=88)
        return
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS),
                            '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p',
                            '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    f_from, f_to = int(round(T_FROM * FPS)), int(round(T_TO * FPS))
    for fi in range(f_from, f_to):
        enc.stdin.write(frame_at(fi).tobytes())
        if fi % 60 == 0: print(f'{fi / FPS:6.2f}s', flush=True)
    enc.stdin.close(); enc.wait()


if __name__ == '__main__':
    main()
