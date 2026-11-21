#!/usr/bin/env python3
"""Timing for POWER-EXPLAIN "This video is unedited.". Film time in seconds. Music: "Ten out of Ten" (Ketsa, 120.00 BPM).
Film t plays track t + OFF (OFF = 1.05 s), so track beats (0.05 + 0.5k s) fall on every whole and half film second and track bar lines
(0.05 + 2k s) on odd film seconds: music enters 5.0 (bar), drums 7.0 (track 8.05), break 31.0 (track 32.05), heavy section 39.0 (track 40.05).
At the end card (53.0) the music splices to the track's own outro bar line (152.05 s). Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30; D = 57.5
T = dict(
    hookL2=1.5, curIn=2.4, grab=3.6, drop=5.0, wipe=0.33, dot=5.5, drums=7.0, who3=9.0,
    s1=11.0, sel=11.5, dele=12.0, type0=12.1, type1=13.4, s1ok=13.5, s1lab=12.3,
    s2=16.0, s2yt=16.4, s2cut=17.5, s2grade=18.0, s2sound=18.5, s2lab=18.5,
    s3=21.0, s3turn=0.75, s3caps=22.5, s3w=21.8, s3lab=23.0,
    s4=26.0, s4mark=26.5, s4sub=27.0, s4click=27.5, s4stream=28.0, s4alert=28.5, s4end=29.0, s4lab=28.0,
    s5=31.0, s5var=32.0, s5fill=33.5, s5pick=33.0, s5lab=32.0,
    s6=35.0, s6posted=35.5, s6sched=36.0, s6queue=36.5, s6phones=37.0, s6lab=35.5,
    how=39.0, h=[39.0, 40.5, 42.0, 43.5],
    mis=45.0, misW0=45.5, misStep=0.18, misHi=50.4,
    end=53.0, endCur=53.9, endClick=54.5)
PCT = [[5.0, 10], [13.5, 20], [17.5, 25], [18.0, 30], [18.5, 35], [21.75, 42], [22.5, 50], [26.0, 58], [26.5, 65], [33.0, 78],
       [35.5, 85], [37.0, 90], [39.0, 92], [40.5, 94], [42.0, 96], [43.5, 98], [45.0, 100]]
# "+ X" chips beside the EDIT bar: [[t, label], ...], visible until 'until'
CHIPS = [dict(items=[[5.0, 'COLOUR'], [5.5, 'TYPE'], [6.0, 'MUSIC']], until=10.6),
         dict(items=[[13.5, 'SCRIPT']], until=15.8),
         dict(items=[[17.5, 'CUT'], [18.0, 'GRADE'], [18.5, 'SOUND']], until=20.8),
         dict(items=[[21.75, '9:16'], [22.5, 'CAPTIONS']], until=25.8),
         dict(items=[[26.0, 'MOTION'], [26.5, '3D']], until=30.8),
         dict(items=[[33.0, 'STRATEGY']], until=34.9),
         dict(items=[[35.5, 'POSTED']], until=38.8)]
MUSIC = dict(file='assets/music/Ten_out_of_Ten.mp3', BPM=120.0, OFF=1.05, enter=5.0, splice_film=53.0, splice_track=152.05)
C = dict(FPS=FPS, D=D, T=T, PCT=PCT, CHIPS=CHIPS, MUSIC=MUSIC, clips=dict(rr=200, re=200, lr=160, le=160))
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__': print('D', D, 'frames', int(D * FPS))
