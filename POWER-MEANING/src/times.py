"""Picture keyframes shared by score, SFX and mix (mirrors the constants in src/film.js)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM
C = json.load(open(R + '/production/cues.json')); D = C['D']
def P(n): return C['P'][n - 1]
def on(n, j): return P(n)['words'][j]['show']
def X(k): return C['X'][k]
def has(k): return os.path.isfile(f'{SHM}/gen/{k}.mp4')
CUT, T0 = C['CUT'], C['T0']; CLICK = CUT - 2 / 30; WALL0 = P(2)['s']; SAME = [on(3, 0), on(4, 0), on(5, 0)]
SUB = has('subway'); W0 = WALL0 + 1.42 if SUB else WALL0
TA = P(11)['s']; TF0 = TA - .44; TS = P(12)['s'] + .05; TWR = on(12, 5) - .02; TE = P(13)['s'] - .05; TGO = on(13, 5)
X0 = X('A1')['s'] - .05; E1 = X('A2')['s'] - .02; SH = [X('A3')['s'] - .03, X('A4')['s'] - .03, X('A5')['s'] - .03]
TB = X('A5')['e'] + .5; LBEND = TB + .42 + 11 * .085; TZ = LBEND + .15
R0 = P(15)['s'] - .06; R1 = R0 + .9; KIN = P(16)['s']; LOGO = P(24)['s'] - .62
BT0 = X('B1')['s'] - .4; BT1 = X('B2')['s'] - .04; HOOK = X('B2')['words'][2]['show']
