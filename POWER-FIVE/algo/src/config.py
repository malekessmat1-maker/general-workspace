"""ALGO paths and timing. Heavy intermediates live in /dev/shm/five-algo (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-algo'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
THREE = WS + '/videos/era-ai/level-one/assets/vendor/three-pkg'
MUSIC = R + '/assets/music'
FPS = 30
BEAT = 0.469                       # "EDM Detection Mode", 127.93 BPM, beats at 0.469 k in the source
D = round(80 * BEAT + 0.6, 2)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/JetBrainsMono.ttf', THREE + '/build/three.module.min.js']
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
