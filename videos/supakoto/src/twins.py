"""SupaKoto "Twins" («اتنين زي بعض»): one car, split down the middle, through one Egyptian summer.

Left: ordinary film that yellows, bubbles and lifts. Right: TAKAI, fitted by SupaKoto, still clear.
Music: Pixabay 323181 from 16.5 s, so its own ending lands under the end card.
"""
import math
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
END, E0 = 37.0, 32.0


def age_at(t):
    return smooth((t - 6.0) / 21.0) ** 1.15


rng = np.random.default_rng(11)
NB = 90
BUB = np.stack([rng.uniform(40, 920, NB), rng.uniform(120, 960, NB), rng.uniform(3, 12, NB),
                rng.uniform(0.25, 1.0, NB)], 1)
_bl = cv2.GaussianBlur(rng.normal(0, 1, (H // 8, 960 // 8)).astype(np.float32), (0, 0), 3)
BLOTCH = cv2.resize((_bl - _bl.min()) / (np.ptp(_bl) + 1e-6), (960, H))
_jag = np.cumsum(rng.normal(0, 1.0, 2000)).astype(np.float32)
YEL = np.array([1.0, 0.80, 0.38], np.float32)


def aged(x, a):
    """x: float frame strip (left half); a: 0..1"""
    w = x.shape[1]
    if a <= 0.002:
        return x
    lum = x.mean(2, keepdims=True)
    x = x * (1 - 0.42 * a) + lum * YEL * 0.42 * a + YEL * 0.07 * a          # yellowing + lifted blacks
    x = (x - 0.5) * (1 - 0.18 * a) + 0.5                                      # contrast lost
    x = x * (1 - 0.16 * a * BLOTCH[:, :w, None])                              # uneven, blotchy
    # bubbles trapped under the film
    hi = np.zeros(x.shape[:2], np.float32)
    lo = np.zeros(x.shape[:2], np.float32)
    for bx, by, r, th in BUB:
        k = smooth((a - th * 0.8) / 0.15)
        if k <= 0 or bx > w - 4:
            continue
        rr = r * (0.5 + 0.5 * k)
        cv2.circle(lo, (int(bx + rr * 0.25), int(by + rr * 0.3)), int(rr), 0.35 * k, -1, cv2.LINE_AA)
        cv2.circle(hi, (int(bx), int(by)), int(rr), 0.45 * k, 1, cv2.LINE_AA)
        cv2.circle(hi, (int(bx - rr * 0.35), int(by - rr * 0.35)), max(1, int(rr * 0.25)), 0.8 * k, -1, cv2.LINE_AA)
    lo = cv2.GaussianBlur(lo, (0, 0), 1.2)
    x = x * (1 - lo[..., None]) + hi[..., None] * np.array([1.0, 0.97, 0.85])
    # the film lifting from the bottom-left corner
    p = smooth((a - 0.55) / 0.45)
    if p > 0:
        s = 330 * p
        yb = H - BAR - 10
        ys = np.arange(int(max(BAR, yb - s * 1.4)), yb)
        xs_edge = (s - (yb - ys) / 1.4) + _jag[(ys % 2000)] * 2.2 * p
        m = np.zeros(x.shape[:2], np.float32)
        for y, xe in zip(ys, xs_edge):
            if xe > 0:
                m[y, :int(min(w, xe))] = 1
        m = cv2.GaussianBlur(m, (0, 0), 1.0)
        edge = cv2.GaussianBlur(np.abs(cv2.Sobel(m, cv2.CV_32F, 1, 0, ksize=3)), (0, 0), 1.5)
        shadow = cv2.GaussianBlur(np.roll(m, 14, axis=1), (0, 0), 10) * (1 - m)
        lifted = np.clip(x * 0.55 + 0.42, 0, 1) * np.array([1.0, 0.93, 0.72])
        x = x * (1 - 0.5 * shadow[..., None])
        x = x * (1 - m[..., None]) + lifted * m[..., None]
        x = x + edge[..., None] * 0.9
    return x


def split(f, t, s=960.0):
    """compose the twin halves of frame f with the divider at s"""
    s = int(round(s))
    off = s // 2
    out = np.empty_like(f)
    if s > 0:
        out[:, :s] = aged(f[:, 480:480 + s].copy(), age_at(t))
    if s < W:
        r = f[:, s - off:W - off].copy()
        # a slow clean light sweep across the protected side
        ph = ((t + 1.0) % 4.0) / 4.0
        cols = np.arange(r.shape[1], dtype=np.float32)[None, :] + np.arange(H, dtype=np.float32)[:, None] * 0.35
        sw = np.exp(-((cols - (ph * (r.shape[1] + 900) - 450)) / 90) ** 2) * 0.07 * smooth((t - 12) / 4)
        out[:, s:] = r + sw[..., None]
    if 0 < s < W:
        g = np.zeros((H, 40), np.float32)
        g[:, 20] = 1
        g = cv2.GaussianBlur(g, (0, 0), 6) * 6
        x0 = max(0, s - 20); x1 = min(W, s + 20)
        out[:, x0:x1] += (g[:, 20 - (s - x0):20 + (x1 - s)] * 0.35)[..., None] * RED
        out[:, max(0, s - 1):s + 1] = RED * 1.15
    return out


def fx(f, t, u):
    return split(f, t)


def fx_merge(f, t, u):
    return split(f, t, 960 * (1 - smooth((t - 28.6) / 1.4)))


SHOTS = [
    (0.0, 4.2, C + 'px181536.mp4', 0.8, 0.9, (1.00, 1.05), 0.5, 0.52, NIGHT, fx),
    (4.2, 8.2, C + 'mk53.mp4', 1.0, 0.9, (1.02, 1.08), 0.5, 0.5, NEUTRAL, fx),
    (8.2, 12.0, C + 'mk63.mp4', 0.6, 0.9, (1.02, 1.08), 0.5, 0.5, NEUTRAL, fx),
    (12.0, 15.6, '/home/user/supakoto/dl/mk31793.mp4', 1.0, 1.0, (1.02, 1.07), 0.5, 0.5, HOT, fx),
    (15.6, 19.4, '/home/user/supakoto/dl/px2030.mp4', 0.5, 0.9, (1.02, 1.08), 0.42, 0.5, NEUTRAL, fx),
    (19.4, 23.2, C + 'mk74.mp4', 0.5, 0.9, (1.02, 1.08), 0.5, 0.5, NEUTRAL, fx),
    (23.2, 27.4, C + 'mk49.mp4', 5.3, 0.9, (1.14, 1.20), 0.60, 0.62, NEUTRAL, fx),
    (27.4, 31.4, C + 'px181537.mp4', 2.0, 1.0, (1.00, 1.06), 0.5, 0.52, NIGHT, fx_merge),
]

CAPS = [
    (0.5, 3.95, 'اتنين اشتروا نفس العربية... في نفس اليوم.', 'Two people bought the same car, on the same day.'),
    (4.5, 7.95, 'واحد قال: كل الأفلام زي بعض.', 'One said: "Film is film."'),
    (8.5, 11.75, 'والتاني سأل: أصلي؟', 'The other asked: "Is it original?"'),
    (12.3, 15.35, 'وبعدين جه الصيف.', 'Then came summer.'),
    (15.9, 19.15, 'الشمس ما بتفرّقش بين حد...', "The sun doesn't pick sides..."),
    (19.7, 22.95, 'بس الفيلم بيفرّق.', '...but the film does.'),
    (23.5, 27.15, 'بعد سنة... نفس العربية. مش نفس الحكاية.', 'A year later. Same car. Not the same story.'),
    (27.8, 31.2, 'مش كل شفاف... أصلي.', 'Not everything clear is original.'),
]

MONTHS = [(12.0, 15.6, 'يونيو', 'JUNE'), (15.6, 19.4, 'يوليو', 'JULY'), (19.4, 23.2, 'أغسطس', 'AUGUST'),
          (23.2, 27.4, 'بعد سنة', 'ONE YEAR ON')]


def bars(x, t):
    if t < E0 - 1.0:
        k = smooth((t - 0.8) / 0.8) * (1 - smooth((t - 28.4) / 0.8))
        x = tag(x, 'ORDINARY FILM', 480, 36, INK * 0.62, alpha=k, size=20)
        x = tag(x, 'TAKAI  ·  FITTED BY SUPA KOTO', 1440, 36, INK * 0.9, alpha=k, size=20)
        for m0, m1, ar, en in MONTHS:
            a = smooth((t - m0) / 0.4) * smooth((m1 - t) / 0.3)
            if a > 0:
                x = put(x, text_alpha(ar, AR, 40, rtl=True), INK, right=W / 2 - 16 + 40, cy=H - 36, alpha=a, shadow=0)
                x = tag(x, en, W / 2 + 22 + len(en) * 11, H - 33, RED * 1.3, alpha=a, size=19, track=0.35)
    return x


sk.XF = 0.20
configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, BARS=bars,
          CTA_AR='اختار الأصلي.', CTA_EN='Choose original.   ·   Save your future.')

if __name__ == '__main__':
    main()
