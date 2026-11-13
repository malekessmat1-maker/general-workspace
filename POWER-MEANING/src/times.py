"""Picture keyframes shared by score and SFX (mirrors the constants in src/film.js)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R
C = json.load(open(R + '/production/cues.json')); D = C['D']
def P(n): return C['P'][n - 1]
def on(n, j): return P(n)['words'][j]['show']
CUT, T0 = C['CUT'], C['T0']; GLITCH = CUT - 4 / 30; WALL0 = P(2)['s']; SAME = [on(3, 0), on(4, 0), on(5, 0)]
TA = P(11)['s']; TS = on(12, 1) + .3; TB = P(13)['s'] - .1; TZ = P(13)['e'] + .12; TC = P(14)['s'] - .12; KIN = P(16)['s']; LOGO = P(24)['s'] - .62
