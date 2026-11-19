"""POWER-FIVE / day24 "24 HOURS". Paths and the timeline. Heavy intermediates in /dev/shm/five-day24 (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-day24'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
VO = R + '/production/vo/VO.mp3'
MUSIC = R + '/production/audio/music_day24.mp3'
FPS = 30
BEAT = 0.48                       # "What Does Anybody Know About Anything": 125.0 BPM, bar lines in the file at 0.052 + 1.92 k
MUS0 = 0.052 + 1.92               # film 0 = the track's second bar line; its rests fall at film 3.84, 11.52, 19.20, 26.88, 34.56 and the lift at 28.80
B = lambda n: round(n * BEAT, 4)
D = B(82)                         # 39.36 s
# voice-over: (source in, source out, film time, subtitle). Words untouched; only the pauses between sentences are longer. Every sentence starts on a beat.
VOSEG = [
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
EXTRA = []; LINKS = [SHM + '/frames']; CUES = R + '/production/cues.json'; CLACKS = R + '/production/unused.json'
MI = "minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,setpts=2*PTS,fps=30"
LCC = 'crop=1152:648:90:65'       # POWER's finished edit: inside its own corner brackets, clear of the burned-in name (top left)
SIDE = 'crop=972:547:26:86'       # side-angle shots: clear of the backdrop sign on the right
# shots: name, file, trim (s), pre-filter, crop, output size
SHOTS = [
    ('rawF', 'iman-raw', 0, 2.3, MI, 'null', '960:540'), ('editF', 'iman-edit', 0, 2.3, MI, 'null', '960:540'),
    ('rawS', 'iman-raw', 2.4, 12, 'null', SIDE, '960:540'),
    ('lcF', 'level-complex', 0.3, 2.3, 'null', LCC, '960:540'), ('lcP', 'level-complex', 3.0, 4.3, 'null', LCC, '960:540'),
    ('lc3', 'level-complex', 8.7, 9.5, MI, LCC, '960:540'),
]
