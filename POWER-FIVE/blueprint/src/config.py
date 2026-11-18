"""BLUEPRINT paths and timing. Heavy intermediates live in /dev/shm/five-blueprint (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-blueprint'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
MUSIC = R + '/assets/music'
FPS = 30
BEAT = 0.622                       # "Plucky Daisy", 96.46 BPM, beats at 0.549 + 0.622 k in the source
D = round(62 * BEAT + 0.5, 2)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/fonts/' + f for f in ('OldStandard-Regular.ttf', 'OldStandard-Bold.ttf', 'OldStandard-Italic.ttf', 'ArchitectsDaughter.ttf')]
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
