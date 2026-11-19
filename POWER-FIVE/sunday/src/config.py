"""POWER-FIVE / sunday "TAKE YOUR SUNDAY BACK". Paths and the timeline. Heavy intermediates in /dev/shm/five-sunday (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-sunday'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
VO = R + '/production/vo/VO.mp3'
MUSIC = R + '/production/audio/music_sunday.mp3'
FPS = 30
MUS0 = 0.09                       # "12 Mornings": 60.0 BPM, beat 1.0 s, bars 4.0 s from 0.09 s in the file; film 0 = its first beat, every sentence starts on a beat
D = 37.0
# voice-over: (source in, source out, film time, subtitle). Words untouched; only the pauses between sentences are longer.
VOSEG = [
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
EXTRA = []; LINKS = [SHM + '/frames']; CUES = R + '/production/cues.json'; CLACKS = R + '/production/unused.json'
LCC = 'crop=1152:648:90:65'       # POWER's finished edit: inside its own corner brackets, clear of the burned-in name (top left); front shot and b-roll only, so the backdrop sign is never in frame
SHOTS = [('lcF', 'level-complex', 0.3, 2.3, 'null', LCC, '640:360'), ('lcP', 'level-complex', 3.0, 4.3, 'null', LCC, '640:360')]
