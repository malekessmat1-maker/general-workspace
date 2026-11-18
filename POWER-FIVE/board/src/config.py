"""DEPARTURES (board) paths and timing. Heavy intermediates live in /dev/shm/five-board (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-board'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
THREE = WS + '/videos/era-ai/level-one/assets/vendor/three-pkg'
MUSIC = R + '/assets/music/Fast_Talkin.mp3'
FPS = 30
BEAT = 0.4285; PH = 0.0255          # "Fast Talkin", 140.02 BPM, first beat 0.0255 s into the file (measured by analyze.py)
D = round(PH + 91 * BEAT, 3)         # 39.02 s
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/fonts/BarlowCondensed-SemiBold.ttf', R + '/assets/fonts/BarlowCondensed-Medium.ttf', THREE + '/build/three.module.min.js']
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
CLACKS = R + '/production/clacks.json'
