#!/usr/bin/env python3
"""Timing for A TEXT FROM YOU, NEXT MONTH. Chat timing is in seconds (comic timing, not a beat grid); the music's drop is placed on the photo. Writes production/cues.json for film.js and mix.py."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30; D = 39.8
# who: U = unknown number, Y = you. t = when the bubble lands. dots = typing indicator from (U). typ = [start, end] of typing in the input bar (Y).
M = [dict(who='U', t=0.9, text="stop editing."),
     dict(who='Y', t=2.4, typ=[1.75, 2.25], text="who is this"),
     dict(who='U', t=3.9, dots=3.0, text="you. one month from now."),
     dict(who='Y', t=5.6, typ=[5.15, 5.45], text="lol ok"),
     dict(who='U', t=7.0, dots=6.2, text="you're on export attempt 4. the file is called final_FINAL_v7."),
     dict(who='Y', t=12.2, typ=[11.3, 12.05], draft=dict(text="ok that's not funn", typ=[9.7, 10.4], dele=[10.75, 11.1]), text="...how do you know that"),
     dict(who='U', t=13.5, dots=12.7, text="because I did it too. every week. until I stopped."),
     dict(who='Y', t=16.6, typ=[15.95, 16.45], text="stopped posting??"),
     dict(who='U', t=17.9, dots=17.2, text="stopped editing. I send the raw footage to POWER now."),
     dict(who='U', t=20.6, kind='photo'),
     dict(who='Y', t=23.9, typ=[23.25, 23.75], text="that's the same video?"),
     dict(who='U', t=25.0, dots=24.4, text="same footage. back in 24 hours."),
     dict(who='U', t=26.9, dots=26.3, text="you've posted every week this month, by the way."),
     dict(who='U', t=29.6, dots=28.5, text="and you slept."),
     dict(who='Y', t=31.4, typ=[30.85, 31.25], text="ok what do I do"),
     dict(who='U', t=32.4, dots=31.9, kind='link'),
     dict(who='U', t=33.5, text="go. I'll wait.")]
T = dict(wake=0.55, focus=[7.6, 9.3], preview=[20.9, 23.45], rename=34.6, lid=[35.3, 36.0], card=36.2, sleepDots=37.0, sleep=37.8, musicIn=7.7)
C = dict(FPS=FPS, D=D, M=M, T=T)
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__': print('D', D, 'frames', round(D * FPS))
