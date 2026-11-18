"""The stems that picture and sound share, so every waveform drawn on screen is the real soundtrack: the placed voice-over, the recorded inhale, the audio of POWER's own edit."""
import numpy as np
from config import *; from audiolib import *
def vo_track():
    v = load(VO); x = np.zeros((int(D * SR), 2))
    for a, b, at, _ in VOSEG:
        s = fade(cut(v, a - .04, b + .12), .02, .1); i = int(round((at - .04) * SR)); x[i:i + len(s)] += s
    return x
def breath():                                   # the recorded gasp, slowed (resampled, so lower and longer) and softened into a calm inhale
    g = load(SFX + '/gasp.mp3')[:int(.5 * SR)]; g = pitch(g, 0.42); g = filt(filt(g, 'low', 2600, 2), 'high', 250, 2)
    n = len(g); env = np.sin(np.linspace(0, np.pi, n)) ** 1.3; return g * env[:, None] * db(-13), BREATH_AT
def clip():                                     # POWER's edit, its own sound, from edit frame LC0 for 1.7 s
    c = load(PORTF + '/level-complex-full.mp4'); return fade(cut(c, LC0 / 30, LC0 / 30 + 1.72), .03, .12), T['D4']
