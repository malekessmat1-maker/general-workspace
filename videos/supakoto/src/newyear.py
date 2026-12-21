"""SupaKoto «١٢ بالليل» / Midnight: New Year's Eve. Every resolution from last year, crossed out,
except one: keeping her exactly as he got her. Countdown, then fireworks.
Music: Pixabay 409347 (main title inspiring cinematic, tunetank) from 11 s, so its drop lands on the fireworks.
"""
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
D = '/home/user/supakoto/dlw/'
P = '/home/user/takai-pov/dl/'
END, E0 = 35.5, 30.8
SOFT = dict(exp=-0.10, sat=0.72, wb=(1.02, 1.0, 0.98), contrast=1.08)
GLOW = dict(exp=-0.55, sat=0.80, wb=(1.05, 1.0, 0.92), contrast=1.10)
NITE = dict(exp=-0.05, sat=0.85, wb=(1.0, 1.0, 1.0), contrast=1.12)

SHOTS = [
    (0.0, 3.6, D + 'mk38501.mp4', 6.5, 1.0, (1.04, 1.10), 0.5, 0.5, SOFT),
    (3.6, 7.0, D + 'mk22752.mp4', 10.0, 1.0, (1.20, 1.26), 0.5, 0.68, SOFT),
    (7.0, 14.0, D + 'mk20743.mp4', 2.0, 0.8, (1.04, 1.12), 0.5, 0.5, GLOW),
    (14.0, 17.4, C + 'px181533.mp4', 6.0, 1.0, (1.00, 1.06), 0.5, 0.52, NITE),
    (17.4, 20.6, P + 'mk47834.mp4', 0.5, 0.8, (1.04, 1.10), 0.5, 0.45, SOFT),
    (20.6, 27.0, D + 'mk18045.mp4', 3.6, 1.0, (1.00, 1.04), 0.5, 0.5, NITE),
    (27.0, 30.4, D + 'mk4244.mp4', 3.2, 1.0, (1.02, 1.08), 0.5, 0.5, dict(exp=0.12, sat=0.9, wb=(1.0, 1.0, 1.0), contrast=1.12)),
]

CAPS = [
    (0.4, 3.4, 'آخر أيام السنة...', 'The last days of the year...'),
    (3.9, 6.8, 'وكل سنة... نفس الوعود.', 'And every year, the same promises.'),
    (12.3, 13.85, 'ولا واحدة اتنفذت.', "I didn't keep a single one.", dict(cy=0.84, size=62)),
    (14.3, 17.2, 'بس في وعد واحد... وفّيت بيه.', 'But one promise, I kept.'),
    (17.7, 20.4, 'إن عربيتي تفضل زي ما استلمتها.', 'That she would stay exactly as I got her.'),
    (21.0, 24.0, 'السنة الجديدة جاية...', 'The new year is coming...', dict(cy=0.86, size=60)),
    (27.3, 30.2, 'ابدأها وهي محمية.', 'Start it with her protected.'),
]

LIST = [('هصحى بدري.', 'Wake up early.'), ('هبطّل سكر.', 'Quit sugar.'),
        ('هروح الجيم.', 'Join the gym.'), ('هحوّش.', 'Save money.')]


def over(x, t):
    if not (7.0 <= t <= 14.2):
        return x
    out = 1 - smooth((t - 13.7) / 0.4)
    x = put(x, text_alpha('السنة اللي فاتت قلت:', AR, 52, rtl=True), INK * 0.85, cx=W / 2, cy=H * 0.22,
            alpha=smooth((t - 7.2) / 0.4) * out, shadow=0.5)
    x = put(x, text_alpha('Last year I said:', ENI, 30), INK * 0.8, cx=W / 2, cy=H * 0.22 + 46,
            alpha=smooth((t - 7.4) / 0.4) * out * 0.9, shadow=0.4)
    for i, (ar, en) in enumerate(LIST):
        t0 = 7.9 + i * 0.95
        a = smooth((t - t0) / 0.35) * out
        if a <= 0:
            continue
        cy = H * 0.36 + i * 92
        am = text_alpha(ar, AR, 66, rtl=True)
        x = put(x, am, INK, cx=W / 2 - 90, cy=cy, alpha=a * (1 - 0.45 * smooth((t - t0 - 0.6) / 0.3)), shadow=0.5)
        x = put(x, text_alpha(en, ENI, 28), INK * 0.8, left=W / 2 + 40, cy=cy + 10,
                alpha=a * 0.85 * (1 - 0.45 * smooth((t - t0 - 0.6) / 0.3)), shadow=0.4)
        # red strike-through
        k = ease_out((t - t0 - 0.55) / 0.3)
        if k > 0:
            w = am.shape[1] - 80 + 360
            x0 = W / 2 - 90 - (am.shape[1] - 80) / 2 - 20
            cv2.line(x, (int(x0), int(cy + 6)), (int(x0 + w * k), int(cy + 2)),
                     tuple(float(v) * out for v in RED * 1.2), 4, cv2.LINE_AA)
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=over,
          CTA_AR='سنة جديدة... نفس اللمعة.', CTA_EN='New year. Same shine.   ·   Save your future.')

if __name__ == '__main__':
    main()
