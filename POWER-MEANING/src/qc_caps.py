#!/usr/bin/env python3
"""Caption timing check: for every timed on-screen word, the first rendered frame that drew it (logged by the renderer) vs its spoken onset on the film timeline."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L = json.load(open(f'{R}/production/caption_log_{sys.argv[1]}.json')); C = json.load(open(R + '/production/cues.json'))
exp = sum(len(p['words']) for p in C['P']) + sum(len(p['words']) for p in C.get('X', {}).values()); rows = sorted(((v['first'] - v['onset']) * 1000, k, v) for k, v in L.items())
early = [r for r in rows if r[0] < -0.5]
print(f"{len(rows)} timed words drawn (script has {exp}); early: {len(early)}; min {rows[0][0]:.0f} ms ({rows[0][1]}), max {rows[-1][0]:.0f} ms ({rows[-1][1]}), mean {sum(r[0] for r in rows)/len(rows):.0f} ms")
if '-v' in sys.argv:
    for d, k, v in sorted(rows, key=lambda r: r[2]['onset']): print(f"  {k:28s} onset {v['onset']:.3f}  on screen {v['first']:.3f}  {d:+.0f} ms")
for r in early: print('  EARLY', r[1], round(r[0]))
