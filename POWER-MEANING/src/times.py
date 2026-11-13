"""Picture keyframes shared by score and SFX (mirrors the constants in src/film.js)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R
C = json.load(open(R + '/production/cues.json')); D = C['D']
def P(n): return C['P'][n - 1]
def on(n, j): return P(n)['words'][j]['show']
CUT, T0 = C['CUT'], C['T0']; GLITCH = CUT - 6 / 30; WALL0 = P(2)['s']; SAME = [on(3, 0), on(4, 0), on(5, 0)]
TA = P(11)['s']; TS = on(12, 1) + .04; TB = P(13)['e'] + .05; TZ = TB + 1.5; TC = P(15)['s'] - .12; KIN = P(16)['s']; LOGO = P(24)['s'] - .62
import os
from config import SHM
SUB = os.path.isfile(SHM + '/gen/subway.mp4'); GOO = os.path.isfile(SHM + '/gen/goosebumps.mp4'); TB = P(13)['e'] + (.40 if GOO else .05); TZ = TB + 1.5; W0 = WALL0 + 1.42 if SUB else WALL0; TE = P(13)['s'] - .05; TF0 = TA - .44; LBEND = TB + .42 + 11 * .085
