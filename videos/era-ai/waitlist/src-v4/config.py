"""ERA AI waitlist film "UNLOCKED" v4: paths, timeline, VO placement. v4 work lives in WORK; v3 work (footage frame sequences, Kling clips) is
reused read-only from WORK3, v1 assets (voice takes, music, Higgsfield media, fonts) from WORK1. Everything on disk (survives restarts)."""
import os, glob
SRC = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(SRC)                                   # videos/era-ai/waitlist
WS = os.path.abspath(FILM + '/../../..')                      # repo root
WORK = '/home/user/tools/era-v4-work'
WORK3 = '/home/user/tools/era-v3-work'                         # v3 work dir (read-only here): footage frames, Kling clips
WORK1 = '/home/user/tools/era-waitlist-work'                 # v1 work dir (read-only here)
KLING = WORK3 + '/kling'                                       # fresh 1080p Kling clips dropped by the lead (README.txt)
BLENDER = '/home/user/tools/blender/blender-4.5.17-linux-x64/blender'
FOOT = WS + '/videos/era-ai/concepts/_footage'
GEN = WORK1 + '/gen'
SFX1 = WS + '/POWER-MEANING/production/sfx-gen'
SFX2 = WS + '/POWER-FIVE/sfx2'
MUSIC = WORK1 + '/music/energetic-upbeat-electronic-dance.mp3'
MUSIC_DROP = 18.808                                           # the track's drop (beat 39 of a 126.05 BPM grid, phase 0.244 s)
BEAT = 60 / 126.05
FPS = 30
D = 51.0
FILM0_IN_TRACK = MUSIC_DROP - 2.0                             # the drop lands on the SMASH at film 2.0 s
B = lambda n: round(2.0 + n * BEAT, 4)                        # film time of beat n (beat 0 = the smash)
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
CUES = WORK + '/cues.json'
# footage -> JPG sequences at 30 fps: name, [(file, trim in, trim out, speed), ... first existing file wins], max size (w:h box).
# The Kling clips (1080p/720p, 24 fps) replace v1 media; prep.py conforms 24 -> 30 fps with motion-compensated interpolation (no speed change
# unless `speed` says so) and records which file was used. The v1 equivalents stand in if a Kling file is missing.
K = lambda n: KLING + '/' + n
CLIPS = [
    ('hero9', [(K('jelly9.mp4'), 0, 5.0, 1.0), (GEN + '/vid9.mp4', 0, 4.04, 1.0)], '1080:1920'),
    ('hero16', [(K('jelly16.mp4'), 0, 3.0, .70), (GEN + '/vid16.mp4', 0, 4.04, 1.0)], '1920:1080'),   # jelly16: usable 0-3.0 s only (it leaves frame)
    ('paint', [(K('paint9.mp4'), 1.2, 5.04, 1.0), (GEN + '/surf.mp4', 0, 3.04, 1.0)], '720:1280'),      # splash peaks 3-5 s
    ('skate', [(K('skate9.mp4'), 1.3, 5.04, 1.0), (GEN + '/surf.mp4', 0, 3.04, 1.0)], '720:1280'),      # take-off 1.8 s, airborne 2.2-5 s
    ('podcast', [(K('podcast16.mp4'), 0, 5.04, 1.0), (FOOT + '/f00-raw-slow.mp4', 0, 3.4, 1.0)], '1280:720'),
    ('surf', [(GEN + '/surf.mp4', 0, 3.04, 1.0)], '720:1280'),
    ('raw', [(FOOT + '/f00-raw-slow.mp4', 0, 3.4, 1.0)], '1280:720'),
    ('graded', [(FOOT + '/f01-graded.mp4', 0, 1.3, 1.0)], '1280:720'),
    ('rawwipe', [(FOOT + '/f02-rawwipe.mp4', 0, 3.1, 1.0)], '1280:720'),
    ('looks', [(FOOT + '/f03-looks.mp4', 0, 5.3, 1.0)], '1280:720'),
    ('askedit', [(FOOT + '/f04-askedit.mp4', 0, 6.2, 1.0)], '1280:720'),
    ('tiktok', [(FOOT + '/f07-tiktok.mp4', 0, 2.6, 1.0)], '540:962'),
    ('neon', [(FOOT + '/f09-neon.mp4', 0, 3.4, 1.0)], '960:540'),
    ('mono', [(FOOT + '/f10-mono.mp4', 0, 3.0, 1.0)], '960:540'),
]
# voice-over placement: line id -> film time of the take's first speech sample (each line lands on its scene's visual change)
VOAT = {'l0': 0.32, 'l1': B(4) + 0.25, 'l2': B(13) + 0.08, 'l3': B(22) + 0.2, 'l4': B(38) + 0.3, 'l5a': B(50) + 0.12, 'l5b': B(55) + 0.1,
        'l6': B(60) + 0.2, 'l7': B(72) + 0.05, 'l8': B(84) + 0.25}
EN = {'l5a': 'Same voice. Any language.', 'l5b': 'The same voice, in any language.'}
VOGAIN = {}                                                   # per-line gain trims (dB) after measurement
PICK_OVERRIDE = {'l5b': 'l5b_2.wav', 'l6': 'l6_2.wav'}       # l5b_0/1 carry a long noisy tail after the line; l6_2 has the tightest pause
CAP_SAFETY = 0.04                                             # captions appear at least this long after the measured onset
