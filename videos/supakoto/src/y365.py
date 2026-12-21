"""SupaKoto «٣٦٥» : one car, one whole year. Rain, fog, khamaseen dust, August heat, traffic, night trips,
rain again, then New Year: and she still looks like the day she left the shop.
A day counter runs the whole film. Music: Pixabay 636500 (orchestral inspiring, atlasaudio), drop at 21 s.
"""
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
D = '/home/user/supakoto/dlw/'
R1 = '/home/user/supakoto/dl/'
P = '/home/user/takai-pov/dl/'
END, E0 = 35.0, 29.8
RAINY = dict(exp=-0.12, sat=0.68, wb=(0.95, 1.0, 1.06), contrast=1.10)
DUST = dict(exp=-0.06, sat=0.80, wb=(1.08, 1.0, 0.86), contrast=1.10)
NITE = dict(exp=-0.05, sat=0.85, wb=(1.0, 1.0, 1.02), contrast=1.12)

# (t0, t1, src, ss, speed, zoom, cx, cy, grade, month, day0, day1)
SEQ = [
    (0.0, 2.8, D + 'mk38501.mp4', 3.0, 1.0, (1.04, 1.10), 0.5, 0.5, NEUTRAL, None, 0, 0),
    (2.8, 5.4, D + 'px377425.mp4', 1.0, 1.0, (1.02, 1.06), 0.5, 0.5, RAINY, 'JANUARY', 1, 31),
    (5.4, 8.0, D + 'mk9678.mp4', 8.0, 1.0, (1.02, 1.06), 0.5, 0.5, COOL, 'FEBRUARY', 32, 59),
    (8.0, 10.6, D + 'mk44621.mp4', 4.0, 1.0, (1.04, 1.10), 0.5, 0.5, DUST, 'APRIL', 91, 120),
    (10.6, 13.2, R1 + 'mk31793.mp4', 2.0, 1.0, (1.03, 1.08), 0.5, 0.5, HOT, 'AUGUST', 213, 243),
    (13.2, 15.8, R1 + 'px48504.mp4', 6.0, 1.0, (1.03, 1.08), 0.5, 0.5, WARM, 'SEPTEMBER', 244, 273),
    (15.8, 18.4, P + 'mk27717.mp4', 2.0, 1.0, (1.03, 1.08), 0.5, 0.5, NITE, 'OCTOBER', 274, 304),
    (18.4, 21.0, D + 'mk27704.mp4', 9.0, 1.0, (1.03, 1.08), 0.5, 0.5, RAINY, 'NOVEMBER', 305, 334),
    (21.0, 24.6, D + 'mk4244.mp4', 3.4, 1.0, (1.02, 1.08), 0.5, 0.5, dict(exp=0.12, sat=0.9, wb=(1, 1, 1), contrast=1.12), 'DECEMBER', 335, 365),
    (24.6, 29.4, C + 'mk74.mp4', 1.0, 0.8, (1.02, 1.10), 0.5, 0.5, NEUTRAL, None, 365, 365),
]
SHOTS = [s[:9] for s in SEQ]

CAPS = [
    (0.3, 2.7, 'سنة كاملة. عربية واحدة.', 'One whole year. One car.'),
    (3.0, 5.3, 'يناير: مطر.', 'January: rain.'),
    (5.6, 7.9, 'فبراير: شبّورة.', 'February: fog.'),
    (8.2, 10.5, 'أبريل: خماسين.', 'April: sandstorms.'),
    (10.8, 13.1, 'أغسطس: نار.', 'August: fire.'),
    (13.4, 15.7, 'سبتمبر: زحمة وطرق.', 'September: traffic and roads.'),
    (16.0, 18.3, 'أكتوبر: سفر بالليل.', 'October: night drives.'),
    (18.6, 20.9, 'نوفمبر: المطر تاني.', 'November: rain again.'),
    (21.3, 24.4, 'ديسمبر... وخلصت السنة.', 'December. And the year is done.'),
    (24.9, 29.2, 'وهي زي يوم ما خرجت من عندنا.', 'And she looks like the day she left our shop.'),
]


def day_at(t):
    for s in SEQ:
        if s[0] <= t < s[1] and s[9]:
            u = (t - s[0]) / (s[1] - s[0] - 0.2)
            return s[10] + (s[11] - s[10]) * min(max(u, 0), 1), s[9]
    if t >= 24.6:
        return 365.0, None
    return None, None


def over(x, t):
    if not (2.8 <= t <= 29.6):
        return x
    a = smooth((t - 2.9) / 0.4) * (1 - smooth((t - 29.2) / 0.4))
    d, month = day_at(t)
    if d is None:
        return x
    x = tag(x, 'DAY', 132, BAR + 56, INK * 0.8, alpha=a, size=18)
    x = rolling_number(x, float(int(d)), 236, BAR + 58, 46, font=INTER, color=INK, alpha=a, digits=3)
    if month:
        x = tag(x, month, W - 200, BAR + 56, INK * 0.85, alpha=a, size=20)
    # year progress: a thin red line along the top bar
    k = min(d / 365.0, 1.0)
    cv2.line(x, (0, BAR - 2), (int(W * k), BAR - 2), tuple(float(v) * a for v in RED * 1.15), 3, cv2.LINE_AA)
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, BARS=over,
          CTA_AR='حماية لكل الفصول.', CTA_EN='Protection for every season.   ·   Save your future.')

if __name__ == '__main__':
    main()
