"""MISSION v2 paths and timing. Heavy intermediates live in /dev/shm/five-mission2 (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-mission2'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
SFX2 = WS + '/POWER-FIVE/sfx2'
STOCK = R + '/assets/stock'
TEXD = R + '/assets/tex'
THREE = WS + '/videos/era-ai/level-one/assets/vendor/three-pkg'
MUSIC = R + '/assets/music'
FPS = 30
BEAT = 60 / 108.0                  # "Night Drive" (1000 Handz), 108 BPM
D = round(75.5 * BEAT, 3)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
CUES = R + '/production/cues2.json'
