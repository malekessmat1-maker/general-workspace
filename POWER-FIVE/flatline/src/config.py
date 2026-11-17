"""Paths. Heavy intermediates live in /dev/shm/five-flatline (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-flatline'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
MUSIC = R + '/assets/music'
FPS = 30; D = 34.0
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/fonts/PlexMono-Medium.ttf', R + '/assets/fonts/PlexMono-Bold.ttf']      # copied next to page.html
LINKS = [SHM + '/frames']                                                                       # symlinked into the site
