"""Paths. Heavy intermediates live in /dev/shm/five-museum (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-museum'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
THREE = WS + '/videos/era-ai/level-one/assets/vendor/three-pkg'
MUSIC = R + '/assets/music'
FPS = 30
BEAT = 0.469                                   # "Lobby Time", 127.93 BPM
BAR = 2.8                                      # Gymnopedie No. 1 slowed from 2.34 s to 2.8 s per bar: one exhibit per bar
A0 = 2.9; W = 1.1                              # first glide starts; glide length
DOOR = A0 + 6 * BAR; TD = 3.2; TW = DOOR + TD  # door move start, its length, arrival in the POWER wing
TC = DOOR + 0.575 * TD                          # the camera crosses the threshold: music changes here
D = round(TC + 35 * BEAT, 2)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/fonts/Cormorant.ttf', R + '/assets/fonts/Cormorant-Italic.ttf', THREE + '/build/three.module.min.js', THREE + '/examples/jsm/objects/Reflector.js']
LINKS = [SHM + '/frames']
