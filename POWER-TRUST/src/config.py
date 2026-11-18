"""POWER-TRUST "Nobody notices. Everybody feels it." Paths and the timeline. Heavy intermediates live in /dev/shm/trust (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/..')
SHM = '/dev/shm/trust'
GEN = R + '/assets/gen'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
VO = R + '/production/vo/VO.mp3'
MUSIC = R + '/production/audio/music_trust.mp3'
FPS = 30
BEAT = 60 / 72.0                     # score: 72 BPM (measured 71.75-72), bar lines in the file at 0.57 + 3.333 k
F = lambda n: n / 30.0               # every cut is frame-aligned
# ---- timeline (film seconds) ----
T = dict(A=F(87), CUTAB=F(155), REP=F(205), D1=F(280), CUT1=F(330), REV1=F(355), D2=F(430), SLOW=F(487), D3=F(555), EASY=F(630), D4=F(655), LIFT=F(795), B4=F(805),
         GOOSE=F(893), B5=F(943), B6=F(1086), B7=F(1217), B8=F(1305), CHORD=F(1355), END=50.0)
D = T['END']
# voice-over: the client's recording, sentence by sentence (source in/out found on the waveform), placed on the film; words untouched, only the pauses between sentences are longer
VOSEG = [  # (source in, source out, film time of source-in, caption lines [(text, source onset)])
    (0.055, 1.895, 3.50, [("You have never noticed a good cut.", 0.055)]),
    (2.415, 3.165, 6.95, [("That’s the point.", 2.415)]),
    (3.650, 5.305, 9.55, [("A cut, hidden in a blink.", 3.650)]),
    (5.830, 7.160, 16.40, [("A breath, left in.", 5.830)]),
    (7.675, 9.770, 18.70, [("A pause, held one beat longer.", 7.675)]),
    (10.340, 12.800, 23.85, [("A word on screen, the instant it’s spoken.", 10.340)]),
    (13.420, 14.970, 27.10, [("Nobody notices these things.", 13.420)]),
    (15.345, 16.530, 29.10, [("Everybody feels them.", 15.345)]),
    (17.085, 21.205, 31.75, [("It’s why you trust one video,", 17.085), ("and scroll past another,", 18.745), ("without ever knowing why.", 20.095)]),
    (21.825, 23.030, 36.40, [("Trust isn’t a claim.", 21.825)]),
    (23.475, 25.625, 38.00, [("It’s a hundred decisions nobody sees.", 23.475)]),
    (26.100, 27.385, 41.00, [("We make those decisions.", 26.100)]),
    (27.760, 28.410, 44.55, [("We’re POWER.", 27.760)]),
    (28.950, 30.470, 45.95, [("powerstudios.online", 28.950)]),
]
# music: film = file - 0.40 until the held pause (faded out 19.6-20.1), back on a bar line of the file (23.90) at D4, which puts the final chord (file 47.23) on CHORD
MUS1 = 0.40; MUS1_OUT = (19.55, 20.15); MUS2_FILE = 23.90; MUS2_AT = T['D4']
BREATH_AT = F(452)                   # the recorded inhale sits on the visible inhale (shot frames 36-66 = film 15.0-16.2)
LC0 = 12                             # first clean frame of POWER's edit (after its own glitch intro); film frame 655 shows edit frame 12
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/fonts/CormorantGaramond.ttf', R + '/assets/fonts/CormorantGaramond-Italic.ttf']
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
MI = "minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
# shots: name, file, pre-filter (trim / retime), crop (2.39:1 of the 720p frame), grade. Everything ends 1920x804, 30 fps, one warm low-key look.
SHOTS = [
    ('jog',   GEN + '/jog-wheel.mp4',  'fps=30', '1280:536:0:120', 'eq=gamma=1.06:saturation=0.9,colorbalance=bs=-0.10:bm=-0.07:bh=-0.05:rm=0.05:rs=0.03:gm=-0.05:gs=-0.03'),
    ('eye',   GEN + '/eye.mp4',        'trim=start_frame=74,setpts=PTS-STARTPTS,fps=30', '1280:536:0:92', 'eq=gamma=1.04:saturation=0.9,colorbalance=rm=0.04:bm=-0.06:bs=-0.04'),
    ('blink', GEN + '/eye-blink.mp4',  'fps=30', '1280:536:0:60', 'eq=gamma=1.10:saturation=0.95,colorbalance=bm=-0.02'),
    ('man',   GEN + '/breath.mp4',     'fps=30', '1280:536:0:6', 'eq=gamma=1.13:contrast=1.07:brightness=0.012:saturation=1.0,colorbalance=rm=0.03:bm=-0.04'),
    ('manslow', GEN + '/breath.mp4',   'trim=start_frame=66:end_frame=101,setpts=(PTS-STARTPTS)*4.0,' + MI, '1280:536:0:6', 'eq=gamma=1.13:contrast=1.07:brightness=0.012:saturation=1.0,colorbalance=rm=0.03:bm=-0.04'),
    ('recog', GEN + '/recognition.mp4', 'fps=30', '1280:536:0:10', 'eq=gamma=1.2:contrast=1.08:brightness=0.015:saturation=0.95,colorbalance=rm=0.05:bm=-0.07:bs=-0.05:rs=0.02'),
    ('goose', GEN + '/goosebumps.mp4', 'fps=30', '1280:536:0:92', 'eq=gamma=1.02:saturation=0.92'),
    ('lc',    PORTF + '/level-complex-full.mp4', 'trim=start_frame=12:end_frame=66,setpts=PTS-STARTPTS', '1180:494:50:62', 'eq=saturation=0.94,colorbalance=rm=0.02:bm=-0.04'),
    ('lcslow', PORTF + '/level-complex-full.mp4', 'trim=start_frame=12:end_frame=64,setpts=(PTS-STARTPTS)*2,' + MI, '1180:494:50:62', 'eq=saturation=0.94,colorbalance=rm=0.02:bm=-0.04'),
    ('rawslow', PORTF + '/iman-raw.mp4', 'trim=start_frame=12:end_frame=64,setpts=(PTS-STARTPTS)*2,' + MI, '1280:536:0:40', 'eq=saturation=0.94,colorbalance=rm=0.02:bm=-0.04'),
]
CLACKS = R + '/production/unused.json'
