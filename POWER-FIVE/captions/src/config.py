"""[VIEWER THINKING] (captions) paths and timing. Heavy intermediates live in /dev/shm/five-captions (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-captions'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
MUSIC = R + '/assets/music/Rollin_at_5.mp3'
FPS = 30
BEAT = 0.5715; PH = 0.019            # "Rollin at 5", 104.99 BPM, first beat 0.019 s into the file (measured by analyze.py)
T2 = 17.2                            # part 2 (the edit) starts on a bar line
TT = T2 - 4 * BEAT                   # the turn: music enters
TC = T2 + 24 * BEAT                  # close
D = round(TC + 15 * BEAT, 3)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = []
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
CLACKS = R + '/production/unused.json'
# edit shots: name, source, in-point, seconds, crop (every crop keeps the burned-in name strip, the timecode and the backdrop sign out of frame)
SHOTS = [('raw', 'iman-raw', 0.0, 11.5, '960:402:40:60'), ('A', 'level-complex', 0.42, 2.0, '1180:494:50:62'), ('C', 'level-complex', 5.0, 1.5, '960:402:40:64'), ('B', 'level-complex', 3.0, 2.0, '1200:502:40:70'),
         ('D', 'level-complex', 8.5, 0.9, '1200:502:40:100'), ('E', 'level-complex', 10.0, 2.0, '880:368:40:80'), ('G', 'iman-edit', 2.9, 2.0, '960:402:40:64')]
