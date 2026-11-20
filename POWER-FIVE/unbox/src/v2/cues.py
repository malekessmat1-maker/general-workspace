#!/usr/bin/env python3
"""Timing of UNBOXING YOUR NEXT VIDEO (seconds). Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
C = dict(FPS=30, D=40.0,
  m1=0.0, m2=1.3, m3=2.6, open=3.9, tear0=4.0, tear1=4.7, lid0=4.8, lid1=6.1, lid2=7.0,
  items=dict(  # vis: visible in the box from; l0-l1 lift to camera; a: its own action; v0-v1 set down beside the box; r0-r1 return into the box
    card=dict(vis=0, l0=7.0, l1=7.65, a0=8.65, a1=9.1, v0=10.7, v1=11.3, r0=31.85, r1=32.4),
    slab=dict(vis=0, l0=11.4, l1=12.2, a0=13.7, a1=14.7, v0=14.7, v1=15.35, r0=31.68, r1=32.23),
    vert=dict(vis=11.4, l0=15.1, l1=15.7, a0=15.7, a1=15.7, v0=17.1, v1=17.7, r0=31.56, r1=32.11),
    hooks=dict(vis=15.1, l0=17.5, l1=18.0, a0=18.0, a1=18.6, v0=19.8, v1=20.4, r0=31.44, r1=31.99),
    plan=dict(vis=17.5, l0=20.2, l1=20.7, a0=20.8, a1=21.35, v0=22.6, v1=23.2, r0=31.32, r1=31.87),
    env=dict(vis=20.2, l0=23.0, l1=23.5, a0=23.6, a1=24.5, v0=25.9, v1=26.5, r0=31.2, r1=31.75)),
  tissue0=10.7, tissue1=11.55, tissueR0=32.0, tissueR1=32.5,
  base0=26.1, base1=26.9, flat0=27.6, flat1=28.7, flatTitle=28.6, ret0=31.15,
  lidR0=32.25, lidR1=33.2, label0=33.3, label1=33.65, end0=37.2, end1=37.6)   # the shipping label reads for 3.55 s; the end card is complete at 37.85 s and holds 2.15 s
json.dump(C, open(R + '/production/cues_v2.json', 'w'), indent=1)
if __name__ == '__main__': print('D', C['D'], 'frames', round(C['D'] * 30))
