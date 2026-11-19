#!/usr/bin/env python3
"""Timing of UNBOXING YOUR NEXT VIDEO (seconds). Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = dict(FPS=30, D=39.9,
  m1=0.0, m2=1.3, m3=2.6, open=3.9, tear0=4.0, tear1=4.7, lid0=4.8, lid1=6.1, lid2=7.2,
  items=dict(  # vis: visible in the box from; l0-l1 lift to camera; a: its own action; v0-v1 set down beside the box; r0-r1 return into the box
    card=dict(vis=0, l0=7.2, l1=7.85, a0=8.85, a1=9.3, v0=10.9, v1=11.5, r0=33.05, r1=33.6),
    slab=dict(vis=0, l0=11.6, l1=12.4, a0=13.9, a1=15.1, v0=15.1, v1=15.75, r0=32.85, r1=33.4),
    vert=dict(vis=11.6, l0=15.5, l1=16.1, a0=16.1, a1=16.1, v0=17.5, v1=18.1, r0=32.7, r1=33.25),
    hooks=dict(vis=15.5, l0=17.9, l1=18.4, a0=18.4, a1=19.0, v0=20.2, v1=20.8, r0=32.55, r1=33.1),
    plan=dict(vis=17.9, l0=20.6, l1=21.1, a0=21.2, a1=21.75, v0=23.0, v1=23.6, r0=32.4, r1=32.95),
    env=dict(vis=20.6, l0=23.4, l1=23.9, a0=24.0, a1=24.9, v0=26.3, v1=26.9, r0=32.25, r1=32.8)),
  tissue0=10.9, tissue1=11.75, tissueR0=33.2, tissueR1=33.7,
  base0=26.5, base1=27.3, flat0=28.3, flat1=29.4, flatTitle=29.3, ret0=32.2,
  lidR0=33.45, lidR1=34.45, label0=34.7, label1=35.1, end0=37.3, end1=37.8)
json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'], 'frames', round(C['D'] * 30))
