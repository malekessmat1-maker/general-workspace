"""POWER-FIVE / day24 v2 "24 HOURS" (a real day, a real edit). Paths, timeline, shot list. Heavy intermediates in /dev/shm/five-day24b (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-day24b'
STOCK = R + '/assets/stock'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'; SFX2 = WS + '/POWER-FIVE/sfx2'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
VO = R + '/production/vo/VO.mp3'
MUSIC = R + '/production/audio/music_day24.mp3'
FPS = 30
BEAT = 0.48                       # "What Does Anybody Know About Anything": 125.0 BPM, bar lines in the file at 0.052 + 1.92 k
MUS0 = 0.052 + 1.92               # film 0 = the track's second bar line; its rests fall at film 3.84, 11.52, 19.20, 26.88, 34.56 and the lift at 28.80
B = lambda n: round(n * BEAT, 4)
D = B(82)                         # 39.36 s
VOSEG = [   # (source in, source out, film time, subtitle). Words untouched; only the pauses between sentences are longer. Every sentence starts on a beat.
    (0.04, 0.90, B(2), "Hour zero."), (1.29, 2.43, B(5), "You send us the footage."), (2.73, 3.88, B(9), "And then, you’re done."),
    (4.35, 5.05, B(13), "Hour two."), (5.45, 6.32, B(16), "We find the hook."),
    (6.84, 7.65, B(21), "Hour six."), (7.97, 9.42, B(24), "Every pause, gone."),
    (9.96, 10.70, B(29), "Hour twelve."), (11.10, 11.46, B(32), "Colour."), (11.82, 12.45, B(35), "Captions."), (12.68, 13.19, B(38), "Sound."),
    (13.63, 14.39, B(41), "Hour twenty."), (14.74, 15.25, B(44), "Motion."),
    (15.71, 16.68, B(50), "Hour twenty-three."), (17.13, 18.94, B(53), "We watch it the way your audience will."),
    (19.38, 20.29, B(60), "Hour twenty-four."), (20.66, 21.56, B(63), "It’s in your inbox."),
    (21.82, 23.49, B(68), "Tomorrow, you send the next one."), (23.91, 25.65, B(75), "powerstudios.online"),
]
HOURS = [(B(2), 0), (B(13), 2), (B(21), 6), (B(29), 12), (B(41), 20), (B(50), 23), (B(60), 24)]   # the dial snaps 0.25 s after the sentence starts (on the number)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = []; LINKS = [SHM + '/frames']; CUES = R + '/production/cues-v2.json'; CLACKS = R + '/production/unused.json'
MI = "minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,setpts=2*PTS,fps=30"
LCC = 'crop=1152:648:90:65'       # POWER's finished edit: inside its own corner brackets, clear of the burned-in name (top left)
SIDE = 'crop=972:547:26:86'       # side-angle shots: clear of the backdrop sign on the right
P = lambda n: PORTF + '/' + n + '.mp4'
DAY = 'eq=saturation=1.08:contrast=1.04,colorbalance=rm=.03:bm=-.03'
NIGHT = 'eq=brightness=-.13:saturation=.5:contrast=1.08:gamma=.9,colorbalance=rs=-.12:rm=-.10:rh=-.04:bs=.15:bm=.11:bh=.05'
EVE = 'eq=brightness=-.05:saturation=.95,colorbalance=rm=.07:rh=.05:bm=-.08:bh=-.05'
DUSK = 'eq=brightness=-.12:saturation=.62:contrast=1.06:gamma=.82,colorbalance=rs=-.06:rm=-.07:rh=-.05:bs=.10:bm=.10:bh=.08'
SUITE = 'eq=brightness=-.10:saturation=.8:contrast=1.1:gamma=.88,colorbalance=rs=-.04:rm=-.03:bs=.06:bm=.04'
S = lambda name, src, ss, dur, grade, **k: dict(name=name, src=src, ss=ss, dur=dur, grade=grade, **k)
PS = '840:702'                    # the client's panel (560 x 468), prepared at 1.5x
SHOTS = [
    # POWER's own work (the edit itself)
    S('rawF', P('iman-raw'), 0, 4.6, 'null', pre=MI, size='960:540', src_t=2.3), S('editF', P('iman-edit'), 0, 4.6, 'null', pre=MI, size='960:540', src_t=2.3),
    S('rawS', P('iman-raw'), 2.4, 9.6, 'null', crop=SIDE, size='960:540'),
    S('lcF', P('level-complex'), 0.3, 2.0, 'null', crop=LCC, size='960:540'), S('lcP', P('level-complex'), 3.3, 1.3, 'null', crop=LCC, size='960:540'),
    S('lc3', P('level-complex'), 8.7, 1.6, 'null', pre=MI, crop=LCC, size='960:540', src_t=0.8),
    # the day passing (time-lapses, Mixkit ids)
    S('tl1', '1704', 0, 12.0, 'eq=saturation=1.05', size='840:472'), S('tl2', '100825', 0, 8.2, 'eq=saturation=1.05', size='840:472'), S('tl3', '4070', 0, 21.5, 'eq=saturation=1.05', size='840:472'),
    S('tl4', '50160', 0, 17.6, 'eq=saturation=1.05', size='840:472'), S('tl5', '101213', 0, 18.6, 'eq=saturation=1.1:gamma=1.25', size='840:472'),
    # the client's day (one person, one home)
    S('p0a', '50767', 0.5, 3.6, DUSK, size=PS), S('p0b', '50764', 0.3, 3.3, DUSK, size=PS, rev=4.4, speed=1.3), S('p2', '50931', 0.3, 3.9, NIGHT, size=PS), S('p6', '50768', 1.3, 3.9, DAY, size=PS, fx=.72),
    S('p12', '50759', 1.0, 5.8, DAY, size=PS), S('p20', '50756', 0.2, 4.4, EVE, size=PS, fx=.62), S('p23', '50754', 0.3, 4.9, NIGHT, size=PS), S('p24a', '1793', 4.0, 1.6, 'eq=saturation=.9,colorbalance=bm=.03', size=PS, crop='crop=1080:903:0:1017'),
    S('p24b', '50754', 9.6, 2.5, 'eq=brightness=-.08:saturation=.62:gamma=.92,colorbalance=rs=-.08:rm=-.06:bs=.10:bm=.07', size=PS), S('p25', '50765', 3.5, 2.6, DUSK, size=PS),
    # the suite
    S('su', '51602', 0, 12.3, 'colorbalance=gm=-.14:gs=-.12:gh=-.06:bm=.07:bs=.05,eq=saturation=.72:contrast=1.06', size='1208:794', track=1, fx=0), S('k1', '41266', 2.0, 1.5, SUITE, size='1208:794'), S('k2', '44074', 3.0, 1.5, 'hue=h=-125:s=.6,eq=gamma=1.3,' + SUITE, size='1208:794'),
]
