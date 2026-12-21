"""SupaKoto «2031»: a man sells his car five years on; the buyer can't believe the paint.
Rewind to 2026, the day she went to SupaKoto instead of home; fast-forward back to the handover.
Music: Pixabay 504955 (solo piano, phrases every ~4.7 s).
"""
import math
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
P = '/home/user/takai-pov/dl/'
D = '/home/user/supakoto/dl/'
R = '/home/user/supakoto/rev/'
END, E0 = 38.0, 33.0
RW0, RW1 = 13.2, 16.6        # rewind
FF0, FF1 = 24.4, 27.4        # fast-forward
PAST = dict(exp=-0.06, sat=0.80, wb=(1.05, 1.0, 0.93), contrast=1.08)
NOW = dict(exp=-0.12, sat=0.70, wb=(0.98, 1.0, 1.02), contrast=1.10)

_rng = np.random.default_rng(5)


def tape(f, t, u, back=True):
    """VHS search look: chroma split, tracking band, scanlines, jitter"""
    x = f.mean(2, keepdims=True) * 0.35 + f * 0.65
    x[..., 0] = np.roll(x[..., 0], 7, axis=1)
    x[..., 2] = np.roll(x[..., 2], -7, axis=1)
    x = np.roll(x, int(_rng.integers(-3, 4)), axis=0)
    band_y = int(((t * 1.7) % 1.0) * H)
    for yb, hgt, amp in ((band_y, 46, 0.35), ((band_y + 530) % H, 18, 0.22)):
        y0, y1 = max(0, yb - hgt // 2), min(H, yb + hgt // 2)
        if y1 > y0:
            nz = _rng.uniform(0, 1, (y1 - y0, W // 4)).astype(np.float32)
            nz = cv2.resize(nz, (W, y1 - y0), interpolation=cv2.INTER_NEAREST)
            x[y0:y1] = x[y0:y1] * (1 - amp) + nz[..., None] * amp
            x[y0:y1] = np.roll(x[y0:y1], 24, axis=1)
    x[::3] *= 0.86
    return x


def rew(f, t, u):
    return tape(f, t, u, True)


def ffw(f, t, u):
    return tape(f, t, u, False)


SHOTS = [
    (0.0, 4.8, D + 'mk34138.mp4', 0.3, 0.75, (1.04, 1.10), 0.5, 0.5, NOW),
    (4.8, 9.0, C + 'cv_8893.mp4', 1.0, 0.8, (1.04, 1.10), 0.5, 0.5, NOW),
    (9.0, 13.2, C + 'mk53.mp4', 4.0, 0.8, (1.02, 1.08), 0.5, 0.5, NOW),
    (RW0, 14.05, R + 'r_road.mp4', 0.0, 2.5, (1.0, 1.0), 0.5, 0.5, PAST, rew),
    (14.05, 14.9, R + 'r_night.mp4', 0.0, 2.5, (1.0, 1.0), 0.5, 0.5, PAST, rew),
    (14.9, 15.75, R + 'r_rain.mp4', 0.0, 2.5, (1.0, 1.0), 0.5, 0.5, PAST, rew),
    (15.75, RW1, R + 'r_keys.mp4', 1.5, 2.0, (1.0, 1.0), 0.5, 0.5, PAST, rew),
    (RW1, 20.6, P + 'mk47588.mp4', 1.2, 0.8, (1.04, 1.10), 0.5, 0.5, PAST),
    (20.6, FF0, P + 'mk47834.mp4', 0.3, 0.8, (1.04, 1.10), 0.5, 0.45, PAST),
    (FF0, 25.15, P + 'mk27717.mp4', 7.0, 3.0, (1.0, 1.0), 0.5, 0.5, PAST, ffw),
    (25.15, 25.9, C + 'px144780.mp4', 3.0, 3.0, (1.0, 1.0), 0.5, 0.5, PAST, ffw),
    (25.9, 26.65, P + 'mk52454.mp4', 6.0, 3.0, (1.0, 1.0), 0.5, 0.5, PAST, ffw),
    (26.65, FF1, C + 'mk44651.mp4', 2.0, 3.0, (1.0, 1.0), 0.5, 0.5, PAST, ffw),
    (FF1, 32.4, D + 'mk34138.mp4', 4.6, 0.8, (1.06, 1.12), 0.5, 0.5, NOW),
]

CAPS = [
    (0.5, 4.55, 'بعد خمس سنين... قررت أبيعها.', 'Five years on... I decided to sell her.'),
    (5.1, 8.75, 'المشتري حط إيده عليها... وسكت.', 'The buyer put his hand on her... and went quiet.'),
    (9.3, 12.95, 'وبصّلي: دي فعلًا خمس سنين؟', 'Then he looked at me: "Five years? Really?"'),
    (16.9, 20.35, 'يوم ما استلمتها... ما روّحتش البيت.', "The day I got her, I didn't drive home."),
    (20.9, 24.15, 'روّحت بيها سوبا كوتو.', 'I drove her straight to SupaKoto.'),
    (24.6, 27.2, 'شمس... مطر... طرق.', 'Sun. Rain. Road.'),
    (27.7, 29.85, 'اتدهنت قبل كده؟', '"Has she ever been resprayed?"'),
    (30.0, 32.3, 'لا... دي محمية من أول يوم.', '"No. She\'s been protected since day one."'),
]


def year_at(t):
    if t < RW0 + 0.2:
        return 2031.0
    if t < FF0:
        return 2031.0 - 5.0 * smooth((t - (RW0 + 0.2)) / (RW1 - RW0 - 0.4))
    return 2026.0 + 5.0 * smooth((t - (FF0 + 0.1)) / (FF1 - FF0 - 0.3))


def icon(x, t, back, alpha):
    cx, cy, s = W - 190, BAR + 70, 18
    col = tuple(float(v) * alpha for v in INK)
    for k in range(2):
        o = (k * s * 1.1) * (-1 if back else 1)
        if back:
            pts = np.array([[cx + o + s, cy - s], [cx + o + s, cy + s], [cx + o - s * 0.2, cy]], np.int32)
        else:
            pts = np.array([[cx + o - s, cy - s], [cx + o - s, cy + s], [cx + o + s * 0.2, cy]], np.int32)
        cv2.fillPoly(x, [pts], col, cv2.LINE_AA)
    return tag(x, 'REWIND' if back else 'FORWARD', cx - 120, cy + 2, INK, alpha=alpha, size=18)


def over(x, t):
    if t > E0 - 1.0:
        return x
    a = smooth((t - 0.3) / 0.8) * (1 - smooth((t - (E0 - 1.4)) / 0.5))
    y = year_at(t)
    moving = (RW0 < t < RW1) or (FF0 < t < FF1)
    col = RED * 1.3 if moving else INK
    x = rolling_number(x, y, 250, BAR + 80, 92, font=INTER, color=col, alpha=a)
    x = L.rule(x, 250, BAR + 136, 70, 0.8 * a, color=RED)
    if RW0 < t < RW1:
        x = icon(x, t, True, smooth((t - RW0) / 0.2) * smooth((RW1 - t) / 0.2) * (0.6 + 0.4 * (int(t * 4) % 2)))
    if FF0 < t < FF1:
        x = icon(x, t, False, smooth((t - FF0) / 0.2) * smooth((FF1 - t) / 0.2) * (0.6 + 0.4 * (int(t * 4) % 2)))
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=over,
          CTA_AR='احمي بكرة من النهارده.', CTA_EN='Protect tomorrow, today.   ·   Save your future.')

if __name__ == '__main__':
    main()
