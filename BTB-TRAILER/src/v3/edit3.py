"""v3 = v2 with a new ending (moving footage, BTB logo + Subscribe, "Powered by POWER" lockup with the live liquid-glass mark)
and three caption onsets pinned to the waveform. Everything before the button is v2 (src/v2/edit2.py)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v2'))
from edit2 import *
PROD = os.path.join(R, 'production/v3'); A2 = SHM + '/a3/'
# word onsets read off the 20 ms envelope of the source (seconds in the source file): the captions for these three were landing late
ONSET = {'risk': {'business': 2222.56}, 'boot': {'Bootstrap': 944.99}, 'heart': {'And': 1823.43}}
POWER_URL = 'powerstudios.online'
GLASS = dict(form0=0.35, form1=1.75, set1=2.45, sw0=2.35, sw1=3.20, loop=1.6)      # seconds after the lockup starts
HOLD = 2.9                                                                           # lockup hold after the glass has settled
