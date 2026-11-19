"""MISSION paths and timing. Heavy intermediates live in /dev/shm/five-mission (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-mission'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
THREE = WS + '/videos/era-ai/level-one/assets/vendor/three-pkg'
MUSIC = R + '/assets/music'
FPS = 30
BEAT = 60 / 108.0                  # "Night Drive" (1000 Handz), 108 BPM
D = round(71 * BEAT, 3)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/Anton-400.ttf', R + '/assets/BarlowCondensed-600.ttf', R + '/assets/BarlowCondensed-700.ttf', R + '/assets/Bungee-400.ttf'] + [THREE + '/build/three.module.min.js', R + '/src/world.js']
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
