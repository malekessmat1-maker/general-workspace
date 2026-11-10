"""Single source of truth for the cut: every dialogue clip with its source in/out (seconds in the source file), speaker,
verbatim caption words and where it sits on the trailer timeline. Everything else (prep, audio, composition, SFX) reads this."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHM = '/dev/shm/btb'
EP = SHM + '/ep1.mp4'
INTRO = SHM + '/intro.mp4'
PACK = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'))
FPS = 30
# name: src, in, out (source seconds, cut in the silence beside the first/last word), cam
CLIPS = {
 'risk':  dict(src='ep', cam='guest', **{'in': 2222.50, 'out': 2224.56}),
 'lose':  dict(src='ep', cam='guest', **{'in': 1335.20, 'out': 1337.14}),
 'job':   dict(src='ep', cam='guest', **{'in': 1803.96, 'out': 1807.00}),
 'study': dict(src='intro', cam='jana', **{'in': 1.26, 'out': 10.50}),
 'ask':   dict(src='intro', cam='jana', **{'in': 43.52, 'out': 49.92}),
 'laugh': dict(src='ep', cam='guest', **{'in': 1044.20, 'out': 1046.15}),
 'biz':   dict(src='ep', cam='guest', **{'in': 741.13, 'out': 746.52}),
 'finq':  dict(src='ep', cam='host', **{'in': 997.16, 'out': 999.66}),
 'boot':  dict(src='ep', cam='guest', **{'in': 943.70, 'out': 947.74}),
 'inv':   dict(src='ep', cam='guest', **{'in': 1162.18, 'out': 1165.60}),
 'heart': dict(src='ep', cam='guest', **{'in': 1823.34, 'out': 1826.86}),
 'gave':  dict(src='ep', cam='guest', **{'in': 1828.96, 'out': 1831.44}),
 'start': dict(src='ep', cam='guest', **{'in': 2252.24, 'out': 2254.04}),
 'notjust': dict(src='intro', cam='jana', **{'in': 36.22, 'out': 43.22}),
 'student': dict(src='intro', cam='jana', **{'in': 23.46, 'out': 25.42}),
 'welcome': dict(src='intro', cam='jana', **{'in': 25.80, 'out': 27.46}),
}
