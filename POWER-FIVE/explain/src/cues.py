#!/usr/bin/env python3
"""Timing for POWER-EXPLAIN v2. Everything is counted in beats of "Trap Beat Banger With Rolling Hi-Hats" (Alex Morgan, 145.00 BPM,
track beats at 0.413793 k - 0.007 s, bar lines every 4 beats, snare on beat 3) and converted to film seconds (film 0 = a downbeat).
Cold open: one bar of the track's return after its long break (track bar 56, 92.68 s) under five hard cuts; hard stop and rewind on the next
downbeat; grey draft; the music clip is dropped on (thin) on a bar line (film beat 8 = track bar 0); the edit lands on the snare (beat 10).
One splice: film beat 116 (track bar 27) -> track bar 30, so the track's own two-bar breakdown sits under the end of the mission and its
drop (track bar 32) hits the end card (film beat 124). Writes production/cues.json for film.js and mix.py. v1 is commit ecdc50e."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BPM = 145.0; B = 60 / BPM; FPS = 30; TP = -0.007; BAR = 4 * B
s = lambda b: round(b * B, 4)
END_BEAT = 136
T = dict(B=B,
    co=[s(0), s(1), s(2), s(2.5), s(3)], stop=s(4), rw1=s(5.5), l1=s(5.5), l2=s(6), grab=s(6), mdrop=s(8), dsel=s(9), drop=s(10), wipe=0.33,
    dot=s(11), drums=s(12), who3=s(16),
    s1=s(24), sel=s(25), dele=s(26), type0=s(26.25), type1=s(29), s1ok=s(29.5), s1lab=s(27),
    s2=s(36), s2yt=s(37), s2cut=s(39), s2grade=s(40), s2sound=s(41), s2lab=s(41),
    s3=s(48), s3turn=0.75, s3w=s(50), s3caps=s(51), s3lab=s(52),
    s4=s(60), s4mark=s(61), s4sub=s(62), s4click=s(63), s4stream=s(64), s4alert=s(65), s4end=s(66), s4lab=s(64),
    s5=s(72), s5var=s(74), s5pick=s(77), s5fill=s(78), s5lab=s(74),
    s6=s(82), s6posted=s(83), s6sched=s(84), s6queue=s(85), s6phones=s(86), s6lab=s(83),
    how=s(92), h=[s(92), s(95), s(98), s(101)],
    mis=s(104), misW0=s(105), misStep=0.14,
    end=s(124), endCur=s(126), endClick=s(128))
# cold-open cuts: [film start, source time in the finished film]
T['cosrc'] = [T['s2grade'] + 1.0, T['s3caps'] + 1.0, T['s4mark'] + .22, T['s4click'] + .03, T['mis'] + 4.6]
D = s(END_BEAT)
PCT = [[T['drop'], 10], [T['s1ok'], 20], [T['s2cut'], 25], [T['s2grade'], 30], [T['s2sound'], 35], [T['s3'] + .75, 42], [T['s3caps'], 50], [T['s4'], 58], [T['s4mark'], 65], [T['s5pick'], 78],
       [T['s6posted'], 85], [T['s6phones'], 90], [T['h'][0], 92], [T['h'][1], 94], [T['h'][2], 96], [T['h'][3], 98], [T['mis'], 100]]
# "+ X" chips beside the EDIT bar: only the newest one of a group is shown
CHIPS = [dict(items=[[T['drop'], 'COLOUR'], [T['dot'], 'TYPE'], [T['drums'], 'MUSIC']], until=s(22)),
         dict(items=[[T['s1ok'], 'SCRIPT']], until=s(35)),
         dict(items=[[T['s2cut'], 'CUT'], [T['s2grade'], 'GRADE'], [T['s2sound'], 'SOUND']], until=s(47)),
         dict(items=[[T['s3'] + .75, '9:16'], [T['s3caps'], 'CAPTIONS']], until=s(59)),
         dict(items=[[T['s4'], 'MOTION'], [T['s4mark'], '3D']], until=s(71)),
         dict(items=[[T['s5pick'], 'STRATEGY']], until=s(81)),
         dict(items=[[T['s6posted'], 'POSTED']], until=s(91))]
tb = lambda bar: bar * BAR + TP          # track time of a bar line
MUSIC = dict(file='assets/music/Trap_Beat_Banger.mp3', BPM=BPM, cold_track=tb(56), cold_end=T['stop'], enter=T['mdrop'], enter_track=0.0,
             splice_film=s(116), splice_track=tb(30), end_film=T['end'], fade=1.6)
C = dict(FPS=FPS, D=D, T=T, PCT=PCT, CHIPS=CHIPS, MUSIC=MUSIC, clips=dict(rr=200, re=200, lr=160, le=160))
os.makedirs(R + '/production', exist_ok=True); json.dump(C, open(R + '/production/cues.json', 'w'), indent=1)
if __name__ == '__main__':
    print('D', D, 'frames', round(D * FPS)); print({k: v for k, v in T.items() if k in ('stop', 'rw1', 'mdrop', 'drop', 's1', 's2', 's3', 's4', 's5', 's6', 'how', 'mis', 'end')})
    print('check: film beat 116 plays track', round(s(116) - T['mdrop'] + TP, 3), '= bar', round((s(116) - T['mdrop']) / BAR, 3), '; end card track', round(T['end'] - s(116) + tb(30), 3), 'vs bar 32', round(tb(32), 3))
