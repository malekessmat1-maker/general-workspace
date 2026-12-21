"""SupaKoto «طريق الشتا» / Winter Road: winter is road-trip season (Sokhna, Sinai, Hatta).
The road throws gravel and sand at her; fine scratches fade on TAKAI's self-healing layer (15 μm, site spec).
Music: Pixabay 650922 (adventure cinematic inspiring, nastelbom).
"""
import math
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
D = '/home/user/supakoto/dlw/'
Q = '/home/user/takai-poem/dl/'
END, E0 = 35.0, 30.0
DAY = dict(exp=-0.08, sat=0.80, wb=(1.03, 1.0, 0.95), contrast=1.10)
DUSK = dict(exp=-0.10, sat=0.82, wb=(1.06, 1.0, 0.92), contrast=1.12)
NITE = dict(exp=-0.05, sat=0.80, wb=(1.00, 1.0, 1.02), contrast=1.12)

_r = np.random.default_rng(4)
HITS = [(_r.uniform(0.1, 0.95), _r.uniform(300, 1620), _r.uniform(200, 860)) for _ in range(14)]


def impacts(f, t, u):
    """stones striking the lens/paint: a flash and a ring for each hit"""
    x = f
    for tu, px, py in HITS:
        k = (u - tu) / 0.06
        if 0 <= k <= 1.0:
            a = (1 - k) ** 2
            cv2.circle(x, (int(px), int(py)), int(6 + 60 * k), (a * 0.9,) * 3, 2, cv2.LINE_AA)
            cv2.circle(x, (int(px), int(py)), 5, (a,) * 3, -1, cv2.LINE_AA)
    return x


SCR = []
for _ in range(16):
    x0, y0 = _r.uniform(250, 1650), _r.uniform(220, 820)
    ang, ln, cur = _r.uniform(-0.6, 0.6), _r.uniform(120, 420), _r.uniform(-0.002, 0.002)
    pts = [(x0 + s * math.cos(ang), y0 + s * math.sin(ang) + cur * s * s) for s in np.linspace(0, ln, 24)]
    SCR.append(np.array(pts, np.int32))


def heal(f, t, u):
    """fine scratches arrive, then close up"""
    amt = smooth((u - 0.05) / 0.15) * (1 - smooth((u - 0.45) / 0.45))
    if amt <= 0.003:
        return f
    m = np.zeros((H, W), np.float32)
    for p in SCR:
        cv2.polylines(m, [p], False, 1.0, 1, cv2.LINE_AA)
    m = cv2.GaussianBlur(m, (0, 0), 0.7)
    return f * (1 - 0.25 * m[..., None] * amt) + m[..., None] * 0.85 * amt


SHOTS = [
    (0.0, 3.4, D + 'mk47724.mp4', 1.0, 1.0, (1.02, 1.08), 0.5, 0.5, DAY),
    (3.4, 6.8, C + 'mk615.mp4', 2.0, 1.0, (1.02, 1.08), 0.5, 0.5, DAY),
    (6.8, 10.2, D + 'mk44621.mp4', 0.5, 1.0, (1.04, 1.10), 0.45, 0.5, DAY),
    (10.2, 13.0, D + 'mk44621.mp4', 2.6, 1.0, (1.50, 1.60), 0.62, 0.55, DAY, impacts),
    (13.0, 15.8, Q + 'mk4149.mp4', 1.0, 1.0, (1.04, 1.10), 0.5, 0.5, DUSK),
    (15.8, 19.6, C + 'mk63.mp4', 0.8, 0.8, (1.03, 1.08), 0.5, 0.5, NEUTRAL, heal),
    (19.6, 23.2, D + 'mk23495.mp4', 2.0, 1.0, (1.02, 1.08), 0.5, 0.5, DUSK),
    (23.2, 26.4, D + 'mk513.mp4', 3.0, 0.9, (1.04, 1.10), 0.5, 0.5, NITE),
    (26.4, 29.6, D + 'mk46119.mp4', 1.0, 1.0, (1.02, 1.07), 0.5, 0.5, NITE),
]

CAPS = [
    (0.4, 3.2, 'أول ويكند في الشتا...', 'The first weekend of winter...'),
    (3.7, 6.55, 'الكل طالع: السخنة... سينا... حتّا.', "Everyone's heading out: Sokhna. Sinai. Hatta."),
    (7.1, 9.95, 'والطريق؟ ما بيرحمش.', 'And the road shows no mercy.'),
    (10.5, 12.75, 'حصى...', 'Gravel...'),
    (13.3, 15.55, 'رمل...', 'Sand...'),
    (16.1, 19.35, 'والخدوش الصغيرة... بتختفي.', 'And the fine scratches... fade away.'),
    (19.9, 22.95, 'إنت ركّز في القعدة.', 'You focus on the night.'),
    (23.5, 26.15, 'وهي محمية.', "She's protected."),
    (26.7, 29.4, 'الطريق ليك... والحماية علينا.', 'The road is yours. The protection is ours.'),
]


def over(x, t):
    a = smooth((t - 16.4) / 0.5) * (1 - smooth((t - 19.2) / 0.4))
    if a > 0:
        x = tag(x, 'TAKAI  ·  SELF-HEALING LAYER  15 μm', W / 2, BAR + 60, INK, alpha=a, size=24, track=0.35)
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=over,
          CTA_AR='اطلع الطريق وانت مطمّن.', CTA_EN='Hit the road with peace of mind.   ·   Save your future.')

if __name__ == '__main__':
    main()
