"""SupaKoto «1,570»: real owners' words over SupaKoto's own delivery photos,
then the wall of cars and the count to 1,570 Google reviews, 4.8 out of 5.
Quotes are public Google reviews shown on supakoto.com (first name + initial).
Music: Pixabay 614895 from 0 s.
"""
import glob, math
import numpy as np, cv2
from PIL import Image
import sk
from sk import *

G = '/home/user/supakoto/gallery/sk-%03d.webp'
END, E0 = 37.0, 32.0
WALL0, CNT0, CNT1 = 21.4, 22.6, 29.0
DARK = dict(exp=-0.30, sat=0.80, wb=(1.0, 1.0, 1.0), contrast=1.06)
SHOW = dict(exp=-0.14, sat=0.86, wb=(1.0, 1.0, 1.0), contrast=1.08)

# ------------------------------------------------------------------ the wall
NC, NR, TW, TH, GAP = 13, 13, 576, 432, 14
_wall = None
_order = None


def build_wall():
    global _wall, _order
    files = sorted(glob.glob('/home/user/supakoto/gallery/sk-*.webp'))
    rng = np.random.default_rng(7)
    rng.shuffle(files)
    centre = G % 63
    files = [f for f in files if f != centre]
    PW, PH = TW + GAP, TH + GAP
    canvas = np.full((NR * PH, NC * PW, 3), 12, np.uint8)
    k = 0
    for r in range(NR):
        for c in range(NC):
            f = centre if (r == NR // 2 and c == NC // 2) else files[k % len(files)]
            if f != centre:
                k += 1
            im = Image.open(f).convert('RGB')
            sc = max(TW / im.width, TH / im.height)
            im = im.resize((int(im.width * sc + 1), int(im.height * sc + 1)), Image.LANCZOS)
            l, tp = (im.width - TW) // 2, (im.height - TH) // 2
            canvas[r * PH:r * PH + TH, c * PW:c * PW + TW] = np.asarray(im)[tp:tp + TH, l:l + TW]
    _wall = canvas
    _order = rng.permutation(NR * NC)


def count_at(t):
    u = min(max((t - CNT0) / (CNT1 - CNT0), 0.0), 1.0)
    return 1570.0 * (1 - (1 - u) ** 2.4)


def wall(t, u):
    if _wall is None:
        build_wall()
    PW, PH = TW + GAP, TH + GAP
    # one tile fills the frame, then the camera pulls back across the whole wall
    k = smooth((t - WALL0) / (CNT1 + 0.6 - WALL0)) ** 0.8
    s = math.exp(math.log(3.35) * (1 - k) + math.log(0.27) * k)
    cxw = (NC // 2) * PW + TW / 2
    cyw = (NR // 2) * PH + TH / 2
    M = np.float32([[s, 0, W / 2 - s * cxw], [0, s, H / 2 - s * cyw]])
    img = cv2.warpAffine(_wall, M, (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC,
                         borderValue=(12, 12, 12))
    x = img.astype(np.float32) / 255
    # each review lights one more car
    lit = np.zeros(NR * NC, np.float32)
    n = count_at(t) / 1570 * NR * NC
    lit[_order[:int(n)]] = 1
    lit[(NR // 2) * NC + NC // 2] = 1
    lit = lit.reshape(NR, NC)
    Ms = np.float32([[s * PW, 0, W / 2 - s * cxw + 0.5 * s * PW], [0, s * PH, H / 2 - s * cyw + 0.5 * s * PH]])
    lm = cv2.warpAffine(lit, Ms, (W, H), flags=cv2.INTER_NEAREST, borderValue=0)
    lm = cv2.GaussianBlur(lm, (0, 0), 2)
    x = x * (0.30 + 0.70 * lm[..., None])
    # darken behind the number
    sc = smooth((t - (CNT0 - 0.3)) / 0.8) * (1 - 0.35 * smooth((t - CNT1) / 1.0))
    x = x * (1 - 0.55 * sc)
    return L.grade(L.to_u8(x), **SHOW)


SHOTS = [
    (0.0, 3.6, G % 63, 0, 1, (1.00, 1.08), 0.5, 0.12, DARK),
    (3.6, 7.0, G % 113, 0, 1, (1.06, 1.00), 0.5, 0.12, DARK),
    (7.0, 10.6, G % 20, 0, 1, (1.00, 1.07), 0.5, 0.12, DARK),
    (10.6, 14.2, G % 184, 0, 1, (1.07, 1.00), 0.5, 0.55, DARK),
    (14.2, 17.8, G % 193, 0, 1, (1.00, 1.07), 0.5, 0.12, DARK),
    (17.8, WALL0, G % 97, 0, 1, (1.07, 1.00), 0.5, 0.12, DARK),
    (WALL0, 31.4, wall, 0, 1, (1, 1), 0.5, 0.5, None),
]

CAPS = [
    (0.4, 3.4, 'كل عربية هنا... ليها صاحب.', 'Every car here has an owner.'),
    (3.9, 6.8, 'وكل صاحب... قال كلمته.', 'And every owner had something to say.'),
    (7.3, 10.45, 'بعد دراسة ومقارنة لأغلب مراكز الـ PPF في السوق... قررت التعامل مع SUPA KOTO',
     '"After comparing most PPF centres on the market for a month, I chose SUPA KOTO."',
     dict(size=56, cy=0.70, by='MOHAMED T.  ·  DUBAI')),
    (10.9, 14.05, 'جودة الشغل... مفيهاش غلطة.', '"The quality of the work is flawless."',
     dict(cy=0.70, by='NITHIN P.  ·  DUBAI')),
    (14.5, 17.65, 'أصلي ١٠٠٪... وخدمة ما بعد البيع ممتازة.', '"Original 100% and after sales service is perfect."',
     dict(cy=0.70, by='ENGY I.  ·  DUBAI')),
    (18.1, 21.2, 'فريق محترف... ومتابعة بعد البيع.', '"Excellent professional team. A very good after sale follow up."',
     dict(cy=0.70, by='AHMED A.  ·  ZAHRAA EL MAADI')),
]


def over(x, t):
    if t > E0 - 1.0:
        return x
    a = smooth((t - (CNT0 - 0.3)) / 0.5) * (1 - smooth((t - (E0 - 1.4)) / 0.5))
    if a > 0:
        x = rolling_number(x, float(int(count_at(t))), W / 2, H * 0.44, 230, font=INTER_T, color=INK, alpha=a, comma=True)
        x = tag(x, 'GOOGLE REVIEWS', W / 2, H * 0.585, INK * 0.85, alpha=a * smooth((t - CNT0) / 0.6), size=24,
                track=0.6)
        sa = smooth((t - CNT1) / 0.5) * a
        if sa > 0:
            x = stars(x, W / 2, H * 0.66, 24, 4.8 * smooth((t - CNT1) / 1.1), alpha=sa, gap=62)
            x = tag(x, '4.8 / 5', W / 2, H * 0.725, STAR, alpha=sa * smooth((t - CNT1 - 0.6) / 0.5), size=30,
                    track=0.25, font=INTER_M)
    return x


CAPS += [
    (CNT1 + 0.2, E0 - 1.1, '١٥٧٠ واحد قالوها قبلك.', '1,570 people said it before you.', dict(cy=0.82, size=60)),
]

configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS, OVER=over,
          CTA_AR='التقييم الجاي... بتاعك.', CTA_EN='The next review is yours.   ·   Save your future.')

if __name__ == '__main__':
    main()
