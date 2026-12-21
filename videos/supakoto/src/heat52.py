"""SupaKoto «52°»: August in Cairo and Dubai seen through heat haze and a thermal camera,
then TAKAI heat insulation: a cooler cabin, an interior protected from the sun.
Only the site's own claim is used; no invented figures. 52° is the day's heat, not a product number.
Music: Pixabay 516336 (dark tension) into 464374 (modern classical) at the turn.
"""
import math
import numpy as np, cv2
import sk
from sk import *

C = '/home/user/tools/takai-work-v7/clips/'
D = '/home/user/supakoto/dl/'
Q = '/home/user/takai-poem/dl/'
END, E0, TURN = 36.0, 31.0, 21.4
SCORCH = dict(exp=0.04, sat=0.80, wb=(1.12, 1.0, 0.78), contrast=1.16)
CHILL = dict(exp=-0.10, sat=0.70, wb=(0.90, 1.0, 1.12), contrast=1.10)


def heat(f, t, u):
    return shimmer(f, t, amt=3.5)


def heat_hi(f, t, u):
    x = shimmer(f, t, amt=1.6, scale=60.0)
    y = int(H * 0.55)
    x[y:] = shimmer(x, t + 3, amt=3.0, scale=26.0)[y:]
    return x


def therm(f, t, u):
    return thermal(shimmer(f, t, amt=2.0), 0.96)


def therm_part(f, t, u):
    return thermal(shimmer(f, t, amt=2.5), 0.25 + 0.65 * smooth((u - 0.15) / 0.5))


SHOTS = [
    (0.0, 3.6, D + 'mk31793.mp4', 2.0, 1.0, (1.04, 1.12), 0.5, 0.5, SCORCH, heat),
    (3.6, 7.2, D + 'px48504.mp4', 4.0, 1.0, (1.04, 1.10), 0.5, 0.55, SCORCH, heat_hi),
    (7.2, 10.8, D + 'mk31980.mp4', 1.0, 1.0, (1.06, 1.12), 0.62, 0.5, SCORCH, heat),
    (10.8, 14.4, C + 'mk53.mp4', 2.0, 0.9, (1.02, 1.08), 0.5, 0.5, SCORCH, therm),
    (14.4, 18.0, Q + 'px376370.mp4', 1.0, 0.9, (1.50, 1.56), 1.0, 0.55, SCORCH, therm_part),
    (18.0, TURN, D + 'mk44439.mp4', 4.6, 0.9, (1.06, 1.12), 0.5, 0.45, SCORCH, heat),
    (TURN, 25.0, C + 'px181537.mp4', 2.5, 1.0, (1.00, 1.06), 0.5, 0.52, CHILL),
    (25.0, 28.6, C + 'mk41563.mp4', 3.0, 0.9, (1.04, 1.10), 0.5, 0.5, CHILL),
    (28.6, 30.6, D + 'px111204.mp4', 3.0, 1.0, (1.04, 1.08), 0.5, 0.5, CHILL),
]

CAPS = [
    (0.5, 3.35, 'أغسطس. الساعة اتنين الضهر.', 'August. Two in the afternoon.'),
    (3.9, 6.95, 'الأسفلت بيغلي...', 'The asphalt is boiling...'),
    (7.5, 10.55, 'والعربية واقفة في الشمس من الصبح.', 'And the car has sat in the sun since morning.'),
    (11.1, 14.15, 'الكبوت... الطبلون... الفرش.', 'The hood. The dashboard. The seats.'),
    (14.7, 17.75, 'والدركسيون ما بيتلمسش.', "And the steering wheel can't be touched."),
    (18.3, 21.15, 'وإنت بتفكر في اللي قاعدين ورا.', "And all you can think about is who's in the back."),
    (21.8, 24.75, 'عزل حراري من تاكاي.', 'TAKAI heat insulation.'),
    (25.3, 28.35, 'مقصورة أبرد... وفرش محمي من الشمس.', 'A cooler cabin. An interior protected from the sun.'),
    (28.8, 30.5, 'الشمس مش هتتغير...', "The sun isn't going anywhere..."),
]


def temp_at(t):
    return 41.0 + 11.0 * smooth(t / 17.0)


def hud(x, t):
    a = smooth((t - 0.3) / 0.6) * (1 - smooth((t - (TURN - 0.5)) / 0.4))
    if a <= 0:
        return x
    v = temp_at(t)
    hot = smooth((v - 47) / 5)
    col = INK * (1 - hot) + np.array([1.0, 0.45, 0.2], np.float32) * hot
    x = rolling_number(x, float(int(v)), 205, BAR + 82, 96, font=INTER, color=col, alpha=a)
    x = put(x, text_alpha('°C', INTER, 40), col, left=268 - 40, cy=BAR + 62, alpha=a, shadow=0.3)
    x = tag(x, 'CAIRO  ·  DUBAI', 210, BAR + 150, INK * 0.8, alpha=a, size=18)
    # thermal camera chrome on the thermal shots
    th = smooth((t - 10.8) / 0.3) * (1 - smooth((t - (TURN - 0.3)) / 0.3)) * a
    if th > 0:
        c = tuple(float(v) * th * 0.85 for v in INK)
        cx, cy = W // 2, int(H * 0.45)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            cv2.line(x, (cx + dx * 14, cy + dy * 14), (cx + dx * 46, cy + dy * 46), c, 2, cv2.LINE_AA)
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            px, py = cx + sx * 300, cy + sy * 190
            cv2.line(x, (px, py), (px - sx * 40, py), c, 2, cv2.LINE_AA)
            cv2.line(x, (px, py), (px, py - sy * 40), c, 2, cv2.LINE_AA)
        bar = cv2.applyColorMap(np.linspace(255, 0, 420).astype(np.uint8)[:, None].repeat(18, 1),
                                cv2.COLORMAP_INFERNO)[..., ::-1].astype(np.float32) / 255
        y0, x0 = int(H * 0.30), W - 150
        x[y0:y0 + 420, x0:x0 + 18] = x[y0:y0 + 420, x0:x0 + 18] * (1 - th) + bar * th
        x = tag(x, 'HOT', x0 + 9, y0 - 26, INK, alpha=th, size=16)
        x = tag(x, 'COOL', x0 + 9, y0 + 446, INK, alpha=th, size=16)
        x = tag(x, 'THERMAL', 210, BAR + 186, np.array([1.0, 0.55, 0.2], np.float32), alpha=th, size=18)
    return x


def pre(x, t):
    # a cold breath sweeps the frame at the turn
    k = math.exp(-((t - TURN) / 0.35) ** 2)
    if k > 0.01:
        x = x * (1 - 0.5 * k) + np.array([0.55, 0.75, 1.0], np.float32) * 0.5 * k
    return x


configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=hud, PRE=pre,
          CTA_AR='خلّي الصيف برّه.', CTA_EN='Keep the summer outside.   ·   Save your future.')

if __name__ == '__main__':
    main()
