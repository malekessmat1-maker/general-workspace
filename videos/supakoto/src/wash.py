"""SupaKoto «لفّة الغسيل» / The Car Wash: winter means washing her again and again.
Brushes leave swirl marks; on TAKAI's self-healing layer (15 μm, site spec) they close up.
Music: Pixabay 632764 (instrumental uplifting, atlasaudio).
"""
import math
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
D = '/home/user/supakoto/dlw/'
P = '/home/user/takai-pov/dl/'
END, E0 = 34.0, 29.0
WET = dict(exp=-0.12, sat=0.72, wb=(0.96, 1.0, 1.05), contrast=1.10)

_r = np.random.default_rng(7)
# swirl marks: fine concentric arcs around a few centres, like brush/holograms in sunlight
SW = []
for _ in range(5):
    cx, cy = _r.uniform(380, 1540), _r.uniform(260, 780)
    for _ in range(40):
        r = _r.uniform(20, 260)
        a0 = _r.uniform(0, 360)
        SW.append(((int(cx), int(cy)), int(r), a0, a0 + _r.uniform(15, 60)))


def swirl_mask():
    m = np.zeros((H, W), np.float32)
    for c, r, a0, a1 in SW:
        cv2.ellipse(m, c, (r, r), 0, a0, a1, 1.0, 1, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), 0.6)


_M = {}
def swirls(f, t, u, amt):
    if amt <= 0.003:
        return f
    if 'm' not in _M:
        _M['m'] = swirl_mask()
    m = _M['m'][..., None]
    return f * (1 - 0.15 * m * amt) + m * 0.38 * amt


def appear(f, t, u):
    return swirls(f, t, u, smooth((u - 0.15) / 0.5))


def heal(f, t, u):
    return swirls(f, t, u, 1 - smooth((u - 0.2) / 0.6))


SHOTS = [
    (0.0, 3.4, D + 'mk49198.mp4', 4.0, 1.0, (1.02, 1.08), 0.5, 0.5, WET),
    (3.4, 6.8, D + 'mk15178.mp4', 3.0, 1.0, (1.03, 1.08), 0.5, 0.5, WET),
    (6.8, 10.6, D + 'mk12726.mp4', 2.0, 1.0, (1.02, 1.08), 0.5, 0.5, dict(exp=-0.75, sat=0.6, wb=(0.95, 1.0, 1.06), contrast=1.15)),
    (10.6, 14.0, D + 'mk47587.mp4', 1.5, 1.0, (1.03, 1.08), 0.5, 0.5, WET),
    (14.0, 17.6, C + 'mk63.mp4', 4.0, 0.8, (1.03, 1.08), 0.5, 0.5, NEUTRAL, appear),
    (17.6, 21.6, C + 'mk53.mp4', 1.0, 0.8, (1.03, 1.08), 0.5, 0.5, NEUTRAL, heal),
    (21.6, 25.0, P + 'mk47833.mp4', 0.5, 0.9, (1.04, 1.10), 0.5, 0.45, NEUTRAL),
    (25.0, 28.6, C + 'px181537.mp4', 2.0, 1.0, (1.00, 1.06), 0.5, 0.5, NEUTRAL),
]

CAPS = [
    (0.4, 3.2, 'في الشتا... العربية بتتغسل كتير.', 'In winter, she gets washed a lot.'),
    (3.7, 6.6, 'مطر... تراب... طين... وغسيل.', 'Rain. Dust. Mud. And another wash.'),
    (7.1, 10.4, 'غسلة ورا غسلة...', 'Wash after wash...'),
    (10.9, 13.8, 'والفرش والإسفنج دي...', 'And all those brushes and sponges...'),
    (14.3, 17.4, 'بتسيب أثر. دواير ناعمة في اللمعة.', 'leave a mark. Fine swirls in the shine.'),
    (17.9, 21.4, 'إلا لو الطبقة بتلم نفسها.', 'Unless the layer heals itself.'),
    (21.9, 24.8, 'طبقة ذاتية الالتئام من تاكاي.', "TAKAI's self-healing layer."),
    (25.3, 28.4, 'اغسلها براحتك... هتفضل زي الأول.', "Wash her all you want. She'll stay like day one."),
]

W0, W1 = 6.9, 10.4


def over(x, t):
    if W0 - 0.1 <= t <= W1 + 0.3:
        a = smooth((t - W0) / 0.3) * (1 - smooth((t - W1) / 0.3))
        n = 1 + int(23 * ease_out((t - W0) / (W1 - W0 - 0.4)))
        x = rolling_number(x, float(n), W / 2, H * 0.40, 200, font=INTER_T, color=INK, alpha=a)
        x = tag(x, 'WASHES THIS WINTER', W / 2, H * 0.40 + 135, INK * 0.85, alpha=a, size=22)
    if 17.9 <= t <= 21.4:
        a = smooth((t - 18.2) / 0.4) * (1 - smooth((t - 21.0) / 0.3))
        x = tag(x, 'TAKAI  ·  SELF-HEALING LAYER  15 μm', W / 2, BAR + 60, INK, alpha=a, size=24, track=0.35)
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=over,
          CTA_AR='اغسلها... ومتقلقش.', CTA_EN="Wash her. Don't worry.   ·   Save your future.")

if __name__ == '__main__':
    main()
