"""SupaKoto «أول مطرة» / First Rain: Cairo's first winter storm. Everyone panics about their car; he doesn't.
Music: Pixabay 520047 (nostalgic piano, atlasaudio).
"""
import numpy as np
import sk
from sk import *

D = '/home/user/supakoto/dlw/'
Q = '/home/user/takai-poem/dl/'
P = '/home/user/takai-pov/dl/'
END, E0 = 34.5, 29.8
STORM = dict(exp=-0.18, sat=0.62, wb=(0.94, 1.0, 1.07), contrast=1.12)
RAINY = dict(exp=-0.10, sat=0.70, wb=(0.95, 1.0, 1.06), contrast=1.10)


def wet(f, t, u):
    return rain_streaks(f, t, 0.55)


def wet2(f, t, u):
    return rain_streaks(f, t, 0.35, seed=2)


SHOTS = [
    (0.0, 3.4, D + 'mk9680.mp4', 1.0, 1.0, (1.02, 1.08), 0.5, 0.5, STORM),
    (3.4, 5.8, D + 'mk47948.mp4', 0.4, 1.0, (1.00, 1.04), 0.5, 0.5, STORM, wet),
    (5.8, 9.2, D + 'mk48004.mp4', 2.0, 0.9, (1.04, 1.10), 0.5, 0.5, STORM),
    (9.2, 12.6, Q + 'mk2846.mp4', 1.0, 0.9, (1.04, 1.10), 0.5, 0.5, RAINY),
    (12.6, 16.0, D + 'mk27704.mp4', 9.0, 1.0, (1.04, 1.10), 0.5, 0.5, STORM, wet2),
    (16.0, 19.6, D + 'px377425.mp4', 2.0, 0.9, (1.02, 1.07), 0.5, 0.5, RAINY),
    (19.6, 23.2, D + 'px88481.mp4', 0.5, 0.9, (1.04, 1.10), 0.5, 0.55, RAINY, wet2),
    (23.2, 26.6, D + 'mk47587.mp4', 1.0, 0.9, (1.04, 1.10), 0.5, 0.5, RAINY),
    (26.6, 29.4, D + 'px2326.mp4', 4.0, 1.0, (1.02, 1.07), 0.5, 0.5, RAINY, wet2),
]

CAPS = [
    (0.4, 3.2, 'النشرة قالت: أمطار على القاهرة.', 'The forecast said: rain over Cairo.'),
    (3.7, 5.6, 'والكل اتخض على عربيته.', 'And everyone panicked about their car.'),
    (6.1, 8.95, 'اللي غطّاها... واللي ركنها تحت كوبري...', 'Some covered her. Some hid her under a bridge...'),
    (9.5, 12.35, 'واللي فضل يبص عليها من الشباك.', 'Some just watched her from the window.'),
    (12.9, 15.75, 'وهو؟', 'And him?'),
    (16.3, 19.35, 'قاعد جواها... بيسمع المطر.', 'Sitting inside her, listening to the rain.'),
    (19.9, 22.95, 'مطر... طين... تراب الشتا.', 'Rain. Mud. Winter dust.'),
    (23.5, 26.35, 'مطرة تروح... ومطرة تيجي... وهي زي ما هي.', 'Rain comes, rain goes. She stays the same.'),
    (26.9, 29.3, 'الشتا جه. وهي جاهزة.', "Winter's here. She's ready."),
]

configure(END=END, E0=E0, SHOTS=SHOTS, CAPS=CAPS,
          CTA_AR='جهّز عربيتك للشتا.', CTA_EN='Get her ready for winter.   ·   Save your future.')

if __name__ == '__main__':
    main()
