"""MUSEUM v2 paths and timing. Heavy intermediates live in /dev/shm/five-museum2 (RAM disk, wiped on restart; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/../..')
SHM = '/dev/shm/five-museum2'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
THREE = WS + '/videos/era-ai/level-one/assets/vendor/three-pkg'
MUSIC = R + '/assets/music'
FPS = 30
BEAT = 0.469                       # "Lobby Time", 127.93 BPM
GB = 0.78                          # Gymnopedie No. 1 as recorded: 0.78 s per beat (bar 2.34 s). No time-stretch in v2.
P = 4 * GB                         # one exhibit every four piano beats (3.12 s): 0.7 s glide + 2.42 s frontal
G = 0.7; A0 = 2.0                  # glide length; first glide starts (title holds until then)
DOOR = A0 + 5 * P; TURN = 0.7; HOLD = 1.5
TC = DOOR + TURN + HOLD + 0.5      # the camera crosses the threshold: the music drops here
TW = TC + 0.5
D = round(TC + 40 * BEAT, 2)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [R + '/assets/fonts/Cormorant.ttf', R + '/assets/fonts/Cormorant-Italic.ttf', THREE + '/build/three.module.min.js', THREE + '/examples/jsm/objects/Reflector.js']
LINKS = [SHM + '/frames']
CUES = R + '/production/cues2.json'
