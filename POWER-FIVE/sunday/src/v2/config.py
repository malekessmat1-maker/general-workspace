"""POWER-FIVE / sunday v2 "TAKE YOUR SUNDAY BACK" (real footage). Paths, timeline, shot list. Heavy intermediates in /dev/shm/five-sunday2 (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-sunday2'
STOCK = R + '/assets/stock'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'; SFX2 = WS + '/POWER-FIVE/sfx2'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
MARK = WS + '/POWER-LAUNCH-FILM/exports/logos/POWER-mark-white-transparent.png'
VO = R + '/production/vo/VO.mp3'
MUSIC = R + '/production/audio/music_sunday.mp3'
FPS = 30
MUS0 = 0.09                       # "12 Mornings": 60.0 BPM, beat 1.0 s; film 0 = its first beat, every sentence and every cut of the opening sits on a beat
D = 37.0
VOSEG = [   # (source in, source out, film time, subtitle): words untouched, only the pauses between sentences are longer
    (0.03, 1.42, 1.0, "This is your Sunday."),
    (1.96, 3.40, 6.0, "And this is your Sunday,"), (3.74, 5.23, 7.78, "when you edit your own videos."),
    (5.61, 6.18, 13.0, "All of it."), (6.52, 7.45, 14.0, "For one video."),
    (7.92, 9.54, 16.0, "And next week, you do it again."),
    (10.08, 12.21, 19.0, "You didn’t start this to stare at a timeline."),
    (12.59, 14.27, 22.0, "You started it to make things."),
    (14.66, 15.87, 25.0, "So send us the footage."),
    (16.15, 17.34, 27.0, "And take your Sunday back."),
    (17.93, 18.58, 32.0, "We’re POWER."), (19.01, 20.55, 33.0, "powerstudios.online"),
]
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = []; LINKS = [SHM + '/frames']; CUES = R + '/production/cues-v2.json'; CLACKS = R + '/production/unused.json'
WARM = 'eq=saturation=1.15:contrast=1.05:gamma=1.02,colorbalance=rs=.03:rm=.05:rh=.04:bs=-.04:bm=-.06:bh=-.04'
COLD = 'eq=saturation=.55:contrast=1.08:brightness=-.04,colorbalance=rs=-.10:rm=-.08:rh=-.03:bs=.12:bm=.09:bh=.05'
COLDM = 'eq=saturation=.8:contrast=1.05,colorbalance=rm=-.05:bm=.06:bs=.04'
LCC = 'crop=1152:648:90:65'       # POWER's finished edit: inside its own corner brackets, clear of the burned-in name; front shot and b-roll only, so the backdrop sign is never in frame
S = lambda name, src, ss, dur, grade, **k: dict(name=name, src=src, ss=ss, dur=dur, grade=grade, **k)
SHOTS = [
    # the good Sunday (Mixkit ids), full frame, then the same five as a filmstrip
    S('a1', '4866', 3.0, 8, WARM), S('a2', '1532', 9.3, 8, WARM), S('a3', '42722', 2.0, 8, WARM), S('a4', '573', 4.0, 8, WARM), S('a5', '4829', 3.0, 7, WARM),
    # editing alone
    S('e1', '51607', 2.0, 6.2, 'eq=gamma=1.4,' + COLD), S('e2', '44074', 3.0, 5.2, 'hue=h=-125:s=.7,eq=gamma=1.55:contrast=1.1,' + COLD), S('e3', 'comp:phone', 0, 4.4, COLD), S('e4', '39852', 4.2, 3.4, COLDM, size='540:1080'),
    S('e5', '51611', 4.6, 3.6, 'eq=gamma=1.3,' + COLD), S('g', '51611', 4.0, 9, 'eq=gamma=1.3,' + COLD, size='480:270'),
    S('x1', '51612', 0.3, 1.6, COLD), S('x2', '41276', 10.5, 1.6, 'eq=saturation=.75:brightness=-.02', crop='crop=1920:760:0:320'),
    # making things
    S('m1', '49646', 1.0, 1.1, WARM), S('m2', '49647', 9.0, 1.1, WARM), S('m3', '49658', 2.7, 1.1, WARM),
    # send, close the laptop
    S('s1', '50765', 4.6, 1.3, WARM), S('s2', '50764', 3.1, 0.85, 'eq=saturation=1.05,colorbalance=rm=.03:bm=-.03', rev=1.62, speed=1.9),
    # the Sunday, back
    S('r1', '1493', 2.0, 1.4, 'eq=gamma=1.18,' + WARM), S('r2', '10350', 2.0, 1.3, WARM), S('r3', '1118', 5.5, 1.3, WARM), S('r4', '1476', 2.0, 1.45, WARM),
    S('end', '4629', 0.6, 5.2, 'eq=saturation=1.1:brightness=-.03:contrast=1.04'),
    S('lcF', PORTF + '/level-complex.mp4', 0.3, 2.0, 'null', crop=LCC, size='640:360'), S('lcP', PORTF + '/level-complex.mp4', 3.3, 1.3, 'null', crop=LCC, size='640:360'),
]
COMPS = dict(phone=dict(src='42621', ss=3.2, dur=4.6, ui='phone'))
