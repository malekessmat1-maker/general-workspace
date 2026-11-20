#!/usr/bin/env python3
"""Timing for A TEXT FROM YOU, NEXT MONTH v2 (real footage). Chat timing in seconds; shots are real takes of one person at his desk (Coverr), cut under the conversation.
Writes production/cues2.json for film.js, prep.py and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FPS = 30; D = 41.9
F = dict(wide='coverr-a-freelancer-working-on-branding-from-home-4188', todo='coverr-freelancer-reviews-a-to-do-list-free-stock-video-coverr-8793',
         phone='coverr-a-man-scrolls-a-website-on-a-smartphone-1908', close='coverr-a-freelancer-closes-his-laptop-9506')
# shots: film in/out (s), clip, source in (s), crop [x, y, w] at the start and at the end (16:9, a slow push), warm 0..1 (the grade warms toward the end)
SHOTS = [dict(id='a', t=[0.0, 2.0], clip='wide', src=2.0, c0=[0, 0, 1920], c1=[50, 28, 1820], warm=0.0),
         dict(id='b', t=[2.0, 11.3], clip='todo', src=7.1, c0=[0, 0, 1920], c1=[0, 0, 1920], warm=0.0),
         dict(id='d', t=[11.3, 19.4], clip='phone', src=1.0, c0=[420, 120, 1500], c1=[440, 130, 1460], warm=0.1),
         dict(id='e', t=[19.4, 25.5], clip='phone', src=9.1, c0=[520, 170, 1240], c1=[540, 180, 1200], warm=0.25),
         dict(id='g', t=[25.5, 30.3], clip='todo', src=11.6, c0=[0, 40, 1560], c1=[10, 50, 1500], warm=0.4),
         dict(id='h', t=[30.3, 36.3], clip='phone', src=2.0, c0=[330, 90, 1250], c1=[350, 100, 1200], warm=0.6),
         dict(id='i', t=[36.3, 41.9], clip='close', src=1.5, c0=[0, 0, 1920], c1=[60, 34, 1800], warm=0.8)]
# third-party marks in the footage, followed frame by frame and blurred out: [clip, seed time, x, y, radius]
PATCH = [['todo', 9.0, 1410, 750, 50], ['phone', 3.0, 1285, 710, 50], ['phone', 3.0, 1535, 742, 34], ['phone', 3.0, 1590, 600, 70],
         ['close', 4.0, 1427, 638, 48], ['close', 4.0, 1490, 738, 44]]
M = [dict(who='U', t=2.8, text="stop editing."),
     dict(who='Y', t=6.5, typ=[5.9, 6.35], text="who is this"),
     dict(who='U', t=7.8, dots=7.0, text="you. one month from now."),
     dict(who='Y', t=9.2, typ=[8.8, 9.05], text="lol ok"),
     dict(who='U', t=10.4, dots=9.7, text="you're on export attempt 4. the file is called final_FINAL_v7."),
     dict(who='Y', t=14.9, typ=[14.1, 14.75], draft=dict(text="ok that's not funn", typ=[12.5, 13.2], dele=[13.55, 13.9]), text="...how do you know that"),
     dict(who='U', t=16.1, dots=15.4, text="because I did it too. every week. until I stopped."),
     dict(who='Y', t=19.1, typ=[18.5, 18.95], text="stopped posting??"),
     dict(who='U', t=20.2, dots=19.6, text="stopped editing. I send the raw footage to POWER now."),
     dict(who='U', t=22.7, kind='photo'),
     dict(who='Y', t=25.8, typ=[25.2, 25.65], text="that's the same video?"),
     dict(who='U', t=26.8, dots=26.3, text="same footage. back in 24 hours."),
     dict(who='U', t=28.6, dots=28.1, text="you've posted every week this month, by the way."),
     dict(who='U', t=31.2, dots=30.2, text="and you slept."),
     dict(who='Y', t=32.8, typ=[32.3, 32.65], text="ok what do I do"),
     dict(who='U', t=33.7, dots=33.3, kind='link'),
     dict(who='U', t=34.7, text="go. I'll wait.")]
T = dict(buzz=2.5, preview=[23.0, 25.4], rename=35.6, chatOut=36.5, lid=[37.2, 38.1], card=38.8, sleepDots=39.2, sleep=39.8, musicIn=7.7)
C = dict(FPS=FPS, D=D, M=M, T=T, SHOTS=SHOTS, PATCH=PATCH, F=F)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues2.json', 'w'), indent=1)
if __name__ == '__main__': print('D', D, 'frames', round(D * FPS))
