#!/usr/bin/env python3
"""src/cues.json (the single cue sheet, frames @60) -> src/cues.gen.js (window.POWER_CUES) for the composition."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
d = json.load(open(os.path.join(R, 'src/cues.json')))
assert d['total_frames'] == 2700 and d['fps'] == 60
open(os.path.join(R, 'src/cues.gen.js'), 'w').write('// generated from src/cues.json by src/tools/build_cues.py; edit the JSON, not this file\nwindow.POWER_CUES = ' + json.dumps(d) + ';\n')
print('cues ok:', len(d['cues']), 'cues,', len(d['sfx_events']), 'sfx events')
