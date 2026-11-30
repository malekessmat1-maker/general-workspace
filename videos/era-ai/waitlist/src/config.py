"""ERA AI waitlist film "UNLOCKED": paths, timeline, VO placement. Everything heavy lives in WORK (on disk, survives restarts)."""
import os, glob
SRC = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(SRC)                                   # videos/era-ai/waitlist
WS = os.path.abspath(FILM + '/../../..')                      # repo root
WORK = '/home/user/tools/era-waitlist-work'
FOOT = WS + '/videos/era-ai/concepts/_footage'
GEN = WORK + '/gen'
SFX1 = WS + '/POWER-MEANING/production/sfx-gen'
SFX2 = WS + '/POWER-FIVE/sfx2'
MUSIC = WORK + '/music/energetic-upbeat-electronic-dance.mp3'
MUSIC_DROP = 18.808                                           # the track's drop (beat 39 of a 126.05 BPM grid, phase 0.244 s)
BEAT = 60 / 126.05
FPS = 30
D = 51.0
FILM0_IN_TRACK = MUSIC_DROP - 2.0                             # the drop lands on the SMASH at film 2.0 s
B = lambda n: round(2.0 + n * BEAT, 4)                        # film time of beat n (beat 0 = the smash)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
CUES = WORK + '/cues.json'
# footage -> JPG sequences at 30 fps: name, file, trim in, trim out, speed, max size (w:h box)
CLIPS = [
    ('hero9', GEN + '/vid9.mp4', 0, 4.04, 1.0, '1080:1920'),
    ('hero16', GEN + '/vid16.mp4', 0, 4.04, 1.0, '1920:1080'),
    ('surf', GEN + '/surf.mp4', 0, 3.04, 1.0, '720:1280'),
    ('raw', FOOT + '/f00-raw-slow.mp4', 0, 3.4, 1.0, '1280:720'),
    ('graded', FOOT + '/f01-graded.mp4', 0, 1.3, 1.0, '1280:720'),
    ('rawwipe', FOOT + '/f02-rawwipe.mp4', 0, 3.1, 1.0, '1280:720'),
    ('looks', FOOT + '/f03-looks.mp4', 0, 5.3, 1.0, '1280:720'),
    ('askedit', FOOT + '/f04-askedit.mp4', 0, 6.2, 1.0, '1280:720'),
    ('tiktok', FOOT + '/f07-tiktok.mp4', 0, 2.6, 1.0, '540:962'),
    ('neon', FOOT + '/f09-neon.mp4', 0, 3.4, 1.0, '960:540'),
    ('mono', FOOT + '/f10-mono.mp4', 0, 3.0, 1.0, '960:540'),
]
# voice-over placement: line id -> film time of the take's first speech sample (each line lands on its scene's visual change)
VOAT = {'l0': 0.32, 'l1': B(4) + 0.25, 'l2': B(13) + 0.08, 'l3': B(22) + 0.2, 'l4': B(38) + 0.3, 'l5a': B(50) + 0.12, 'l5b': B(55) + 0.1,
        'l6': B(60) + 0.2, 'l7': B(72) + 0.05, 'l8': B(84) + 0.25}
EN = {'l5a': 'Same voice. Any language.', 'l5b': 'The same voice, in any language.'}
VOGAIN = {}                                                   # per-line gain trims (dB) after measurement
PICK_OVERRIDE = {'l5b': 'l5b_2.wav', 'l6': 'l6_2.wav'}       # l5b_0/1 carry a long noisy tail after the line; l6_2 has the tightest pause
CAP_SAFETY = 0.04                                             # captions appear at least this long after the measured onset
