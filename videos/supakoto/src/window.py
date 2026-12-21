"""SupaKoto «الشبّاك» / The Windshield: the whole year seen from the driver's seat, through the glass.
Rain, wash, fog, the August sun; then a tint band slides down (TAKAI heat insulation, site claim:
a cooler cabin and interior protected from the sun), and the year turns back to rain.
Music: Pixabay 625091 (ambient documentary cinematic, leberch).
"""
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
D = '/home/user/supakoto/dlw/'
P = '/home/user/takai-pov/dl/'
END, E0 = 35.0, 30.6
RAINY = dict(exp=-0.12, sat=0.68, wb=(0.95, 1.0, 1.06), contrast=1.10)
GLARE = dict(exp=0.05, sat=0.85, wb=(1.10, 1.0, 0.84), contrast=1.12)
NITE = dict(exp=-0.05, sat=0.85, wb=(1.0, 1.0, 1.02), contrast=1.12)

_Y = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]


def tinted(f, t, u):
    return tint(f, t, 1.0)


def tint(f, t, u):
    """a film band slides down the glass: everything behind it calmer, cooler, less glare"""
    k = ease_out((u - 0.12) / 0.5)
    if k <= 0:
        return f
    edge = k * 1.15
    m = np.clip((edge - _Y) / 0.08, 0, 1)
    cool = f * np.array([0.64, 0.72, 0.84], np.float32)
    cool = cool / (1 + 0.35 * cool)          # soften highlights
    out = f * (1 - m) + cool * m
    # a faint bright line at the film edge
    line = np.exp(-((_Y - edge) / 0.004) ** 2) * 0.25 * (1 - smooth((u - 0.6) / 0.3))
    return out + line


SHOTS = [
    (0.0, 3.4, C + 'px35124.mp4', 2.0, 1.0, (1.45, 1.50), 0.55, 0.22, NEUTRAL),
    (3.4, 6.8, D + 'px377424.mp4', 1.0, 1.0, (1.02, 1.06), 0.5, 0.5, RAINY),
    (6.8, 10.0, D + 'mk15178.mp4', 6.0, 1.0, (1.03, 1.08), 0.5, 0.5, RAINY),
    (10.0, 13.2, D + 'mk9678.mp4', 20.0, 1.0, (1.02, 1.06), 0.5, 0.5, COOL),
    (13.2, 16.8, P + 'mk52454.mp4', 3.0, 1.0, (1.03, 1.08), 0.5, 0.5, GLARE),
    (16.8, 20.4, C + 'mk44651.mp4', 1.0, 1.0, (1.03, 1.08), 0.5, 0.5, HOT, tint),
    (20.4, 23.8, C + 'mk44651.mp4', 6.0, 1.0, (1.08, 1.14), 0.5, 0.5, HOT, tinted),
    (23.8, 27.2, P + 'mk27717.mp4', 4.0, 1.0, (1.03, 1.08), 0.5, 0.5, NITE),
    (27.2, 30.4, D + 'px377425.mp4', 4.0, 1.0, (1.02, 1.06), 0.5, 0.5, RAINY),
]

CAPS = [
    (0.4, 3.2, 'سنة كاملة... من ورا الشبّاك ده.', 'A whole year, through this glass.'),
    (3.7, 6.6, 'شفت المطر...', 'I saw the rain...'),
    (7.1, 9.8, 'والغسيل...', 'the washes...'),
    (10.3, 13.0, 'والشبّورة...', 'the fog...'),
    (13.5, 16.6, 'وشمس أغسطس في وشّي.', 'and the August sun right in my face.'),
    (17.1, 20.2, 'عزل حراري من تاكاي.', 'TAKAI heat insulation.'),
    (20.7, 23.6, 'مقصورة أبرد... وفرش محمي من الشمس.', 'A cooler cabin. An interior protected from the sun.'),
    (24.1, 27.0, 'وبالليل... أنا والطريق.', 'And at night, just me and the road.'),
    (27.5, 30.2, 'وترجع تمطر... وترجع السنة.', 'Then the rain comes back. And so does the year.'),
]


def over(x, t):
    if 17.1 <= t <= 20.3:
        a = smooth((t - 17.6) / 0.4) * (1 - smooth((t - 19.9) / 0.3))
        x = tag(x, 'TAKAI  ·  HEAT INSULATION', W / 2, BAR + 60, INK, alpha=a, size=24, track=0.35)
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=over,
          CTA_AR='شبّاكك على السنة كلها.', CTA_EN='Your window on the whole year.   ·   Save your future.')

if __name__ == '__main__':
    main()
