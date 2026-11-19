"""ATTENTION PRO (POWER keynote parody): paths and timing. Heavy intermediates live in /dev/shm/keynote (RAM disk; render.sh rebuilds everything from disk)."""
import os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.abspath(R + '/..')
SHM = '/dev/shm/keynote'
PORTF = WS + '/POWER-LAUNCH-FILM/assets/portfolio'
SFX = WS + '/POWER-MEANING/production/sfx-gen'
FONT = WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf'
THREE = WS + '/POWER-LAUNCH-FILM/assets/vendor/three.module.min.js'
MUSIC = R + '/production/audio/music_keynote.mp3'
VO = R + '/production/vo/VO.mp3'
WORDS = R + '/production/words.json'
FPS = 30
BEAT = 0.5                      # music_keynote.mp3: 120 BPM, kicks on exact half seconds (measured -8 ms), bars every 2 s
# music map (file time): intro 0-8, groove 8-14, break 14-16 (riser at 15), full 16-30, fill 31-32, lift 32-46, kickless build 46-48, final hit 48.0 + ring-out
# film time == music time until the cut to black at 38.0; the build (file 46.0) returns on the wipe and the final hit lands on the end card
T_BLACK = 38.0; T_WIPE = 42.0; T_END = 44.0; D = 46.8
MUS_BUILD = 46.0
# voice-over phrases: (first word index, original cut-in, film time of the phrase's first word onset). Cuts sit in the silences between phrases.
# word indices refer to production/words.json (faster-whisper small.en, onsets refined on the waveform)
PHRASES = [  # name, i0, i1 (exclusive), anchor word index, film time of the anchor word's onset
    ('open', 0, 16, 15, 8.0),        # "Good morning. Today ... love. This is Attention. Pro."  ("Pro." on the drum entry at 8.0)
    ('best', 16, 25, 16, 10.0),      # "It's the best video you'll never have to edit."
    ('hook', 25, 37, 25, 12.6),      # "It starts with an all-new hook, rewritten up to thirty times."  (ends just before the bar at 16.0)
    ('zero', 37, 40, 37, 17.1),
    ('caps', 40, 44, 40, 19.1),
    ('m3d', 44, 49, 44, 21.1),
    ('sizes', 49, 58, 55, 30.0),     # "And it comes in two sizes. Long. And short."  ("Long." on the bar at 30.0)
    ('hero', 58, 65, 58, 32.0),      # "Attention Pro. First edit in twenty-four hours."  (the music's lift)
    ('avail', 65, 70, 65, 35.0),
    ('omt', 70, 75, 70, 38.6),       # "Oh. And one more thing."  (0.6 s of black and near-silence first)
    ('yours', 75, 78, 75, 40.5),     # "It's your footage."
]
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
EXTRA = [THREE, WS + '/POWER-LOGOS/POWER-mark-white-transparent.svg']
LINKS = [SHM + '/frames']
CUES = R + '/production/cues.json'
CLACKS = R + '/production/statements.json'
# slab reels: name, [(source, in, seconds, crop)], output size. Crops keep the burned-in name strip (top-left of level-complex), its timecode and the backdrop sign out of frame.
F = '1120:630:80:64'; S = '960:540:40:64'
REELS = [
    ('W', [('level-complex', 0.3, 1.87, F), ('level-complex', 4.83, 1.47, S), ('level-complex', 6.8, 1.2, S)], '960:540'),   # 57 + 44 + 36 frames; the second part starts after the edit's white flash at 4.6-4.8 s; the front shot ends before the cut to the side angle (frame 58 on), whose wide crop would show the backdrop sign; the edit's own white flash transitions (around 3.0 s and 8.5 s) are left out
    ('R', [('iman-raw', 0.3, 1.87, F)], '960:540'),          # the same front shot, raw: 56 frames, all before its cut to the side angle
    ('T', [('luke-edit', 0.0, 9.0, '720:1280:0:0')], '540:960'),
]
